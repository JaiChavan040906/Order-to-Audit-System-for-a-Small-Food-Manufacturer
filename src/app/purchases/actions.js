"use server";

// Purchases: material received from a supplier against their bill.
// Saving one creates the purchase document, one PURCHASE stock movement per
// line and an audit row, all in one database transaction: either everything
// is saved or nothing is.
//
// Stock is valued at the TAXABLE value (before GST). GST paid on purchases is
// claimed back as input tax credit, so it is not part of material cost.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { postMovement, StockError } from "@/lib/stock";
import { writeAudit } from "@/lib/audit";
import { nextDocNumber } from "@/lib/numbering";
import { lineAmounts, documentTotals } from "@/lib/billing";
import { factorFor, toBase } from "@/lib/units";
import { percentToBp, rupeesToPaisa } from "@/lib/money";
import { istDayStart, toDateInput } from "@/lib/dates";

function failed(errors) {
  return { error: "Please fix the highlighted fields.", fieldErrors: errors };
}

function readDate(errors, field, text) {
  try {
    if (text > toDateInput()) throw new Error("Date cannot be in the future");
    return istDayStart(text);
  } catch (e) {
    errors[field] = e.message;
    return null;
  }
}

export async function createPurchase(_prevState, formData) {
  const session = await requireRole(EDIT_ROLES.purchases);
  const f = (name) => String(formData.get(name) ?? "").trim();
  const errors = {};

  const [supplier, company] = await Promise.all([
    db.supplier.findFirst({ where: { id: Number(f("supplierId")) || 0, active: true } }),
    db.company.findUniqueOrThrow({ where: { id: 1 } }),
  ]);
  if (!supplier) errors.supplierId = "Choose a supplier";

  const supplierInvoiceNo = f("supplierInvoiceNo");
  if (!supplierInvoiceNo) errors.supplierInvoiceNo = "Enter the supplier's bill number";
  const supplierInvoiceDate = readDate(errors, "supplierInvoiceDate", f("supplierInvoiceDate"));
  const date = readDate(errors, "date", f("date"));

  const interState = supplier ? supplier.stateCode !== company.stateCode : false;

  // Lines arrive as parallel lists.
  const itemIds = formData.getAll("itemId").map(String);
  const qtys = formData.getAll("qty").map((v) => String(v).trim());
  const units = formData.getAll("unit").map(String);
  const rates = formData.getAll("rate").map((v) => String(v).trim());
  const gsts = formData.getAll("gst").map((v) => String(v).trim());

  const items = await db.item.findMany({
    where: { type: { in: ["RAW", "PACKAGING"] }, active: true },
    include: { extraUnits: true },
  });
  const itemById = Object.fromEntries(items.map((i) => [String(i.id), i]));

  const lines = [];
  itemIds.forEach((itemId, i) => {
    if (!itemId && !qtys[i] && !rates[i]) return; // empty row
    const key = `line${i}`;
    const item = itemById[itemId];
    if (!item) return void (errors[key] = "Choose an item");
    try {
      const qty = toBase(item, qtys[i], units[i]);
      if (qty === 0) throw new Error("Quantity must be more than zero");
      const ratePaisa = rupeesToPaisa(rates[i]);
      if (ratePaisa === 0) throw new Error("Rate must be more than zero");
      const gstRateBp = percentToBp(gsts[i] || "0");
      if (gstRateBp > 2800) throw new Error("GST cannot be above 28%");
      const factor = factorFor(item, units[i]);
      lines.push({
        item, qty, unitCode: units[i], ratePaisa, gstRateBp,
        ...lineAmounts({ qty, factor, ratePaisa, gstRateBp, interState }),
      });
    } catch (e) {
      errors[key] = e.message;
    }
  });
  if (!lines.length && !Object.keys(errors).some((k) => k.startsWith("line"))) {
    errors.lines = "Add at least one item";
  }

  if (Object.keys(errors).length) return failed(errors);

  const totals = documentTotals(lines);
  let purchaseId;
  try {
    purchaseId = await db.$transaction(async (tx) => {
      const number = await nextDocNumber(tx, "PUR", date);
      const purchase = await tx.purchase.create({
        data: {
          number, date, supplierId: supplier.id, supplierInvoiceNo, supplierInvoiceDate, interState,
          taxablePaisa: totals.taxable, cgstPaisa: totals.cgst, sgstPaisa: totals.sgst,
          igstPaisa: totals.igst, totalPaisa: totals.total,
          notes: f("notes") || null,
          createdById: session.userId,
          lines: {
            create: lines.map((l) => ({
              itemId: l.item.id, qty: l.qty, unitCode: l.unitCode, ratePaisa: l.ratePaisa,
              taxablePaisa: l.taxable, gstRateBp: l.gstRateBp,
              cgstPaisa: l.cgst, sgstPaisa: l.sgst, igstPaisa: l.igst,
            })),
          },
        },
      });
      for (const l of lines) {
        await postMovement(tx, {
          itemId: l.item.id, date, qty: l.qty, valuePaisa: l.taxable,
          sourceType: "PURCHASE", sourceId: purchase.id, sourceRef: number,
          note: `${supplier.name}, bill ${supplierInvoiceNo}`, userId: session.userId,
        });
      }
      await writeAudit(tx, {
        userId: session.userId, action: "CREATE", entityType: "Purchase", entityId: purchase.id,
        details: { number, supplier: supplier.code, supplierInvoiceNo, totalPaisa: totals.total },
      });
      return purchase.id;
    });
  } catch (e) {
    if (e?.code === "P2002") {
      return failed({ supplierInvoiceNo: `Bill ${supplierInvoiceNo} from ${supplier.name} is already entered` });
    }
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }

  revalidatePath("/purchases");
  revalidatePath("/stock");
  redirect(`/purchases/${purchaseId}`);
}

// Cancelling never deletes: the purchase is marked CANCELLED and its stock is
// taken back out with reversal movements dated today. If the material has
// already been used, cancelling is refused (record a stock adjustment or a
// purchase return instead).
export async function cancelPurchase(purchaseId, _prevState, formData) {
  const session = await requireRole(EDIT_ROLES.purchaseCancel);
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a reason for cancelling." };

  try {
    await db.$transaction(async (tx) => {
      const purchase = await tx.purchase.findUnique({ where: { id: purchaseId }, include: { lines: true } });
      if (!purchase) throw new StockError("Purchase not found.");
      if (purchase.status === "CANCELLED") throw new StockError("This purchase is already cancelled.");

      const today = istDayStart(toDateInput());
      for (const line of purchase.lines) {
        await postMovement(tx, {
          itemId: line.itemId, date: today, qty: -line.qty, valuePaisa: -line.taxablePaisa, reversal: true,
          sourceType: "PURCHASE", sourceId: purchase.id, sourceRef: `${purchase.number} (cancelled)`,
          note: `Cancelled: ${reason}`, userId: session.userId,
        });
      }
      await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: "CANCELLED", cancelReason: reason, cancelledAt: new Date(), cancelledById: session.userId },
      });
      await writeAudit(tx, {
        userId: session.userId, action: "CANCEL", entityType: "Purchase", entityId: purchase.id,
        details: { number: purchase.number, reason },
      });
    });
  } catch (e) {
    if (e instanceof StockError) {
      return { error: `Cannot cancel: ${e.message}. The material may already be used; record a stock adjustment instead.` };
    }
    throw e;
  }

  revalidatePath("/purchases");
  revalidatePath(`/purchases/${purchaseId}`);
  revalidatePath("/stock");
  return { ok: true };
}

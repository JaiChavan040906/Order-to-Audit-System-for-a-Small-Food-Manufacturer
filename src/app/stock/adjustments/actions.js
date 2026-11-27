"use server";

// A stock adjustment corrects the books to match a physical count, or writes
// off damaged stock. It never edits a balance: it adds one movement to the
// ledger, with a document number, a reason and an audit log entry.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { postMovement, StockError } from "@/lib/stock";
import { writeAudit } from "@/lib/audit";
import { factorFor, toBase } from "@/lib/units";
import { rupeesToPaisa } from "@/lib/money";
import { divRound } from "@/lib/valuation";
import { istDayStart, toDateInput } from "@/lib/dates";

function failed(errors) {
  return { error: "Please fix the highlighted fields.", fieldErrors: errors };
}

// ADJ-0001, ADJ-0002, ... (the unique index on `number` guards against races)
async function nextNumber(tx) {
  const last = await tx.stockAdjustment.findFirst({ orderBy: { id: "desc" }, select: { number: true } });
  const n = last ? Number(last.number.slice(4)) + 1 : 1;
  return `ADJ-${String(n).padStart(4, "0")}`;
}

export async function createAdjustment(_prevState, formData) {
  const session = await requireRole(EDIT_ROLES.stock);
  const f = (name) => String(formData.get(name) ?? "").trim();
  const errors = {};

  const item = await db.item.findUnique({
    where: { id: Number(f("itemId")) || 0 },
    include: { extraUnits: true },
  });
  if (!item) errors.itemId = "Choose an item";

  let date = null;
  try {
    if (f("date") > toDateInput()) throw new Error("Date cannot be in the future");
    date = istDayStart(f("date"));
  } catch (e) {
    errors.date = e.message;
  }

  const direction = f("direction");
  if (!["ADD", "REMOVE"].includes(direction)) errors.direction = "Choose add or remove";

  let qty = null;
  if (item) {
    try {
      qty = toBase(item, f("qty"), f("unit"));
      if (qty === 0) throw new Error("Quantity must be more than zero");
    } catch (e) {
      errors.qty = e.message;
    }
  }

  const reason = f("reason");
  if (reason.length < 3) errors.reason = "Give a reason (e.g. physical count, damaged in storage)";

  // Optional rate, used only when adding stock (otherwise the average is used).
  let valuePaisa;
  if (direction === "ADD" && f("rate") && item && qty) {
    try {
      const ratePerDisplayUnit = rupeesToPaisa(f("rate"));
      valuePaisa = divRound(qty * ratePerDisplayUnit, factorFor(item, item.displayUnitCode));
    } catch (e) {
      errors.rate = e.message;
    }
  }

  if (Object.keys(errors).length) return failed(errors);

  const signedQty = direction === "REMOVE" ? -qty : qty;

  try {
    await db.$transaction(async (tx) => {
      const number = await nextNumber(tx);
      const adjustment = await tx.stockAdjustment.create({
        data: { number, date, itemId: item.id, qty: signedQty, reason, createdById: session.userId },
      });
      const movement = await postMovement(tx, {
        itemId: item.id,
        date,
        qty: signedQty,
        valuePaisa,
        sourceType: "ADJUSTMENT",
        sourceId: adjustment.id,
        sourceRef: number,
        note: reason,
        userId: session.userId,
      });
      await writeAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "StockAdjustment",
        entityId: adjustment.id,
        details: { number, item: item.code, qty: signedQty, valuePaisa: movement.valuePaisa, reason },
      });
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }

  revalidatePath("/stock");
  revalidatePath("/stock/adjustments");
  redirect("/stock/adjustments");
}

"use server";

// Sales desk: verify orders, raise GST invoices, record dispatch.
//
//   SUBMITTED --approve--> APPROVED --invoice--> INVOICED --dispatch--> DISPATCHED
//            \--reject--> REJECTED
//
// Every step runs in one database transaction with its audit row.
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { writeAudit } from "@/lib/audit";
import { nextDocNumber } from "@/lib/numbering";
import { lineAmounts, documentTotals } from "@/lib/billing";
import { parseScaled } from "@/lib/decimal";
import { rupeesToPaisa } from "@/lib/money";
import { postMovement, StockError } from "@/lib/stock";
import { checkOrderStock } from "@/lib/salesDesk";
import { applyAdvances, lockCustomer } from "@/lib/receivablesDb";
import { istDayStart, toDateInput } from "@/lib/dates";

class DeskError extends Error {}

function refresh(orderId, invoiceId) {
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  if (orderId) revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/invoices");
  if (invoiceId) revalidatePath(`/admin/invoices/${invoiceId}`);
  revalidatePath("/sales");
  revalidatePath("/stock");
}

// Recalculates every line and the order totals after a change.
function priceLines(lines, interState) {
  const priced = lines.map((l) => ({
    ...l,
    ...lineAmounts({ qty: l.qty, factor: 1, ratePaisa: l.ratePaisa, gstRateBp: l.gstRateBp, interState }),
  }));
  return { priced, totals: documentTotals(priced) };
}

async function saveLinesAndTotals(tx, orderId, priced, totals) {
  for (const l of priced) {
    await tx.salesOrderLine.update({
      where: { id: l.id },
      data: { qty: l.qty, ratePaisa: l.ratePaisa, taxablePaisa: l.taxable, cgstPaisa: l.cgst, sgstPaisa: l.sgst, igstPaisa: l.igst },
    });
  }
  await tx.salesOrder.update({
    where: { id: orderId },
    data: { taxablePaisa: totals.taxable, cgstPaisa: totals.cgst, sgstPaisa: totals.sgst, igstPaisa: totals.igst, totalPaisa: totals.total },
  });
}

// Lock the finished-goods rows so two approvals cannot use the same packets.
async function lockItems(tx, itemIds) {
  for (const id of [...new Set(itemIds)].sort((a, b) => a - b)) {
    await tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${id} FOR UPDATE`;
  }
}

async function loadSubmitted(tx, orderId) {
  const order = await tx.salesOrder.findUnique({ where: { id: orderId }, include: { lines: true } });
  if (!order) throw new DeskError("Order not found.");
  if (order.status !== "SUBMITTED") throw new DeskError(`This order is already ${order.status.toLowerCase()}.`);
  return order;
}

// ---------------------------------------------------------------------------
// Verify: change quantities or prices before approving (logged with before/after)
// ---------------------------------------------------------------------------

export async function updateOrderLines(orderId, _prev, formData) {
  const session = await requireRole(EDIT_ROLES.sales);
  const fieldErrors = {};
  try {
    await db.$transaction(async (tx) => {
      const order = await loadSubmitted(tx, orderId);
      const before = order.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, ratePaisa: l.ratePaisa }));
      const lines = order.lines.map((l) => {
        try {
          const qty = parseScaled(String(formData.get(`qty_${l.id}`) ?? "").trim(), 1);
          if (qty === 0) throw new Error("Use Reject to cancel the whole order; quantity must be at least 1");
          const ratePaisa = rupeesToPaisa(String(formData.get(`rate_${l.id}`) ?? "").trim());
          if (ratePaisa === 0) throw new Error("Price must be more than zero");
          return { ...l, qty, ratePaisa };
        } catch (e) {
          fieldErrors[`line_${l.id}`] = e.message;
          return l;
        }
      });
      if (Object.keys(fieldErrors).length) throw new DeskError("Please fix the highlighted lines.");
      const note = String(formData.get("note") ?? "").trim();
      const { priced, totals } = priceLines(lines, order.interState);
      await saveLinesAndTotals(tx, order.id, priced, totals);
      if (note) await tx.salesOrder.update({ where: { id: order.id }, data: { decisionNote: note } });
      await writeAudit(tx, {
        userId: session.userId, action: "UPDATE", entityType: "SalesOrder", entityId: order.id,
        details: { number: order.number, before, after: priced.map((l) => ({ itemId: l.itemId, qty: l.qty, ratePaisa: l.ratePaisa })), note },
      });
    });
  } catch (e) {
    if (e instanceof DeskError) return { error: e.message, fieldErrors };
    throw e;
  }
  refresh(orderId);
  return { ok: true, message: "Order updated." };
}

// ---------------------------------------------------------------------------
// Approve. mode = "full" (stock must cover everything) or "partial"
// (approve what is in stock now; the rest becomes a back-order).
// ---------------------------------------------------------------------------

export async function approveOrder(orderId, mode, _prev) {
  const session = await requireRole(EDIT_ROLES.sales);
  let backOrderId = null;
  try {
    await db.$transaction(async (tx) => {
      const order = await loadSubmitted(tx, orderId);
      await lockItems(tx, order.lines.map((l) => l.itemId));
      const check = await checkOrderStock(tx, order);

      if (!check.covered && mode !== "partial") {
        const short = check.lines.filter((l) => !l.covered).map((l) => `${l.shortage} short`).join(", ");
        throw new DeskError(`Not enough finished stock (${short}). Approve what is available with a back-order, or wait for production.`);
      }

      const now = new Date();
      if (check.covered) {
        await tx.salesOrder.update({ where: { id: order.id }, data: { status: "APPROVED", decidedById: session.userId, decidedAt: now } });
        await writeAudit(tx, { userId: session.userId, action: "APPROVE", entityType: "SalesOrder", entityId: order.id, details: { number: order.number } });
        return;
      }

      // Partial: approve the available packets, move the shortage to a back-order.
      const byLine = Object.fromEntries(check.lines.map((c) => [c.lineId, c]));
      const keep = [];
      const rest = [];
      for (const l of order.lines) {
        const c = byLine[l.id];
        const take = Math.min(l.qty, c.available);
        if (take > 0) keep.push({ ...l, qty: take });
        if (l.qty - take > 0) rest.push({ ...l, qty: l.qty - take });
      }
      if (!keep.length) throw new DeskError("Nothing is in stock for this order yet. Keep it waiting or plan production.");

      // Lines with nothing available leave this order entirely.
      const keepIds = new Set(keep.map((l) => l.id));
      await tx.salesOrderLine.deleteMany({ where: { orderId: order.id, id: { notIn: [...keepIds] } } });
      const kept = priceLines(keep, order.interState);
      await saveLinesAndTotals(tx, order.id, kept.priced, kept.totals);

      const backNumber = await nextDocNumber(tx, "SO", now);
      const restPriced = priceLines(rest, order.interState);
      const back = await tx.salesOrder.create({
        data: {
          number: backNumber,
          clientRef: `backorder-${order.id}-${randomBytes(6).toString("hex")}`,
          orderedAt: order.orderedAt,
          customerId: order.customerId, salesmanId: order.salesmanId, interState: order.interState,
          taxablePaisa: restPriced.totals.taxable, cgstPaisa: restPriced.totals.cgst, sgstPaisa: restPriced.totals.sgst,
          igstPaisa: restPriced.totals.igst, totalPaisa: restPriced.totals.total,
          notes: `Back-order of ${order.number}`, backOrderOfId: order.id,
          lines: {
            create: restPriced.priced.map((l) => ({
              itemId: l.itemId, qty: l.qty, unitCode: "PKT", ratePaisa: l.ratePaisa, taxablePaisa: l.taxable,
              gstRateBp: l.gstRateBp, cgstPaisa: l.cgst, sgstPaisa: l.sgst, igstPaisa: l.igst,
            })),
          },
        },
      });
      backOrderId = back.id;
      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: "APPROVED", decidedById: session.userId, decidedAt: now,
          decisionNote: `Approved what is in stock; the rest is back-order ${backNumber}.`,
        },
      });
      await writeAudit(tx, {
        userId: session.userId, action: "APPROVE_PARTIAL", entityType: "SalesOrder", entityId: order.id,
        details: { number: order.number, backOrder: backNumber, approved: keep.map((l) => ({ itemId: l.itemId, qty: l.qty })), backOrdered: rest.map((l) => ({ itemId: l.itemId, qty: l.qty })) },
      });
    });
  } catch (e) {
    if (e instanceof DeskError) return { error: e.message };
    throw e;
  }
  refresh(orderId);
  if (backOrderId) refresh(backOrderId);
  return { ok: true, message: backOrderId ? "Approved what is in stock. The rest is now a back-order." : "Order approved." };
}

export async function rejectOrder(orderId, _prev, formData) {
  const session = await requireRole(EDIT_ROLES.sales);
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a reason; the salesman will see it." };
  try {
    await db.$transaction(async (tx) => {
      const order = await loadSubmitted(tx, orderId);
      await tx.salesOrder.update({
        where: { id: order.id },
        data: { status: "REJECTED", decisionNote: reason, decidedById: session.userId, decidedAt: new Date() },
      });
      await writeAudit(tx, { userId: session.userId, action: "REJECT", entityType: "SalesOrder", entityId: order.id, details: { number: order.number, reason } });
    });
  } catch (e) {
    if (e instanceof DeskError) return { error: e.message };
    throw e;
  }
  refresh(orderId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// GST invoice from an approved order
// ---------------------------------------------------------------------------

export async function createInvoice(orderId) {
  const session = await requireRole(EDIT_ROLES.sales);
  let invoiceId;
  try {
    invoiceId = await db.$transaction(async (tx) => {
      const order = await tx.salesOrder.findUnique({
        where: { id: orderId },
        include: { customer: true, lines: { include: { item: true }, orderBy: { id: "asc" } } },
      });
      if (!order) throw new DeskError("Order not found.");
      if (order.status !== "APPROVED") throw new DeskError("Only an approved order can be invoiced.");

      const date = istDayStart(toDateInput());
      const number = await nextDocNumber(tx, "INV", date);
      // Prices and tax exactly as approved; recalculated with the same rules.
      const { priced, totals } = priceLines(order.lines, order.interState);
      const invoice = await tx.invoice.create({
        data: {
          number, date, orderId: order.id, customerId: order.customerId,
          customerName: order.customer.name, customerGstin: order.customer.gstin,
          customerAddress: order.customer.address, customerStateCode: order.customer.stateCode,
          interState: order.interState,
          taxablePaisa: totals.taxable, cgstPaisa: totals.cgst, sgstPaisa: totals.sgst, igstPaisa: totals.igst, totalPaisa: totals.total,
          shareToken: randomBytes(18).toString("base64url"),
          createdById: session.userId,
          lines: {
            create: priced.map((l) => ({
              itemId: l.itemId, description: l.item.name, hsnCode: l.item.hsnCode, qty: l.qty, ratePaisa: l.ratePaisa,
              taxablePaisa: l.taxable, gstRateBp: l.gstRateBp, cgstPaisa: l.cgst, sgstPaisa: l.sgst, igstPaisa: l.igst,
            })),
          },
        },
      });
      await tx.salesOrder.update({ where: { id: order.id }, data: { status: "INVOICED" } });
      // If the customer has paid an advance, use it against this invoice.
      await lockCustomer(tx, order.customerId);
      await applyAdvances(tx, order.customerId);
      await writeAudit(tx, {
        userId: session.userId, action: "CREATE", entityType: "Invoice", entityId: invoice.id,
        details: { number, order: order.number, totalPaisa: totals.total, interState: order.interState },
      });
      return invoice.id;
    });
  } catch (e) {
    if (e instanceof DeskError) return { error: e.message };
    throw e;
  }
  refresh(orderId, invoiceId);
  redirect(`/admin/invoices/${invoiceId}`);
}

// ---------------------------------------------------------------------------
// Dispatch: finished goods leave the factory (stock goes down here)
// ---------------------------------------------------------------------------

export async function dispatchInvoice(invoiceId, _prev, formData) {
  const session = await requireRole(EDIT_ROLES.sales);
  const f = (n) => String(formData.get(n) ?? "").trim();
  let date;
  try {
    if (f("date") > toDateInput()) throw new Error("Date cannot be in the future");
    date = istDayStart(f("date"));
  } catch (e) {
    return { error: e.message };
  }

  let orderId;
  try {
    await db.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { lines: true } });
      if (!invoice) throw new DeskError("Invoice not found.");
      if (invoice.status !== "POSTED") throw new DeskError("This invoice is cancelled.");
      if (invoice.dispatchedAt) throw new DeskError("Already dispatched.");
      if (date < invoice.date) throw new DeskError("Dispatch cannot be before the invoice date.");
      orderId = invoice.orderId;

      for (const l of invoice.lines) {
        await postMovement(tx, {
          itemId: l.itemId, date, qty: -l.qty, sourceType: "SALE_DISPATCH", sourceId: invoice.id,
          sourceRef: invoice.number, note: `${invoice.customerName}${f("vehicleNo") ? `, vehicle ${f("vehicleNo")}` : ""}`,
          userId: session.userId,
        });
      }
      await tx.invoice.update({
        where: { id: invoice.id },
        data: { dispatchedAt: new Date(), dispatchDate: date, vehicleNo: f("vehicleNo") || null, dispatchNote: f("note") || null, dispatchedById: session.userId },
      });
      await tx.salesOrder.update({ where: { id: invoice.orderId }, data: { status: "DISPATCHED" } });
      await writeAudit(tx, {
        userId: session.userId, action: "DISPATCH", entityType: "Invoice", entityId: invoice.id,
        details: { number: invoice.number, vehicleNo: f("vehicleNo") || null },
      });
    });
  } catch (e) {
    if (e instanceof DeskError || e instanceof StockError) return { error: e.message };
    throw e;
  }
  refresh(orderId, invoiceId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Cancel an invoice with a credit note (invoices are never deleted)
// ---------------------------------------------------------------------------
//
// The credit note carries the same taxable value and GST as the invoice, so
// sales and GST net to zero for it. Payments already set against the invoice
// become an advance and are used against the customer's other invoices.
// If the goods were dispatched and came back, they return to stock at the
// value they left at (SALE_RETURN). If they were never dispatched, the
// reservation simply ends because the order is cancelled.

export async function cancelInvoice(invoiceId, _prev, formData) {
  const session = await requireRole(EDIT_ROLES.sales);
  const reason = String(formData.get("reason") ?? "").trim();
  const goodsReturned = formData.get("goodsReturned") === "on";
  if (reason.length < 3) return { error: "Give a reason for the credit note." };

  let orderId;
  try {
    await db.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) throw new DeskError("Invoice not found.");
      if (invoice.status !== "POSTED") throw new DeskError("This invoice is already cancelled.");
      orderId = invoice.orderId;
      await lockCustomer(tx, invoice.customerId);

      const date = istDayStart(toDateInput());
      const number = await nextDocNumber(tx, "CN", date);
      const note = await tx.creditNote.create({
        data: {
          number, date, invoiceId: invoice.id, customerId: invoice.customerId, reason,
          goodsReturned: Boolean(invoice.dispatchedAt && goodsReturned),
          taxablePaisa: invoice.taxablePaisa, cgstPaisa: invoice.cgstPaisa, sgstPaisa: invoice.sgstPaisa,
          igstPaisa: invoice.igstPaisa, totalPaisa: invoice.totalPaisa, createdById: session.userId,
        },
      });

      if (invoice.dispatchedAt && goodsReturned) {
        const dispatched = await tx.stockMovement.findMany({ where: { sourceType: "SALE_DISPATCH", sourceId: invoice.id } });
        for (const m of dispatched) {
          await postMovement(tx, {
            itemId: m.itemId, date, qty: -m.qty, valuePaisa: -m.valuePaisa, sourceType: "SALE_RETURN",
            sourceId: note.id, sourceRef: number, note: `Returned against ${invoice.number}: ${reason}`, userId: session.userId,
          });
        }
      }

      await tx.paymentAllocation.deleteMany({ where: { invoiceId: invoice.id } });
      await tx.invoice.update({ where: { id: invoice.id }, data: { status: "CANCELLED" } });
      await tx.salesOrder.update({ where: { id: invoice.orderId }, data: { status: "CANCELLED", decisionNote: `Invoice cancelled by ${number}: ${reason}` } });
      await applyAdvances(tx, invoice.customerId);
      await writeAudit(tx, {
        userId: session.userId, action: "CANCEL", entityType: "Invoice", entityId: invoice.id,
        details: { invoice: invoice.number, creditNote: number, reason, goodsReturned: Boolean(invoice.dispatchedAt && goodsReturned), totalPaisa: invoice.totalPaisa },
      });
    });
  } catch (e) {
    if (e instanceof DeskError || e instanceof StockError) return { error: e.message };
    throw e;
  }
  refresh(orderId, invoiceId);
  revalidatePath("/admin/receivables");
  return { ok: true };
}

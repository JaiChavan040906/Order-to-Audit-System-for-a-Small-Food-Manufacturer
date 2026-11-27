"use server";

// Payments received from customers.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { writeAudit } from "@/lib/audit";
import { nextDocNumber } from "@/lib/numbering";
import { rupeesToPaisa } from "@/lib/money";
import { allocateOldestFirst } from "@/lib/receivables";
import { applyAdvances, lockCustomer, openInvoices } from "@/lib/receivablesDb";
import { istDayStart, toDateInput } from "@/lib/dates";

const MODES = ["CASH", "UPI", "BANK", "CHEQUE"];

function refresh() {
  revalidatePath("/admin");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/receivables");
  revalidatePath("/admin/invoices");
  revalidatePath("/owner");
}

export async function recordPayment(_prev, formData) {
  const session = await requireRole(EDIT_ROLES.sales);
  const f = (n) => String(formData.get(n) ?? "").trim();
  const errors = {};

  const customer = await db.customer.findUnique({ where: { id: Number(f("customerId")) || 0 } });
  if (!customer) errors.customerId = "Choose a customer";

  let date = null;
  try {
    if (f("date") > toDateInput()) throw new Error("Date cannot be in the future");
    date = istDayStart(f("date"));
  } catch (e) {
    errors.date = e.message;
  }

  let amount = null;
  try {
    amount = rupeesToPaisa(f("amount"));
    if (amount === 0) throw new Error("Amount must be more than zero");
  } catch (e) {
    errors.amount = e.message;
  }

  const mode = f("mode");
  if (!MODES.includes(mode)) errors.mode = "Choose how it was paid";
  const reference = f("reference") || null;
  if ((mode === "UPI" || mode === "BANK" || mode === "CHEQUE") && !reference) {
    errors.reference = mode === "CHEQUE" ? "Enter the cheque number" : "Enter the UTR / transaction number";
  }

  if (Object.keys(errors).length) return { error: "Please fix the highlighted fields.", fieldErrors: errors };

  let paymentId;
  await db.$transaction(async (tx) => {
    await lockCustomer(tx, customer.id);
    const number = await nextDocNumber(tx, "RCPT", date);
    const open = await openInvoices(tx, customer.id);
    const { allocations, unallocated } = allocateOldestFirst(amount, open);
    const payment = await tx.payment.create({
      data: {
        number, date, customerId: customer.id, amountPaisa: amount, mode, reference,
        notes: f("notes") || null, createdById: session.userId,
        allocations: { create: allocations.map((a) => ({ invoiceId: a.invoiceId, amountPaisa: a.amount })) },
      },
    });
    paymentId = payment.id;
    await writeAudit(tx, {
      userId: session.userId, action: "CREATE", entityType: "Payment", entityId: payment.id,
      details: { number, customer: customer.code, amountPaisa: amount, mode, reference, allocations, onAccount: unallocated },
    });
  });

  refresh();
  redirect(`/admin/payments?saved=${paymentId}#pay-${paymentId}`);
}

// A wrongly entered payment is cancelled, not deleted. Its allocations are
// removed, so the invoices it paid become unpaid again.
export async function cancelPayment(paymentId, _prev, formData) {
  const session = await requireRole(EDIT_ROLES.sales);
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a reason for cancelling." };

  await db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId }, include: { allocations: true } });
    if (!payment || payment.status !== "POSTED") return;
    await lockCustomer(tx, payment.customerId);
    await tx.paymentAllocation.deleteMany({ where: { paymentId } });
    await tx.payment.update({ where: { id: paymentId }, data: { status: "CANCELLED", cancelReason: reason } });
    // Any other advance can now be used against the invoices this one paid.
    await applyAdvances(tx, payment.customerId);
    await writeAudit(tx, {
      userId: session.userId, action: "CANCEL", entityType: "Payment", entityId: paymentId,
      details: { number: payment.number, reason, removedAllocations: payment.allocations.map((a) => ({ invoiceId: a.invoiceId, amountPaisa: a.amountPaisa })) },
    });
  });

  refresh();
  return { ok: true };
}

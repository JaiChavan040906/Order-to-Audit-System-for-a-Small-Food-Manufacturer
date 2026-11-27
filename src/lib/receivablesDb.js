// Receivables from the database: what each invoice and customer still owes.
import "server-only";
import { db } from "@/lib/db";
import { ageing, allocateOldestFirst } from "@/lib/receivables";
import { toDateInput } from "@/lib/dates";

// Posted invoices of a customer that still have something to pay.
export async function openInvoices(tx, customerId) {
  const invoices = await tx.invoice.findMany({
    where: { customerId, status: "POSTED" },
    include: { allocations: { where: { payment: { status: "POSTED" } } } },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
  return invoices
    .map((inv) => {
      const paid = inv.allocations.reduce((s, a) => s + a.amountPaisa, 0);
      return { id: inv.id, number: inv.number, date: inv.date, totalPaisa: inv.totalPaisa, paid, outstanding: inv.totalPaisa - paid };
    })
    .filter((i) => i.outstanding > 0);
}

// Money received from a customer and not yet set against any invoice.
export async function advanceFor(tx, customerId) {
  const payments = await tx.payment.findMany({
    where: { customerId, status: "POSTED" },
    include: { allocations: true },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
  return payments
    .map((p) => ({ payment: p, left: p.amountPaisa - p.allocations.reduce((s, a) => s + a.amountPaisa, 0) }))
    .filter((p) => p.left > 0);
}

// Uses any advance the customer has paid against their unpaid invoices,
// oldest first. Called after a new invoice is raised or an invoice is cancelled.
export async function applyAdvances(tx, customerId) {
  const advances = await advanceFor(tx, customerId);
  if (!advances.length) return;
  let open = await openInvoices(tx, customerId);
  for (const { payment, left } of advances) {
    const { allocations } = allocateOldestFirst(left, open);
    for (const a of allocations) {
      await tx.paymentAllocation.create({ data: { paymentId: payment.id, invoiceId: a.invoiceId, amountPaisa: a.amount } });
      open = open.map((o) => (o.id === a.invoiceId ? { ...o, outstanding: o.outstanding - a.amount } : o));
    }
  }
}

// Lock one customer's row so two payments for the same customer are
// allocated one after the other, never against the same unpaid amount.
export async function lockCustomer(tx, customerId) {
  await tx.$queryRaw`SELECT id FROM "Customer" WHERE id = ${customerId} FOR UPDATE`;
}

// One row per customer: invoiced, credit notes, received, balance, ageing.
export async function customerBalances(asOf = new Date()) {
  const asOfText = toDateInput(asOf);
  const [customers, invoices, payments, creditNotes] = await Promise.all([
    db.customer.findMany({ orderBy: { name: "asc" }, include: { salesman: { select: { name: true } } } }),
    db.invoice.findMany({ include: { allocations: { where: { payment: { status: "POSTED" } } } } }),
    db.payment.findMany({ where: { status: "POSTED" }, include: { allocations: true } }),
    db.creditNote.findMany(),
  ]);

  return customers
    .map((c) => {
      const mine = invoices.filter((i) => i.customerId === c.id);
      const invoiced = mine.reduce((s, i) => s + i.totalPaisa, 0);
      const credited = creditNotes.filter((n) => n.customerId === c.id).reduce((s, n) => s + n.totalPaisa, 0);
      const received = payments.filter((p) => p.customerId === c.id).reduce((s, p) => s + p.amountPaisa, 0);
      const open = mine
        .filter((i) => i.status === "POSTED")
        .map((i) => ({
          dateText: toDateInput(i.date),
          outstanding: i.totalPaisa - i.allocations.reduce((s, a) => s + a.amountPaisa, 0),
          creditDays: c.creditDays,
        }));
      const aged = ageing(open, asOfText);
      return {
        customer: c,
        invoiced,
        credited,
        received,
        balance: invoiced - credited - received, // negative = advance held
        ...aged,
      };
    })
    .filter((r) => r.invoiced || r.received);
}

// Everything that changed a customer's balance in a period, oldest first,
// with the running balance (debit = they owe more, credit = they owe less).
export async function customerStatement(customerId, { fromDate, toDateExclusive }) {
  const [invoices, payments, creditNotes] = await Promise.all([
    db.invoice.findMany({ where: { customerId } }),
    db.payment.findMany({ where: { customerId, status: "POSTED" } }),
    db.creditNote.findMany({ where: { customerId }, include: { invoice: { select: { number: true } } } }),
  ]);
  const entries = [
    ...invoices.map((i) => ({ date: i.date, kind: "Invoice", ref: i.number, href: `/admin/invoices/${i.id}`, debit: i.totalPaisa, credit: 0 })),
    ...creditNotes.map((n) => ({ date: n.date, kind: "Credit note", ref: `${n.number} (cancels ${n.invoice.number})`, href: `/admin/invoices/${n.invoiceId}`, debit: 0, credit: n.totalPaisa })),
    ...payments.map((p) => ({ date: p.date, kind: `Payment (${p.mode})`, ref: `${p.number}${p.reference ? ` · ${p.reference}` : ""}`, href: `/admin/payments#pay-${p.id}`, debit: 0, credit: p.amountPaisa })),
  ].sort((a, b) => a.date - b.date || (a.debit ? -1 : 1));

  let opening = 0;
  let running = 0;
  const rows = [];
  for (const e of entries) {
    running += e.debit - e.credit;
    if (e.date < fromDate) opening = running;
    else if (e.date < toDateExclusive) rows.push({ ...e, balance: running });
  }
  const closing = rows.length ? rows.at(-1).balance : opening;
  return { opening, rows, closing };
}

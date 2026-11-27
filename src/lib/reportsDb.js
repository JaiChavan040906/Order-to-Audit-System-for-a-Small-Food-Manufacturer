// Loads a period's invoices, credit notes and purchases in the plain shape
// that src/lib/gstReturns.js adds up.
import "server-only";
import { db } from "@/lib/db";
import { istDayEnd, istDayStart, toDateInput } from "@/lib/dates";
import { gstSummary, salesRegister } from "@/lib/gstReturns";

const lineShape = (l) => ({
  itemId: l.itemId, description: l.description, hsnCode: l.hsnCode, qty: l.qty, taxable: l.taxablePaisa,
  gstRateBp: l.gstRateBp, cgst: l.cgstPaisa, sgst: l.sgstPaisa, igst: l.igstPaisa,
});

export async function periodData({ from, to }) {
  const range = { gte: istDayStart(from), lt: istDayEnd(to) };
  const [invoices, creditNotes, purchases] = await Promise.all([
    db.invoice.findMany({ where: { date: range }, include: { lines: { orderBy: { id: "asc" } } }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    db.creditNote.findMany({ where: { date: range }, include: { invoice: { include: { lines: true } } }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    db.purchase.findMany({ where: { date: range, status: "POSTED" } }),
  ]);

  const inv = invoices.map((i) => ({
    id: i.id, number: i.number, dateText: toDateInput(i.date), customerId: i.customerId, customerName: i.customerName,
    customerGstin: i.customerGstin, customerStateCode: i.customerStateCode, interState: i.interState,
    status: i.status, totalPaisa: i.totalPaisa, lines: i.lines.map(lineShape),
  }));
  const cns = creditNotes.map((n) => ({
    number: n.number, dateText: toDateInput(n.date), invoiceNumber: n.invoice.number, customerId: n.customerId,
    customerName: n.invoice.customerName, customerGstin: n.invoice.customerGstin, customerStateCode: n.invoice.customerStateCode,
    interState: n.invoice.interState, totalPaisa: n.totalPaisa, lines: n.invoice.lines.map(lineShape),
  }));
  const pur = purchases.map((p) => ({ taxable: p.taxablePaisa, cgst: p.cgstPaisa, sgst: p.sgstPaisa, igst: p.igstPaisa }));

  return { invoices: inv, creditNotes: cns, purchases: pur };
}

export async function salesRegisterFor(period) {
  const d = await periodData(period);
  return salesRegister(d.invoices, d.creditNotes);
}

export async function gstSummaryFor(period) {
  const d = await periodData(period);
  return gstSummary(d.invoices, d.creditNotes, d.purchases);
}

// Sales register and GST summary in the shape of GSTR-1 and GSTR-3B.
// Pure functions: they take plain invoice, credit note and purchase rows for
// a period and add them up, so every figure is unit tested.
//
// Rules used (stated in the README as assumptions):
//   * Every invoice issued in the period is reported, including ones later
//     cancelled; the cancelling credit note is reported separately, so the
//     two net to zero, as GSTR-1 expects.
//   * B2B = customer has a GSTIN (invoice-wise).
//   * B2CL = unregistered customer, inter-state, invoice value above Rs 1 lakh.
//   * B2CS = every other unregistered sale, summed by place of supply and rate.
//   * HSN summary and GSTR-3B table 3.1(a) are net of credit notes.
//   * GSTR-3B table 4(A)(5) = GST on purchases in the period (input tax credit).

export const B2CL_LIMIT_PAISA = 100000 * 100; // Rs 1,00,000

const tax = (r) => r.cgst + r.sgst + r.igst;

function add(into, r, sign = 1) {
  into.taxable += sign * r.taxable;
  into.cgst += sign * r.cgst;
  into.sgst += sign * r.sgst;
  into.igst += sign * r.igst;
  return into;
}
const zero = () => ({ taxable: 0, cgst: 0, sgst: 0, igst: 0 });

// invoice = { id, number, dateText, customerId, customerName, customerGstin,
//             customerStateCode, interState, status, totalPaisa,
//             lines: [{ itemId, description, hsnCode, qty, taxable, gstRateBp, cgst, sgst, igst }] }
// creditNote = { number, dateText, invoiceNumber, customerId, customerName,
//                customerGstin, customerStateCode, interState, totalPaisa, lines: [...same as invoice lines] }

// Sales register: one row per invoice line, plus summaries.
export function salesRegister(invoices, creditNotes) {
  const rows = [];
  for (const inv of invoices) {
    for (const l of inv.lines) {
      rows.push({ kind: "Invoice", number: inv.number, dateText: inv.dateText, customerId: inv.customerId, customerName: inv.customerName,
        customerGstin: inv.customerGstin, status: inv.status, ...l, total: l.taxable + tax(l) });
    }
  }
  for (const cn of creditNotes) {
    for (const l of cn.lines) {
      rows.push({ kind: "Credit note", number: cn.number, against: cn.invoiceNumber, dateText: cn.dateText, customerId: cn.customerId,
        customerName: cn.customerName, customerGstin: cn.customerGstin, status: "POSTED",
        ...l, qty: -l.qty, taxable: -l.taxable, cgst: -l.cgst, sgst: -l.sgst, igst: -l.igst, total: -(l.taxable + tax(l)) });
    }
  }
  rows.sort((a, b) => a.dateText.localeCompare(b.dateText) || a.number.localeCompare(b.number));

  const group = (keyFn, labelFn) => {
    const map = new Map();
    for (const r of rows) {
      const k = keyFn(r);
      const g = map.get(k) ?? { key: k, label: labelFn(r), qty: 0, invoices: new Set(), ...zero(), total: 0 };
      g.qty += r.qty;
      if (r.kind === "Invoice") g.invoices.add(r.number);
      add(g, r);
      g.total += r.total;
      map.set(k, g);
    }
    return [...map.values()].map((g) => ({ ...g, invoices: g.invoices.size })).sort((a, b) => b.taxable - a.taxable);
  };

  const totals = rows.reduce((t, r) => { add(t, r); t.total += r.total; t.qty += r.qty; return t; }, { ...zero(), total: 0, qty: 0 });
  return {
    rows,
    byCustomer: group((r) => r.customerId, (r) => r.customerName),
    byProduct: group((r) => r.itemId, (r) => r.description),
    totals,
  };
}

// GSTR-1 tables and the GSTR-3B summary.
export function gstSummary(invoices, creditNotes, purchases = []) {
  const b2b = [];
  const b2cl = [];
  const b2cs = new Map();
  const hsn = new Map();

  for (const inv of invoices) {
    const byRate = new Map();
    for (const l of inv.lines) {
      const r = byRate.get(l.gstRateBp) ?? { rateBp: l.gstRateBp, ...zero() };
      byRate.set(l.gstRateBp, add(r, l));
    }
    const base = { number: inv.number, dateText: inv.dateText, customerName: inv.customerName, customerGstin: inv.customerGstin,
      placeOfSupply: inv.customerStateCode, invoiceValue: inv.totalPaisa, status: inv.status };
    for (const r of byRate.values()) {
      if (inv.customerGstin) b2b.push({ ...base, ...r });
      else if (inv.interState && inv.totalPaisa > B2CL_LIMIT_PAISA) b2cl.push({ ...base, ...r });
      else {
        const k = `${inv.customerStateCode}|${r.rateBp}`;
        const g = b2cs.get(k) ?? { placeOfSupply: inv.customerStateCode, rateBp: r.rateBp, interState: inv.interState, ...zero() };
        b2cs.set(k, add(g, r));
      }
    }
    for (const l of inv.lines) {
      const k = `${l.hsnCode ?? "NA"}|${l.gstRateBp}`;
      const g = hsn.get(k) ?? { hsnCode: l.hsnCode ?? "", description: l.description, rateBp: l.gstRateBp, qty: 0, ...zero() };
      g.qty += l.qty;
      hsn.set(k, add(g, l));
    }
  }

  const notes = creditNotes.map((cn) => {
    const t = cn.lines.reduce((s, l) => add(s, l), zero());
    for (const l of cn.lines) {
      const k = `${l.hsnCode ?? "NA"}|${l.gstRateBp}`;
      const g = hsn.get(k) ?? { hsnCode: l.hsnCode ?? "", description: l.description, rateBp: l.gstRateBp, qty: 0, ...zero() };
      g.qty -= l.qty;
      hsn.set(k, add(g, l, -1));
    }
    return { number: cn.number, dateText: cn.dateText, invoiceNumber: cn.invoiceNumber, customerName: cn.customerName,
      customerGstin: cn.customerGstin, placeOfSupply: cn.customerStateCode, registered: Boolean(cn.customerGstin), noteValue: cn.totalPaisa, ...t };
  });

  // GSTR-3B 3.1(a): outward taxable supplies, net of credit notes.
  const outward = zero();
  for (const inv of invoices) for (const l of inv.lines) add(outward, l);
  for (const n of notes) add(outward, n, -1);

  // GSTR-3B 4(A)(5): input tax credit on purchases.
  const itc = zero();
  for (const p of purchases) add(itc, p);

  // Simple net position per tax head (the portal's set-off order across heads is not modelled).
  const net = {
    igst: outward.igst - itc.igst,
    cgst: outward.cgst - itc.cgst,
    sgst: outward.sgst - itc.sgst,
  };

  return {
    b2b,
    b2cl,
    b2cs: [...b2cs.values()],
    creditNotes: notes,
    hsn: [...hsn.values()].sort((a, b) => a.hsnCode.localeCompare(b.hsnCode)),
    gstr3b: { outward, itc, net },
  };
}

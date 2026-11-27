// Line and document totals for bills (purchases now, sales invoices later).
// Pure functions, used both by the server (to save) and by the browser
// (to show live totals while typing), so both always agree.
import { divRound } from "./valuation.js";
import { splitGst } from "./gst.js";

// qty in base units, rate in paisa per `factor` base units (e.g. per kg = 1000 g)
// lineAmounts({ qty: 60000, factor: 1000, ratePaisa: 4500, gstRateBp: 0, interState: false })
//   -> taxable 270000 (60 kg x Rs 45 = Rs 2,700), no GST
export function lineAmounts({ qty, factor, ratePaisa, gstRateBp, interState }) {
  const taxable = divRound(qty * ratePaisa, factor);
  const { cgst, sgst, igst } = splitGst(taxable, gstRateBp, interState);
  return { taxable, cgst, sgst, igst, total: taxable + cgst + sgst + igst };
}

export function documentTotals(lines) {
  const t = { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
  for (const l of lines) {
    t.taxable += l.taxable;
    t.cgst += l.cgst;
    t.sgst += l.sgst;
    t.igst += l.igst;
    t.total += l.total;
  }
  return t;
}

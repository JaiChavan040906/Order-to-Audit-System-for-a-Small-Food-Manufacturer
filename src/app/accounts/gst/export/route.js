// GET /accounts/gst/export?from=&to=&table=3b|b2b|b2cl|b2cs|cdn|hsn|all -> CSV
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { paisaToRupees as rs, bpToPercent } from "@/lib/money";
import { stateName } from "@/lib/gst";
import { periodFromParams } from "@/lib/dates";
import { gstSummaryFor } from "@/lib/reportsDb";
import { csvResponse } from "@/lib/csv";

const pos = (code) => `${code}-${stateName(code)}`;
const TAX_HEAD = ["Taxable value (Rs)", "IGST (Rs)", "CGST (Rs)", "SGST (Rs)"];
const tax = (r) => [rs(r.taxable), rs(r.igst), rs(r.cgst), rs(r.sgst)];

function tables(s) {
  const { outward, itc, net } = s.gstr3b;
  return {
    "3b": {
      title: "GSTR-3B summary",
      head: ["Table", ...TAX_HEAD],
      rows: [
        ["3.1(a) Outward taxable supplies", ...tax(outward)],
        ["4(A)(5) Input tax credit", ...tax(itc)],
        ["Net by tax head", "", rs(net.igst), rs(net.cgst), rs(net.sgst)],
      ],
    },
    b2b: {
      title: "GSTR-1 B2B",
      head: ["GSTIN of recipient", "Receiver name", "Invoice number", "Invoice date", "Invoice value (Rs)", "Place of supply", "Rate %", ...TAX_HEAD],
      rows: s.b2b.map((r) => [r.customerGstin, r.customerName, r.number, r.dateText, rs(r.invoiceValue), pos(r.placeOfSupply), bpToPercent(r.rateBp), ...tax(r)]),
    },
    b2cl: {
      title: "GSTR-1 B2CL",
      head: ["Invoice number", "Invoice date", "Invoice value (Rs)", "Place of supply", "Rate %", ...TAX_HEAD],
      rows: s.b2cl.map((r) => [r.number, r.dateText, rs(r.invoiceValue), pos(r.placeOfSupply), bpToPercent(r.rateBp), ...tax(r)]),
    },
    b2cs: {
      title: "GSTR-1 B2CS",
      head: ["Type", "Place of supply", "Rate %", ...TAX_HEAD],
      rows: s.b2cs.map((r) => [r.interState ? "Inter-state" : "Intra-state", pos(r.placeOfSupply), bpToPercent(r.rateBp), ...tax(r)]),
    },
    cdn: {
      title: "GSTR-1 credit notes",
      head: ["Table", "Note number", "Note date", "Against invoice", "Customer", "GSTIN", "Place of supply", "Note value (Rs)", ...TAX_HEAD],
      rows: s.creditNotes.map((r) => [r.registered ? "CDNR" : "CDNUR", r.number, r.dateText, r.invoiceNumber, r.customerName, r.customerGstin ?? "", pos(r.placeOfSupply), rs(r.noteValue), ...tax(r)]),
    },
    hsn: {
      title: "GSTR-1 HSN summary",
      head: ["HSN", "Description", "UQC", "Total quantity", "Rate %", ...TAX_HEAD],
      rows: s.hsn.map((r) => [r.hsnCode, r.description, "PAC", r.qty, bpToPercent(r.rateBp), ...tax(r)]),
    },
  };
}

export async function GET(request) {
  await requireRole(SECTION_ROLES["/accounts"]);
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const { from, to } = periodFromParams(params);
  const all = tables(await gstSummaryFor({ from, to }));

  if (all[params.table]) {
    const t = all[params.table];
    return csvResponse(`gst-${params.table}_${from}_to_${to}.csv`, t.head, t.rows);
  }
  // Every table in one file, one after another, each with its title row.
  const width = Math.max(...Object.values(all).map((t) => t.head.length));
  const rows = [];
  for (const t of Object.values(all)) {
    rows.push([t.title], t.head, ...t.rows, []);
  }
  return csvResponse(`gst-summary_${from}_to_${to}.csv`, [`GST summary ${from} to ${to}`, ...Array(width - 1).fill("")], rows);
}

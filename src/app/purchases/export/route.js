// GET /purchases/export?from=&to=&supplierId= -> purchase register CSV,
// one row per bill line, ready for the accountant.
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { paisaToRupees, bpToPercent } from "@/lib/money";
import { formatScaled } from "@/lib/decimal";
import { factorFor } from "@/lib/units";
import { stateName } from "@/lib/gst";
import { periodFromParams, toDateInput } from "@/lib/dates";
import { csvResponse } from "@/lib/csv";
import { purchaseRegister } from "../data";

export async function GET(request) {
  await requireRole(SECTION_ROLES["/purchases"]);
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const { from, to } = periodFromParams(params);
  const purchases = await purchaseRegister({ from, to, supplierId: Number(params.supplierId) || null });

  const headers = [
    "Date", "Number", "Status", "Supplier", "Supplier GSTIN", "Supplier state", "Supplier bill no", "Bill date",
    "Item", "HSN", "Qty", "Unit", "Rate (Rs)", "Taxable (Rs)", "GST %", "CGST (Rs)", "SGST (Rs)", "IGST (Rs)", "Line total (Rs)",
  ];
  const rows = purchases.flatMap((p) =>
    p.lines.map((l) => {
      const qty = formatScaled(l.qty, factorFor(l.item, l.unitCode));
      return [
        toDateInput(p.date), p.number, p.status, p.supplier.name, p.supplier.gstin ?? "",
        stateName(p.supplier.stateCode), p.supplierInvoiceNo, toDateInput(p.supplierInvoiceDate),
        l.item.name, l.item.hsnCode ?? "", qty, l.unitCode, paisaToRupees(l.ratePaisa),
        paisaToRupees(l.taxablePaisa), bpToPercent(l.gstRateBp), paisaToRupees(l.cgstPaisa),
        paisaToRupees(l.sgstPaisa), paisaToRupees(l.igstPaisa),
        paisaToRupees(l.taxablePaisa + l.cgstPaisa + l.sgstPaisa + l.igstPaisa),
      ];
    })
  );
  return csvResponse(`purchase-register_${from}_to_${to}.csv`, headers, rows);
}

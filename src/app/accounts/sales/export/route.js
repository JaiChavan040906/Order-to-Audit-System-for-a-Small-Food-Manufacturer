// GET /accounts/sales/export?from=&to=&view=invoices|customers|products -> CSV
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { paisaToRupees, bpToPercent } from "@/lib/money";
import { periodFromParams } from "@/lib/dates";
import { salesRegisterFor } from "@/lib/reportsDb";
import { csvResponse } from "@/lib/csv";

const rs = paisaToRupees;
const MONEY = ["Taxable (Rs)", "CGST (Rs)", "SGST (Rs)", "IGST (Rs)", "Total (Rs)"];
const amounts = (r) => [rs(r.taxable), rs(r.cgst), rs(r.sgst), rs(r.igst), rs(r.total)];

export async function GET(request) {
  await requireRole(SECTION_ROLES["/accounts"]);
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const { from, to } = periodFromParams(params);
  const reg = await salesRegisterFor({ from, to });

  if (params.view === "customers") {
    return csvResponse(`sales-by-customer_${from}_to_${to}.csv`, ["Customer", "Invoices", "Packets", ...MONEY],
      reg.byCustomer.map((r) => [r.label, r.invoices, r.qty, ...amounts(r)]));
  }
  if (params.view === "products") {
    return csvResponse(`sales-by-product_${from}_to_${to}.csv`, ["Product", "Packets sold", ...MONEY],
      reg.byProduct.map((r) => [r.label, r.qty, ...amounts(r)]));
  }
  return csvResponse(
    `sales-register_${from}_to_${to}.csv`,
    ["Date", "Type", "Number", "Against invoice", "Status", "Customer", "GSTIN", "Product", "HSN", "Qty", "GST %", ...MONEY],
    reg.rows.map((r) => [
      r.dateText, r.kind, r.number, r.against ?? "", r.status, r.customerName, r.customerGstin ?? "Unregistered",
      r.description, r.hsnCode ?? "", r.qty, bpToPercent(r.gstRateBp), ...amounts(r),
    ])
  );
}

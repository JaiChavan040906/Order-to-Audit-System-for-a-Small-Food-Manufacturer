// GET /costing/export?from=&to= -> cost per run and per packet (CSV).
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { paisaToRupees, bpToPercent } from "@/lib/money";
import { costingForPeriod } from "@/lib/costingDb";
import { periodFromParams, toDateInput } from "@/lib/dates";
import { csvResponse } from "@/lib/csv";

export async function GET(request) {
  await requireRole(SECTION_ROLES["/costing"]);
  const { from, to } = periodFromParams(Object.fromEntries(request.nextUrl.searchParams));
  const { rows } = await costingForPeriod({ from, to });
  const r = (p) => (p == null ? "" : paisaToRupees(p));
  const headers = [
    "Run", "Completed", "Product", "Good packets", "Materials (Rs)", "Run overheads (Rs)", "Monthly overheads (Rs)",
    "Total cost (Rs)", "Cost per packet (Rs)", "Selling price (Rs)", "Margin per packet (Rs)", "Margin %",
  ];
  const data = rows.map((x) => [
    x.run.number, toDateInput(x.run.completedDate), x.run.outputItem.name, x.goodPackets,
    r(x.materialPaisa), r(x.directPaisa), r(x.allocatedPaisa), r(x.totalPaisa), r(x.perPacketPaisa),
    r(x.run.outputItem.sellingPricePaisa), r(x.margin?.marginPaisa), x.margin ? bpToPercent(x.margin.marginBp) : "",
  ]);
  return csvResponse(`costing_${from}_to_${to}.csv`, headers, data);
}

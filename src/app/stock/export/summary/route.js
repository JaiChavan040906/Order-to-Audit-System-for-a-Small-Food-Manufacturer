// GET /stock/export/summary?from=YYYY-MM-DD&to=YYYY-MM-DD -> CSV download
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { stockSummary } from "@/lib/stock";
import { averageRate } from "@/lib/valuation";
import { factorFor, qtyInUnit } from "@/lib/units";
import { paisaToRupees } from "@/lib/money";
import { istDayEnd, istDayStart, periodFromParams } from "@/lib/dates";
import { csvResponse } from "@/lib/csv";

const TYPE_LABEL = { RAW: "Raw material", PACKAGING: "Packaging", FINISHED: "Finished goods" };

export async function GET(request) {
  await requireRole(SECTION_ROLES["/stock"]);
  const { from, to } = periodFromParams(Object.fromEntries(request.nextUrl.searchParams));
  const rows = await stockSummary({ fromDate: istDayStart(from), toDateExclusive: istDayEnd(to) });

  const headers = [
    "Type", "Code", "Item", "Unit", "Opening", "Receipts", "Issues", "Adjustments",
    "Closing", "Average rate (Rs per unit)", "Closing value (Rs)",
  ];
  const data = rows.map((r) => {
    const unit = r.item.displayUnitCode;
    const q = (n) => qtyInUnit(r.item, n, unit);
    const rate = averageRate(r.closing, r.closingValue, factorFor(r.item, unit));
    return [
      TYPE_LABEL[r.item.type], r.item.code, r.item.name, unit,
      q(r.opening), q(r.receipts), q(r.issues), q(r.adjustments), q(r.closing),
      rate == null ? "" : paisaToRupees(rate), paisaToRupees(r.closingValue),
    ];
  });

  return csvResponse(`stock-summary_${from}_to_${to}.csv`, headers, data);
}

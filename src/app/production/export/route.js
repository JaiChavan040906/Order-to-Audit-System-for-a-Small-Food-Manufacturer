// GET /production/export?from=&to= -> production report CSV:
// one row per material per run (planned vs actual), plus one yield row per run.
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { qtyInUnit } from "@/lib/units";
import { paisaToRupees, bpToPercent } from "@/lib/money";
import { formatScaled } from "@/lib/decimal";
import { periodFromParams, toDateInput } from "@/lib/dates";
import { csvResponse } from "@/lib/csv";
import { loadRuns } from "../data";

const pct = (bp) => (bp == null ? "" : bpToPercent(bp));

export async function GET(request) {
  await requireRole(SECTION_ROLES["/production"]);
  const { from, to } = periodFromParams(Object.fromEntries(request.nextUrl.searchParams));
  const runs = (await loadRuns({ from, to })).reverse();

  const headers = [
    "Run", "Date", "Status", "Product", "Batches", "Line", "Unit", "Planned", "Actual",
    "Damaged", "Variance", "Variance %", "Flagged", "Cost (Rs)",
  ];
  const rows = [];
  for (const r of runs) {
    const base = [r.number, toDateInput(r.date), r.status, r.outputItem.name, formatScaled(r.batchesMilli, 1000)];
    const unit = r.outputItem.displayUnitCode;
    rows.push([
      ...base, "Yield (good packets)", unit, qtyInUnit(r.outputItem, r.expectedOutput),
      r.actualOutput != null ? qtyInUnit(r.outputItem, r.actualOutput) : "", "",
      r.actualOutput != null ? qtyInUnit(r.outputItem, r.actualOutput - r.expectedOutput) : "",
      pct(r.analysis.yieldVarBp), r.analysis.yieldFlagged ? "YES" : "", paisaToRupees(r.materialCostPaisa),
    ]);
    for (const l of r.analysis.lines) {
      const q = (n) => (n == null ? "" : qtyInUnit(l.material, n));
      rows.push([
        ...base, l.material.name, l.material.displayUnitCode, q(l.planned), q(l.actualQty),
        l.wastageQty ? q(l.wastageQty) : "", q(l.varQty), pct(l.varBp), l.flagged ? "YES" : "", paisaToRupees(l.valuePaisa),
      ]);
    }
  }
  return csvResponse(`production-report_${from}_to_${to}.csv`, headers, rows);
}

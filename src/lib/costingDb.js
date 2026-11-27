// Costing from the database: every completed run with its full cost.
import "server-only";
import { db } from "@/lib/db";
import { allocateByOutput, margin, productCost, runCost } from "@/lib/costing";
import { istDayEnd, istDayStart, toDateInput } from "@/lib/dates";

const monthOf = (date) => toDateInput(date).slice(0, 7); // "2026-11"

function monthStart(month) {
  return istDayStart(`${month}-01`);
}
function nextMonthStart(month) {
  const [y, m] = month.split("-").map(Number);
  return istDayStart(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`);
}

// Months ("YYYY-MM") touched by a date range.
function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const [ty, tm] = to.slice(0, 7).split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

// Completed runs in a period with material, direct and allocated overheads.
// Monthly overheads are shared over ALL runs completed in that month (not
// just the ones inside the chosen dates), so a run's share never depends on
// the report's date filter.
export async function costingForPeriod({ from, to }) {
  const months = monthsBetween(from, to);
  const [runs, monthly] = await Promise.all([
    db.productionRun.findMany({
      where: { status: "COMPLETED", completedDate: { gte: monthStart(months[0]), lt: nextMonthStart(months.at(-1)) } },
      include: { outputItem: true, overheads: true },
      orderBy: [{ completedDate: "asc" }, { id: "asc" }],
    }),
    db.monthlyOverhead.findMany({ where: { month: { in: months } }, orderBy: [{ month: "asc" }, { id: "asc" }], include: { createdBy: { select: { name: true } } } }),
  ]);

  const allocated = {};
  for (const month of months) {
    const pool = monthly.filter((o) => o.month === month).reduce((s, o) => s + o.amountPaisa, 0);
    const inMonth = runs.filter((r) => monthOf(r.completedDate) === month).map((r) => ({ id: r.id, goodPackets: r.actualOutput }));
    Object.assign(allocated, allocateByOutput(pool, inMonth));
  }

  const fromDate = istDayStart(from);
  const toDate = istDayEnd(to);
  const rows = runs
    .filter((r) => r.completedDate >= fromDate && r.completedDate < toDate)
    .map((r) => {
      const directPaisa = r.overheads.reduce((s, o) => s + o.amountPaisa, 0);
      const cost = runCost({ materialPaisa: r.materialCostPaisa, directPaisa, allocatedPaisa: allocated[r.id] ?? 0, goodPackets: r.actualOutput });
      return { run: r, goodPackets: r.actualOutput, ...cost, margin: margin(r.outputItem.sellingPricePaisa, cost.perPacketPaisa) };
    });

  const byProduct = Object.values(
    rows.reduce((acc, row) => {
      const k = row.run.outputItemId;
      (acc[k] ??= { item: row.run.outputItem, rows: [] }).rows.push(row);
      return acc;
    }, {})
  ).map(({ item, rows: productRows }) => {
    const p = productCost(productRows);
    return { item, runs: productRows.length, ...p, margin: margin(item.sellingPricePaisa, p.perPacketPaisa) };
  });

  return { rows, byProduct, monthly, months };
}

// One run's cost, including its share of that month's general overheads.
export async function costForRun(run) {
  if (run.status !== "COMPLETED") {
    const directPaisa = (run.overheads ?? []).reduce((s, o) => s + o.amountPaisa, 0);
    return runCost({ materialPaisa: run.materialCostPaisa, directPaisa, goodPackets: 0 });
  }
  const day = toDateInput(run.completedDate);
  const { rows } = await costingForPeriod({ from: day, to: day });
  return rows.find((r) => r.run.id === run.id) ?? null;
}

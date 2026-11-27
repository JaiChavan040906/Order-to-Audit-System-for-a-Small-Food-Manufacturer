// Loads runs with everything needed to analyse them. Shared by the pages
// and the production report export.
import "server-only";
import { db } from "@/lib/db";
import { analyseRun } from "@/lib/production";
import { istDayEnd, istDayStart } from "@/lib/dates";

const RUN_INCLUDE = {
  overheads: { orderBy: { id: "asc" } },
  outputItem: { include: { extraUnits: true } },
  bom: { select: { name: true } },
  createdBy: { select: { name: true } },
  completedBy: { select: { name: true } },
  cancelledBy: { select: { name: true } },
  lines: { include: { material: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
};

export function withAnalysis(run) {
  const lines = run.lines.map((l) => ({ ...l, materialType: l.material.type }));
  return { ...run, analysis: analyseRun(run, lines) };
}

export async function loadRun(id) {
  const run = await db.productionRun.findUnique({ where: { id }, include: RUN_INCLUDE });
  return run ? withAnalysis(run) : null;
}

export async function loadRuns({ from, to }) {
  const runs = await db.productionRun.findMany({
    where: { date: { gte: istDayStart(from), lt: istDayEnd(to) } },
    include: RUN_INCLUDE,
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  return runs.map(withAnalysis);
}

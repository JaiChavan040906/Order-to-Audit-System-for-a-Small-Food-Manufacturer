import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { bpToPercent, formatINR, formatVariance } from "@/lib/money";
import { formatScaled } from "@/lib/decimal";
import { formatQty, unitsForItem } from "@/lib/units";
import { formatDate, toDateInput } from "@/lib/dates";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import CancelForm from "@/components/CancelForm";
import { cancelRun, completeRun } from "../../actions";
import { loadRun } from "../../data";
import CompleteRunForm from "./CompleteRunForm";
import RunCostCard from "./RunCostCard";
import { costForRun } from "@/lib/costingDb";

export const metadata = { title: "Production run | Production" };

function signedQty(item, q) {
  if (q == null) return "—";
  if (q === 0) return "0";
  return `${q > 0 ? "+" : "−"}${formatQty(item, Math.abs(q))}`;
}

export default async function RunPage({ params }) {
  const session = await getSession();
  const { id } = await params;
  const run = await loadRun(Number(id) || 0);
  if (!run) notFound();

  const { analysis } = run;
  const cost = await costForRun(run);
  const item = run.outputItem;
  const inProgress = run.status === "IN_PROGRESS";
  const carton = item.extraUnits.find((u) => u.unitCode === "CTN");

  return (
    <>
      <PageHeader title={`Run ${run.number}: ${item.name}`}>
        <Badge tone={inProgress ? "amber" : run.status === "COMPLETED" ? "green" : "slate"}>{run.status.replace("_", " ")}</Badge>
        <ButtonLink href="/production" variant="secondary">All runs</ButtonLink>
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {/* Output and yield */}
          <Card>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Batches</p>
                <p className="text-lg font-semibold">{formatScaled(run.batchesMilli, 1000)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Expected output</p>
                <p className="text-lg font-semibold">{formatQty(item, run.expectedOutput)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Good output</p>
                <p className="text-lg font-semibold">
                  {run.actualOutput != null ? formatQty(item, run.actualOutput) : "—"}
                </p>
                {run.actualOutput != null && carton && (
                  <p className="text-xs text-slate-500">{formatQty(item, run.actualOutput, "CTN")}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Yield variance</p>
                <p className={`text-lg font-semibold ${analysis.yieldFlagged ? "text-red-700" : ""}`}>
                  {formatVariance(analysis.yieldVarBp)}
                </p>
                {analysis.yieldFlagged && <Badge tone="red">beyond {bpToPercent(run.toleranceBp)}%</Badge>}
              </div>
            </div>
          </Card>

          {/* Planned vs actual consumption */}
          <Card>
            <h2 className="mb-1 font-semibold">Planned vs actual consumption</h2>
            <p className="mb-4 text-xs text-slate-500">
              Raw materials are planned for the batches started; packaging for the good packets packed.
              Lines beyond ±{bpToPercent(run.toleranceBp)}% are flagged.
            </p>
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Material</th>
                    <th className="px-3 py-2.5 text-right font-medium">Planned</th>
                    <th className="px-3 py-2.5 text-right font-medium">Actual</th>
                    <th className="px-3 py-2.5 text-right font-medium">Variance</th>
                    <th className="px-5 py-2.5 text-right font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysis.lines.map((l) => (
                    <tr key={l.id} className={l.flagged ? "bg-red-50/70" : ""}>
                      <td className="px-5 py-3">
                        <Link className="font-medium text-slate-900 hover:underline" href={`/stock/ledger/${l.materialItemId}`}>{l.material.name}</Link>
                        <span className="block text-xs text-slate-400">{l.material.type === "RAW" ? "Raw material" : "Packaging"}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{l.planned != null ? formatQty(l.material, l.planned) : <span className="text-xs text-slate-400">after packing</span>}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {l.actualQty != null ? formatQty(l.material, l.actualQty) : "—"}
                        {l.wastageQty > 0 && <span className="block text-xs text-amber-700">{formatQty(l.material, l.wastageQty)} damaged</span>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span className={l.flagged ? "font-semibold text-red-700" : ""}>
                          {formatVariance(l.varBp)}{l.flagged && " ⚠"}
                        </span>
                        {l.varQty ? <span className="block text-xs text-slate-500">{signedQty(l.material, l.varQty)}</span> : null}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatINR(l.valuePaisa)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200">
                  <tr>
                    <td colSpan={4} className="px-5 pt-3 text-right font-medium">Material cost</td>
                    <td className="px-5 pt-3 text-right font-semibold tabular-nums">{formatINR(run.materialCostPaisa)}</td>
                  </tr>
                  {analysis.materialCostPerUnit != null && (
                    <tr>
                      <td colSpan={4} className="px-5 py-1 text-right text-slate-600">Material cost per good packet</td>
                      <td className="px-5 py-1 text-right tabular-nums">{formatINR(analysis.materialCostPerUnit)}</td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Costs use weighted average purchase rates. Labour and gas/power are added in &ldquo;Cost of this run&rdquo;.
            </p>
          </Card>

          {inProgress && canEdit(session.role, "production") && (
            <CompleteRunForm
              action={completeRun.bind(null, run.id)}
              today={toDateInput()}
              startDate={toDateInput(run.date)}
              run={{
                expectedOutput: run.expectedOutput,
                bomBatchOutputQty: run.bomBatchOutputQty,
                outputUnits: unitsForItem(item).filter((u) => u.code !== "PCS"),
                outputUnit: item.displayUnitCode,
              }}
              packaging={run.lines
                .filter((l) => l.material.type === "PACKAGING")
                .map((l) => ({ itemId: l.materialItemId, name: l.material.name, qtyPerBatch: l.qtyPerBatch, unit: l.material.displayUnitCode }))}
            />
          )}
        </div>

        <div className="space-y-4">
          <RunCostCard run={run} cost={cost} editable={canEdit(session.role, "costing")} />
          <Card>
            <h2 className="mb-2 font-semibold">Details</h2>
            <dl className="grid grid-cols-[7rem_1fr] gap-y-1 text-sm">
              <dt className="text-slate-500">Recipe</dt><dd>{run.bom.name}</dd>
              <dt className="text-slate-500">Started</dt><dd>{formatDate(run.date)} by {run.createdBy.name}</dd>
              {run.completedDate && (<><dt className="text-slate-500">Completed</dt><dd>{formatDate(run.completedDate)} by {run.completedBy?.name}</dd></>)}
              <dt className="text-slate-500">Tolerance</dt><dd>±{bpToPercent(run.toleranceBp)}%</dd>
              {run.scrapNote && (<><dt className="text-slate-500">Scrap</dt><dd>{run.scrapNote}</dd></>)}
              {run.notes && (<><dt className="text-slate-500">Notes</dt><dd>{run.notes}</dd></>)}
            </dl>
          </Card>

          {analysis.flagCount > 0 && run.status !== "CANCELLED" && (
            <Card className="border border-red-200">
              <h2 className="mb-1 font-semibold text-red-700">Variance alerts</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {analysis.yieldFlagged && (
                  <li>Yield {formatVariance(analysis.yieldVarBp)}: {run.actualOutput} good packets against {run.expectedOutput} expected.</li>
                )}
                {analysis.lines.filter((l) => l.flagged).map((l) => (
                  <li key={l.id}>
                    {l.material.name} {formatVariance(l.varBp)}: used {formatQty(l.material, l.actualQty)} against {formatQty(l.material, l.planned)} planned
                    {l.wastageQty ? ` (${formatQty(l.material, l.wastageQty)} damaged)` : ""}.
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {run.status === "CANCELLED" && (
            <Card>
              <h2 className="mb-1 font-semibold">Cancelled</h2>
              <p className="text-sm">By {run.cancelledBy?.name} on {formatDate(run.cancelledAt)}: {run.cancelReason}</p>
              <p className="mt-1 text-xs text-slate-500">All its stock movements were reversed.</p>
            </Card>
          )}

          {run.status !== "CANCELLED" && canEdit(session.role, "productionCancel") && (
            <Card>
              <h2 className="mb-1 font-semibold">Cancel this run</h2>
              <p className="mb-2 text-xs text-slate-500">
                Returns the issued materials and removes the packets made. Refused if the packets were already dispatched.
              </p>
              <CancelForm action={cancelRun.bind(null, run.id)} label="Cancel run" />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

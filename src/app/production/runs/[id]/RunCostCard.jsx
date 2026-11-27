// Cost of a run: materials + overheads booked to it (+ share of monthly
// overheads) = total, and the cost of one good packet against its price.
import { Trash2 } from "lucide-react";
import { formatINR, bpToPercent } from "@/lib/money";
import { OVERHEAD_LABEL } from "@/lib/costing";
import { formatDate } from "@/lib/dates";
import { Card } from "@/components/ui";
import { addRunOverhead, deleteRunOverhead } from "@/app/costing/actions";
import AddOverheadForm from "./AddOverheadForm";

export default function RunCostCard({ run, cost, editable }) {
  const selling = run.outputItem.sellingPricePaisa;
  const completed = run.status === "COMPLETED";

  return (
    <Card title="Cost of this run" subtitle="Materials at weighted average cost, plus overheads">
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between"><dt className="text-slate-500">Materials issued</dt><dd className="tabular-nums">{formatINR(cost?.materialPaisa ?? run.materialCostPaisa)}</dd></div>
        {run.overheads.map((o) => (
          <div key={o.id} className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">
              {OVERHEAD_LABEL[o.kind]}{o.description ? ` · ${o.description}` : ""}
              <span className="block text-[11px] text-slate-400">{formatDate(o.createdAt)}</span>
            </dt>
            <dd className="flex items-center gap-1 tabular-nums">
              {formatINR(o.amountPaisa)}
              {editable && run.status !== "CANCELLED" && (
                <form action={deleteRunOverhead.bind(null, o.id)}>
                  <button className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${OVERHEAD_LABEL[o.kind]}`} title="Remove">
                    <Trash2 size={14} aria-hidden />
                  </button>
                </form>
              )}
            </dd>
          </div>
        ))}
        {cost?.allocatedPaisa > 0 && (
          <div className="flex justify-between"><dt className="text-slate-500">Share of monthly overheads</dt><dd className="tabular-nums">{formatINR(cost.allocatedPaisa)}</dd></div>
        )}
        <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold"><dt>Total cost</dt><dd className="tabular-nums">{formatINR(cost?.totalPaisa ?? run.materialCostPaisa)}</dd></div>
      </dl>

      {completed && cost?.perPacketPaisa != null && (
        <div className="mt-4 rounded-xl bg-brand-50 p-4">
          <p className="text-xs font-medium text-brand-800">Cost per good packet ({run.actualOutput} packets)</p>
          <p className="mt-0.5 text-2xl font-bold tracking-tight text-brand-900">{formatINR(cost.perPacketPaisa)}</p>
          {cost.margin && (
            <p className="mt-1 text-sm text-slate-700">
              Selling at {formatINR(selling)}: margin <strong>{formatINR(cost.margin.marginPaisa)}</strong> per packet ({bpToPercent(cost.margin.marginBp)}%)
            </p>
          )}
        </div>
      )}

      {editable && run.status !== "CANCELLED" && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <AddOverheadForm action={addRunOverhead.bind(null, run.id)} />
        </div>
      )}
    </Card>
  );
}

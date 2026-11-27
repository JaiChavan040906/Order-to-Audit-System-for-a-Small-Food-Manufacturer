import Link from "next/link";
import { Trash2 } from "lucide-react";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { bpToPercent, formatINR } from "@/lib/money";
import { OVERHEAD_LABEL } from "@/lib/costing";
import { costingForPeriod } from "@/lib/costingDb";
import { formatDate, periodFromParams, toDateInput } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, StatCard, Table } from "@/components/ui";
import { deleteMonthlyOverhead } from "./actions";
import MonthlyOverheadForm from "./MonthlyOverheadForm";

export const metadata = { title: "Costing" };

// Cost make-up as one bar: materials / run overheads / monthly share.
// Each part is also named with its amount, so colour is never the only cue.
const PARTS = [
  { key: "materialPaisa", label: "Materials", color: "bg-brand-700" },
  { key: "directPaisa", label: "Run overheads", color: "bg-amber-500" },
  { key: "allocatedPaisa", label: "Monthly overheads", color: "bg-sky-500" },
];

function CostBar({ parts }) {
  const total = PARTS.reduce((s, p) => s + parts[p.key], 0);
  if (!total) return null;
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {PARTS.filter((p) => parts[p.key] > 0).map((p) => (
          <div key={p.key} className={`${p.color} first:rounded-l-full last:rounded-r-full`} style={{ width: `${(parts[p.key] / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {PARTS.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${p.color}`} aria-hidden />
            {p.label} {formatINR(parts[p.key])} ({Math.round((parts[p.key] / total) * 100)}%)
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function CostingPage({ searchParams }) {
  const session = await getSession();
  const { from, to } = periodFromParams(await searchParams);
  const { rows, byProduct, monthly, months } = await costingForPeriod({ from, to });
  const canMonthly = canEdit(session.role, "monthlyOverheads");
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  const packets = rows.reduce((s, r) => s + r.goodPackets, 0);

  return (
    <>
      <PageHeader title="Costing" subtitle="Cost per packet from actual materials used and overheads, against the selling price.">
        <ButtonLink href={`/costing/export?from=${from}&to=${to}`} variant="secondary" icon="reports">Download CSV</ButtonLink>
      </PageHeader>
      <PeriodFilter from={from} to={to} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Runs costed" value={rows.length} hint={`${packets} good packets`} icon="factory" tone="blue" />
        <StatCard label="Materials" value={formatINR(sum("materialPaisa"))} hint="Weighted average cost" icon="boxes" tone="green" />
        <StatCard label="Overheads" value={formatINR(sum("directPaisa") + sum("allocatedPaisa"))} hint={`Run ${formatINR(sum("directPaisa"))} · monthly ${formatINR(sum("allocatedPaisa"))}`} icon="calculator" tone="amber" />
        <StatCard label="Total production cost" value={formatINR(sum("totalPaisa"))} icon="list" tone="slate" />
      </div>

      {!byProduct.length && <Card><EmptyState text="No completed production runs in this period." /></Card>}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {byProduct.map((p) => {
          const parts = Object.fromEntries(PARTS.map((x) => [x.key, rows.filter((r) => r.run.outputItemId === p.item.id).reduce((s, r) => s + r[x.key], 0)]));
          return (
            <Card key={p.item.id} title={p.item.name} subtitle={`${p.runs} run${p.runs === 1 ? "" : "s"} · ${p.packets} good packets`}>
              <div className="mb-5 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Cost per packet</p>
                  <p className="text-2xl font-bold tracking-tight">{formatINR(p.perPacketPaisa)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Selling price</p>
                  <p className="text-2xl font-bold tracking-tight text-slate-700">{p.item.sellingPricePaisa != null ? formatINR(p.item.sellingPricePaisa) : "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Margin per packet</p>
                  {p.margin ? (
                    <p className={`text-2xl font-bold tracking-tight ${p.margin.marginPaisa < 0 ? "text-red-700" : "text-emerald-700"}`}>
                      {formatINR(p.margin.marginPaisa)} <span className="text-sm font-semibold">({bpToPercent(p.margin.marginBp)}%)</span>
                    </p>
                  ) : <p className="text-2xl font-bold">—</p>}
                </div>
              </div>
              <CostBar parts={parts} />
            </Card>
          );
        })}
      </div>

      <Card title="Cost per run" subtitle="Every completed run in the period" className="mb-6">
        <Table
          columns={[
            { key: "run", label: "Run", render: (r) => <Link href={`/production/runs/${r.run.id}`} className="font-mono text-xs font-medium text-brand-800 hover:underline">{r.run.number}</Link> },
            { key: "date", label: "Completed", render: (r) => <span className="whitespace-nowrap">{formatDate(r.run.completedDate)}</span> },
            { key: "product", label: "Product", render: (r) => r.run.outputItem.name },
            { key: "packets", label: "Good packets", align: "right", render: (r) => r.goodPackets },
            { key: "mat", label: "Materials", align: "right", render: (r) => formatINR(r.materialPaisa) },
            { key: "oh", label: "Overheads", align: "right", render: (r) => formatINR(r.directPaisa + r.allocatedPaisa) },
            { key: "total", label: "Total", align: "right", render: (r) => formatINR(r.totalPaisa) },
            { key: "per", label: "Per packet", align: "right", render: (r) => <span className="font-semibold">{formatINR(r.perPacketPaisa)}</span> },
            {
              key: "margin",
              label: "Margin",
              align: "right",
              render: (r) => r.margin ? <Badge tone={r.margin.marginPaisa < 0 ? "red" : "green"}>{formatINR(r.margin.marginPaisa)} · {bpToPercent(r.margin.marginBp)}%</Badge> : "—",
            },
          ]}
          rows={rows.map((r) => ({ ...r, id: r.run.id }))}
          empty="No completed runs in this period."
        />
        {rows.some((r) => r.directPaisa === 0) && (
          <p className="mt-3 text-xs text-amber-700">Some runs have no labour or gas/power booked yet; open the run to add them.</p>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Monthly overheads" subtitle={`General costs for ${months.join(", ")}, shared by good packets produced in the month`}>
          {!monthly.length ? <EmptyState text="No monthly overheads entered." /> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {monthly.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-medium">{o.description}</span>
                    <span className="block text-xs text-slate-500">{o.month} · {OVERHEAD_LABEL[o.kind]} · by {o.createdBy.name}</span>
                  </span>
                  <span className="flex items-center gap-1 tabular-nums">
                    {formatINR(o.amountPaisa)}
                    {canMonthly && (
                      <form action={deleteMonthlyOverhead.bind(null, o.id)}>
                        <button className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${o.description}`}><Trash2 size={14} aria-hidden /></button>
                      </form>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {canMonthly && <div className="mt-4 border-t border-slate-100 pt-4"><MonthlyOverheadForm defaultMonth={toDateInput().slice(0, 7)} /></div>}
        </Card>

        <Card title="How cost is worked out">
          <ul className="space-y-2 text-sm text-slate-600">
            <li><strong className="text-slate-800">Materials</strong> at weighted average purchase cost, exactly as issued to the run (from the stock ledger).</li>
            <li><strong className="text-slate-800">Run overheads</strong> such as labour and gas are booked straight to the run they were spent on.</li>
            <li><strong className="text-slate-800">Monthly overheads</strong> (rent, salaries) are shared among that month&apos;s completed runs in proportion to their good packets.</li>
            <li>Cost per packet = total ÷ <strong className="text-slate-800">good</strong> packets, so wastage raises the cost of each good one.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}

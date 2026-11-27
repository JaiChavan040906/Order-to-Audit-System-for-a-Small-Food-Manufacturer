import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { formatINR, formatVariance } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { formatDate, istDayStart } from "@/lib/dates";
import { orderTotals, ordersByDay, productionThisMonth, stockHealth, stockTotals } from "@/lib/overview";
import { customerBalances } from "@/lib/receivablesDb";
import { costingForPeriod } from "@/lib/costingDb";
import { currentMonth } from "@/lib/dates";
import { bpToPercent } from "@/lib/money";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";
import ColumnChart from "@/components/charts/ColumnChart";
import StockHealth from "@/components/charts/StockHealth";

export const metadata = { title: "Dashboard | Owner" };

const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

export default async function OwnerDashboard() {
  const [orders, stock, health, production, trend, balances] = await Promise.all([
    orderTotals(),
    stockTotals(),
    stockHealth(),
    productionThisMonth(),
    ordersByDay(14),
    customerBalances(),
  ]);
  const costing = await costingForPeriod(currentMonth());
  const costByItem = Object.fromEntries(costing.byProduct.map((p) => [p.item.id, p]));
  const owed = balances.filter((b) => b.total > 0).sort((a, b) => b.total - a.total);
  const owedTotal = owed.reduce((s, b) => s + b.total, 0);
  const overdueTotal = owed.reduce((s, b) => s + b.overdue, 0);
  const waiting = orders.status.SUBMITTED?.count ?? 0;
  const trendTotal = trend.reduce((s, d) => s + d.totalPaisa, 0);
  const trendCount = trend.reduce((s, d) => s + d.count, 0);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="The factory at a glance: orders, stock, production and what needs your attention." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Orders today" value={orders.todayCount} hint={formatINR(orders.todayPaisa)} icon="orders" tone="blue" href="/sales" />
        <StatCard label="Waiting for approval" value={waiting} hint={waiting ? "On the sales desk" : "Nothing pending"} icon="list" tone={waiting ? "amber" : "slate"} href="/admin" />
        <StatCard label="Stock value" value={formatINR(stock.valuePaisa)} hint="At weighted average cost" icon="boxes" tone="green" href="/stock" />
        <StatCard
          label="Variance alerts"
          value={production.alerts.length}
          hint={`${production.completed.length} run${production.completed.length === 1 ? "" : "s"} completed this month`}
          icon="alert"
          tone={production.alerts.length ? "red" : "slate"}
          href="/production"
        />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Orders, last 14 days"
          subtitle={`${trendCount} order${trendCount === 1 ? "" : "s"} worth ${formatINR(trendTotal)} including GST`}
        >
          <ColumnChart
            title="Orders per day, last 14 days"
            data={trend.map((d) => ({
              key: d.day,
              label: DAY.format(istDayStart(d.day)),
              shortLabel: String(Number(d.day.slice(8))),
              value: d.count,
              valueText: `${d.count} order${d.count === 1 ? "" : "s"}`,
              detail: d.count ? formatINR(d.totalPaisa) : "",
            }))}
          />
        </Card>
        <Card title="Material stock" subtitle="Against each item's reorder level">
          <StockHealth rows={health} />
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Production variance alerts" subtitle="Runs this month beyond tolerance">
          {!production.alerts.length && <EmptyState text="No runs beyond tolerance this month." />}
          <ul className="space-y-3">
            {production.alerts.map(({ run, analysis }) => (
              <li key={run.id}>
                <Link href={`/production/runs/${run.id}`} className="flex gap-3 rounded-xl border border-red-100 bg-red-50/40 p-3.5 transition-colors hover:bg-red-50">
                  <span className="h-fit rounded-lg bg-red-100 p-2 text-red-700"><AlertTriangle size={18} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{run.number} · {run.outputItem.name}</span>
                      <span className="text-xs text-slate-500">{formatDate(run.date)}</span>
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {analysis.yieldFlagged && <Badge tone="red">Yield {formatVariance(analysis.yieldVarBp)}</Badge>}
                      {analysis.lines.filter((l) => l.flagged).map((l) => (
                        <Badge key={l.id} tone="red">{l.material.name} {formatVariance(l.varBp)}</Badge>
                      ))}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-6">
        <Card title="Outstanding dues" subtitle={overdueTotal ? `${formatINR(overdueTotal)} overdue` : "Nothing overdue"} action={<Link href="/admin/receivables" className="text-sm font-medium text-brand-800 hover:underline">Ageing</Link>}>
          <p className="mb-3 text-2xl font-bold tracking-tight">{formatINR(owedTotal)}</p>
          {!owed.length && <p className="text-sm text-slate-500">Every invoice is paid.</p>}
          <ul className="divide-y divide-slate-100">
            {owed.slice(0, 5).map((b) => (
              <li key={b.customer.id} className="flex items-center justify-between py-2 text-sm">
                <Link href={`/admin/receivables/${b.customer.id}`} className="font-medium hover:underline">{b.customer.name}</Link>
                <span className="text-right">
                  <span className="block font-semibold tabular-nums">{formatINR(b.total)}</span>
                  {b.overdue > 0 && <span className="text-xs text-red-700">{formatINR(b.overdue)} overdue</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Finished goods">
          <ul className="divide-y divide-slate-100">
            {stock.finished.map((f) => {
              const c = costByItem[f.item.id];
              return (
                <li key={f.item.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <Link href={`/stock/ledger/${f.item.id}`} className="font-medium hover:underline">{f.item.name}</Link>
                    <span className="font-semibold tabular-nums">{formatQty(f.item, f.qty)}</span>
                  </div>
                  {c?.perPacketPaisa != null ? (
                    <Link href="/costing" className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 hover:bg-slate-100">
                      <span><span className="block text-[11px] text-slate-500">Cost per packet</span><span className="font-semibold tabular-nums">{formatINR(c.perPacketPaisa)}</span></span>
                      <span><span className="block text-[11px] text-slate-500">Margin</span><span className="font-semibold tabular-nums text-emerald-700">{formatINR(c.margin.marginPaisa)} ({bpToPercent(c.margin.marginBp)}%)</span></span>
                    </Link>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">No completed run this month to cost.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
        </div>
      </div>
    </>
  );
}

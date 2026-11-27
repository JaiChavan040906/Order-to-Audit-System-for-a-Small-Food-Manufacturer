import Link from "next/link";
import { formatINR } from "@/lib/money";
import { AGE_BUCKETS } from "@/lib/receivables";
import { customerBalances } from "@/lib/receivablesDb";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export const metadata = { title: "Outstanding | Sales" };

export default async function ReceivablesPage() {
  const rows = await customerBalances();
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  const bucketTotal = (k) => rows.reduce((s, r) => s + r.buckets[k], 0);
  const advances = rows.filter((r) => r.balance < 0).reduce((s, r) => s - r.balance, 0);

  return (
    <>
      <PageHeader title="Outstanding" subtitle="What each customer owes today, aged by how long the invoices have been unpaid.">
        <ButtonLink href="/admin/receivables/export" variant="secondary" icon="reports">Download CSV</ButtonLink>
        <ButtonLink href="/admin/payments/new" icon="plus">Record payment</ButtonLink>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total outstanding" value={formatINR(sum("total"))} hint={`${rows.filter((r) => r.total > 0).length} customer${rows.filter((r) => r.total > 0).length === 1 ? "" : "s"} owe${rows.filter((r) => r.total > 0).length === 1 ? "s" : ""} money`} icon="clock" tone={sum("total") ? "amber" : "green"} />
        <StatCard label="Overdue" value={formatINR(sum("overdue"))} hint="Past the customer's credit days" icon="alert" tone={sum("overdue") ? "red" : "slate"} />
        <StatCard label="Collected so far" value={formatINR(sum("received"))} hint="All payments received" icon="wallet" tone="green" />
        <StatCard label="Advances held" value={formatINR(advances)} hint="Paid ahead of invoices" icon="list" tone="blue" />
      </div>

      <Card title="Ageing by customer" subtitle="Unpaid invoice amounts by age since the invoice date">
        {!rows.length ? <EmptyState text="No invoices or payments yet." /> : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-right">Invoiced</th>
                  <th className="px-3 py-2.5 text-right">Received</th>
                  {AGE_BUCKETS.map((b) => <th key={b.key} className="whitespace-nowrap px-3 py-2.5 text-right">{b.label}</th>)}
                  <th className="px-5 py-2.5 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.customer.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <Link href={`/admin/receivables/${r.customer.id}`} className="font-medium text-brand-800 hover:underline">{r.customer.name}</Link>
                      <span className="block text-xs text-slate-500">{r.customer.creditDays} days credit{r.customer.salesman ? ` · ${r.customer.salesman.name}` : ""}</span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(r.invoiced - r.credited)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(r.received)}</td>
                    {AGE_BUCKETS.map((b) => (
                      <td key={b.key} className={`px-3 py-3 text-right tabular-nums ${r.buckets[b.key] ? "" : "text-slate-300"}`}>{formatINR(r.buckets[b.key])}</td>
                    ))}
                    <td className="px-5 py-3 text-right">
                      <span className="font-bold tabular-nums">{formatINR(r.total)}</span>
                      {r.overdue > 0 && <span className="mt-0.5 block"><Badge tone="red">{formatINR(r.overdue)} overdue</Badge></span>}
                      {r.balance < 0 && <span className="mt-0.5 block"><Badge tone="blue">Advance {formatINR(-r.balance)}</Badge></span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-semibold">
                  <td className="px-5 py-3">Total</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatINR(sum("invoiced") - sum("credited"))}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatINR(sum("received"))}</td>
                  {AGE_BUCKETS.map((b) => <td key={b.key} className="px-3 py-3 text-right tabular-nums">{formatINR(bucketTotal(b.key))}</td>)}
                  <td className="px-5 py-3 text-right tabular-nums">{formatINR(sum("total"))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

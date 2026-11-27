import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { formatDate, istDayEnd, istDayStart, periodFromParams, toDateInput } from "@/lib/dates";
import { daysBetween } from "@/lib/receivables";
import { customerStatement, openInvoices } from "@/lib/receivablesDb";
import PeriodFilter from "@/components/PeriodFilter";
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Customer statement | Sales" };

export default async function StatementPage({ params, searchParams }) {
  const { id } = await params;
  const { from, to } = periodFromParams(await searchParams);
  const customer = await db.customer.findUnique({ where: { id: Number(id) || 0 } });
  if (!customer) notFound();

  const [statement, open] = await Promise.all([
    customerStatement(customer.id, { fromDate: istDayStart(from), toDateExclusive: istDayEnd(to) }),
    openInvoices(db, customer.id),
  ]);
  const today = toDateInput();

  return (
    <>
      <PageHeader title={customer.name} subtitle={`Customer statement · ${customer.creditDays} days credit · GSTIN ${customer.gstin ?? "unregistered"}`}>
        <ButtonLink href={`/admin/payments/new?customerId=${customer.id}`} icon="plus">Record payment</ButtonLink>
        <ButtonLink href="/admin/receivables" variant="secondary">All customers</ButtonLink>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <PeriodFilter from={from} to={to} />
          <Card title="Statement" subtitle="Invoices add to what the customer owes; payments and credit notes reduce it.">
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-2.5">Date</th><th className="px-3 py-2.5">Entry</th>
                    <th className="px-3 py-2.5 text-right">Debit</th><th className="px-3 py-2.5 text-right">Credit</th>
                    <th className="px-5 py-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/50 text-slate-500">
                    <td className="px-5 py-2.5" colSpan={4}>Balance before {formatDate(istDayStart(from))}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatINR(statement.opening)}</td>
                  </tr>
                  {statement.rows.map((r, i) => (
                    <tr key={i}>
                      <td className="whitespace-nowrap px-5 py-3">{formatDate(r.date)}</td>
                      <td className="px-3 py-3">
                        <span className="font-medium">{r.kind}</span>
                        <Link href={r.href} className="block font-mono text-xs text-brand-800 hover:underline">{r.ref}</Link>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.debit ? formatINR(r.debit) : ""}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.credit ? formatINR(r.credit) : ""}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 font-bold">
                    <td className="px-5 py-3" colSpan={4}>{statement.closing < 0 ? "Advance held for the customer" : "Balance owed"}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatINR(Math.abs(statement.closing))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>

        <Card title="Unpaid invoices" subtitle="Payments are set against the oldest first">
          {!open.length && <EmptyState text="Nothing unpaid." />}
          <ul className="space-y-2">
            {open.map((i) => {
              const age = daysBetween(toDateInput(i.date), today);
              const overdue = age > customer.creditDays;
              return (
                <li key={i.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <div className="flex justify-between">
                    <Link href={`/admin/invoices/${i.id}`} className="font-mono text-xs font-medium text-brand-800 hover:underline">{i.number}</Link>
                    <Badge tone={overdue ? "red" : "slate"}>{age} day{age === 1 ? "" : "s"}{overdue ? " · overdue" : ""}</Badge>
                  </div>
                  <div className="mt-2 flex justify-between text-slate-500"><span>Invoice</span><span className="tabular-nums">{formatINR(i.totalPaisa)}</span></div>
                  <div className="flex justify-between text-slate-500"><span>Paid</span><span className="tabular-nums">{formatINR(i.paid)}</span></div>
                  <div className="flex justify-between font-semibold"><span>Outstanding</span><span className="tabular-nums">{formatINR(i.outstanding)}</span></div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}

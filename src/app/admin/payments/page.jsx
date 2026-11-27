import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatINR } from "@/lib/money";
import { formatDate, istDayEnd, istDayStart, periodFromParams } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import CancelForm from "@/components/CancelForm";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { cancelPayment } from "./actions";

export const metadata = { title: "Payments | Sales" };

const MODE = { CASH: "Cash", UPI: "UPI", BANK: "Bank transfer", CHEQUE: "Cheque" };

export default async function PaymentsPage({ searchParams }) {
  const session = await getSession();
  const params = await searchParams;
  const { from, to } = periodFromParams(params);
  const editable = canEdit(session.role, "sales");
  const payments = await db.payment.findMany({
    where: { date: { gte: istDayStart(from), lt: istDayEnd(to) } },
    include: { customer: true, createdBy: { select: { name: true } }, allocations: { include: { invoice: { select: { id: true, number: true } } } } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  const posted = payments.filter((p) => p.status === "POSTED");
  const total = posted.reduce((s, p) => s + p.amountPaisa, 0);
  const byMode = Object.keys(MODE).map((m) => [m, posted.filter((p) => p.mode === m).reduce((s, p) => s + p.amountPaisa, 0)]).filter(([, v]) => v);
  const saved = payments.find((p) => String(p.id) === params.saved);

  return (
    <>
      <PageHeader title="Payments received" subtitle="Collections from customers, set against their invoices oldest first.">
        {editable && <ButtonLink href="/admin/payments/new" icon="plus">Record payment</ButtonLink>}
      </PageHeader>

      {saved && (
        <p className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 size={18} className="text-good" aria-hidden />
          {saved.number}: {formatINR(saved.amountPaisa)} from {saved.customer.name} recorded.
        </p>
      )}

      <PeriodFilter from={from} to={to} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Received in period" value={formatINR(total)} hint={`${posted.length} payment${posted.length === 1 ? "" : "s"}`} icon="wallet" tone="green" />
        {byMode.slice(0, 3).map(([m, v]) => <StatCard key={m} label={MODE[m]} value={formatINR(v)} icon="list" tone="slate" />)}
      </div>

      <Card>
        {!payments.length && <EmptyState text="No payments in this period." />}
        <ul className="divide-y divide-slate-100">
          {payments.map((p) => {
            const allocated = p.allocations.reduce((s, a) => s + a.amountPaisa, 0);
            const onAccount = p.amountPaisa - allocated;
            return (
              <li key={p.id} id={`pay-${p.id}`} className="py-4 target:bg-amber-50">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {p.customer.name} <span className="ml-1 font-mono text-xs font-normal text-slate-500">{p.number}</span>
                    </p>
                    <p className="text-sm text-slate-500">
                      {formatDate(p.date)} · {MODE[p.mode]}{p.reference ? ` · ${p.reference}` : ""} · by {p.createdBy.name}
                    </p>
                    {p.status === "POSTED" && (
                      <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                        {p.allocations.map((a) => (
                          <Link key={a.id} href={`/admin/invoices/${a.invoice.id}`}>
                            <Badge tone="green">{a.invoice.number}: {formatINR(a.amountPaisa)}</Badge>
                          </Link>
                        ))}
                        {onAccount > 0 && <Badge tone="blue">On account (advance): {formatINR(onAccount)}</Badge>}
                      </p>
                    )}
                    {p.status === "CANCELLED" && <p className="mt-1 text-xs text-red-700">Cancelled: {p.cancelReason}</p>}
                  </div>
                  <div className="text-right">
                    <p className={`text-lg font-bold tabular-nums ${p.status === "CANCELLED" ? "text-slate-400 line-through" : ""}`}>{formatINR(p.amountPaisa)}</p>
                    {p.status === "CANCELLED" ? <Badge tone="red">Cancelled</Badge> : editable && (
                      <details className="mt-1 text-left">
                        <summary className="cursor-pointer text-right text-xs text-slate-500 hover:text-red-700">Cancel…</summary>
                        <div className="mt-2 w-64"><CancelForm action={cancelPayment.bind(null, p.id)} label="Cancel payment" /></div>
                      </details>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

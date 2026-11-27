import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { formatDate, istDayStart, currentMonth } from "@/lib/dates";
import { ORDER_STATUS } from "@/lib/orderStatus";
import { Badge, Card } from "@/components/ui";

export const metadata = { title: "My orders | Salesman" };

// Orders that count as sales (not refused or withdrawn).
const LIVE = ["SUBMITTED", "APPROVED", "INVOICED", "DISPATCHED"];

export default async function SalesHome() {
  const session = await getSession();
  const isSalesman = session.role === "SALESMAN";
  // The owner sees every salesman's orders; a salesman only his own.
  const mine = isSalesman ? { salesmanId: session.userId } : {};
  const month = currentMonth();

  const [orders, byCustomer] = await Promise.all([
    db.salesOrder.findMany({
      where: mine,
      include: { customer: true, salesman: { select: { name: true } } },
      orderBy: { orderedAt: "desc" },
      take: 30,
    }),
    db.salesOrder.groupBy({
      by: ["customerId"],
      where: { ...mine, status: { in: LIVE }, orderedAt: { gte: istDayStart(month.from) } },
      _sum: { totalPaisa: true },
      _count: true,
    }),
  ]);
  const customers = await db.customer.findMany({ where: { id: { in: byCustomer.map((b) => b.customerId) } } });
  const nameById = Object.fromEntries(customers.map((c) => [c.id, c.name]));

  return (
    <div className="mx-auto max-w-md space-y-4">
      {isSalesman && (
        <Link
          href="/sales/new"
          className="flex items-center justify-center gap-2 rounded-2xl bg-brand-700 py-4 text-lg font-semibold text-white shadow-lift hover:bg-brand-800"
        >
          <Plus size={22} aria-hidden /> New order
        </Link>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">{isSalesman ? "My orders" : "All salesmen's orders"}</h2>
        {!orders.length && <p className="text-sm text-slate-500">No orders yet.</p>}
        <ul className="divide-y divide-slate-100">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/sales/orders/${o.id}`} className="flex items-center justify-between gap-2 py-3">
                <span>
                  <span className="block font-medium">{o.customer.name}</span>
                  <span className="text-xs text-slate-500">
                    {o.number} · {formatDate(o.orderedAt)}
                    {!isSalesman && ` · ${o.salesman.name}`}
                    {o.sentOffline && " · sent from offline"}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-sm font-medium">{formatINR(o.totalPaisa)}</span>
                  <Badge tone={ORDER_STATUS[o.status].tone} dot>{ORDER_STATUS[o.status].label}</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Customer-wise sales this month</h2>
        <p className="mb-2 text-xs text-slate-500">Order value including GST, excluding rejected orders.</p>
        {!byCustomer.length && <p className="text-sm text-slate-500">No sales yet this month.</p>}
        <ul className="divide-y divide-slate-100 text-sm">
          {byCustomer
            .sort((a, b) => b._sum.totalPaisa - a._sum.totalPaisa)
            .map((b) => (
              <li key={b.customerId} className="flex justify-between py-2">
                <span>{nameById[b.customerId]} <span className="text-xs text-slate-500">({b._count} order{b._count > 1 ? "s" : ""})</span></span>
                <span className="font-medium">{formatINR(b._sum.totalPaisa)}</span>
              </li>
            ))}
        </ul>
      </Card>
    </div>
  );
}

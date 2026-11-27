import Link from "next/link";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { ORDER_STATUS } from "@/lib/orderStatus";
import { Badge, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Orders | Sales" };

const TABS = ["SUBMITTED", "APPROVED", "INVOICED", "DISPATCHED", "REJECTED"];

export default async function OrdersPage({ searchParams }) {
  const params = await searchParams;
  const status = TABS.includes(params.status) ? params.status : null;

  const [orders, counts] = await Promise.all([
    db.salesOrder.findMany({
      where: status ? { status } : {},
      include: { customer: true, salesman: { select: { name: true } }, invoice: { select: { id: true, number: true } } },
      orderBy: [{ orderedAt: "desc" }, { id: "desc" }],
      take: 200,
    }),
    db.salesOrder.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = Object.fromEntries(counts.map((c) => [c.status, c._count]));
  const all = counts.reduce((s, c) => s + c._count, 0);

  const tab = (value, label, n) => {
    const active = (value ?? null) === status;
    return (
      <Link
        key={label}
        href={value ? `/admin/orders?status=${value}` : "/admin/orders"}
        aria-current={active ? "page" : undefined}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
          active ? "bg-brand-700 text-white" : "bg-white text-slate-600 shadow-card hover:bg-slate-50"
        }`}
      >
        {label}
        <span className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-slate-100"}`}>{n ?? 0}</span>
      </Link>
    );
  };

  return (
    <>
      <PageHeader title="Orders" subtitle="Every order from the field, from submitted to dispatched." />
      <div className="mb-5 flex flex-wrap gap-2">
        {tab(null, "All", all)}
        {TABS.map((s) => tab(s, ORDER_STATUS[s].label, count[s]))}
      </div>
      <Card>
        <Table
          columns={[
            {
              key: "number",
              label: "Order",
              render: (o) => (
                <Link href={`/admin/orders/${o.id}`} className="font-mono text-xs font-medium text-brand-800 hover:underline">{o.number}</Link>
              ),
            },
            { key: "date", label: "Date", render: (o) => <span className="whitespace-nowrap">{formatDate(o.orderedAt)}</span> },
            {
              key: "customer",
              label: "Customer",
              render: (o) => (
                <>
                  <span className="font-medium">{o.customer.name}</span>
                  <span className="block text-xs text-slate-500">
                    {o.salesman.name}
                    {o.backOrderOfId ? " · back-order" : ""}
                    {o.sentOffline ? " · sent offline" : ""}
                  </span>
                </>
              ),
            },
            { key: "invoice", label: "Invoice", render: (o) => o.invoice ? <Link href={`/admin/invoices/${o.invoice.id}`} className="font-mono text-xs hover:underline">{o.invoice.number}</Link> : "—" },
            { key: "total", label: "Total", align: "right", render: (o) => <span className="font-semibold">{formatINR(o.totalPaisa)}</span> },
            { key: "status", label: "Status", render: (o) => <Badge tone={ORDER_STATUS[o.status].tone} dot>{ORDER_STATUS[o.status].label}</Badge> },
          ]}
          rows={orders}
          empty="No orders here."
        />
      </Card>
    </>
  );
}

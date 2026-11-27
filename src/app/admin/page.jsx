import { formatINR } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { formatDate } from "@/lib/dates";
import { orderTotals, pendingOrders, productionThisMonth, stockHealth, stockTotals } from "@/lib/overview";
import { Badge, Card, LinkTile, PageHeader, StatCard, Table } from "@/components/ui";
import StockHealth from "@/components/charts/StockHealth";

export const metadata = { title: "Sales desk | Factory admin" };

export default async function AdminHome() {
  const [orders, pending, stock, health, production] = await Promise.all([
    orderTotals(),
    pendingOrders(),
    stockTotals(),
    stockHealth(),
    productionThisMonth(),
  ]);
  const waiting = orders.status.SUBMITTED?.count ?? 0;
  const low = health.filter((h) => h.status === "LOW").length;

  return (
    <>
      <PageHeader title="Sales desk" subtitle="Orders from the field, stock on hand and what needs attention today." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Waiting for approval" value={waiting} hint={waiting ? "Oldest first below" : "Nothing pending"} icon="orders" tone={waiting ? "amber" : "slate"} />
        <StatCard label="Orders today" value={orders.todayCount} hint={formatINR(orders.todayPaisa)} icon="list" tone="blue" />
        {stock.finished.map((f) => (
          <StatCard key={f.item.id} label={`${f.item.name} in stock`} value={formatQty(f.item, f.qty)} hint={formatINR(f.valuePaisa)} icon="boxes" tone="green" href={`/stock/ledger/${f.item.id}`} />
        ))}
        <StatCard
          label="Materials to reorder"
          value={low}
          hint={low ? "Below reorder level" : "All above reorder level"}
          icon="alert"
          tone={low ? "red" : "slate"}
          href="/stock"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Incoming orders" subtitle="Sent by salesmen, waiting for you to verify" action={<Badge tone={waiting ? "amber" : "green"} dot>{waiting} waiting</Badge>}>
            <Table
              columns={[
                { key: "number", label: "Order", render: (o) => <span className="font-mono text-xs text-slate-600">{o.number}</span> },
                { key: "date", label: "Date", render: (o) => <span className="whitespace-nowrap">{formatDate(o.orderedAt)}</span> },
                {
                  key: "customer",
                  label: "Customer",
                  render: (o) => (
                    <>
                      <span className="font-medium">{o.customer.name}</span>
                      <span className="block text-xs text-slate-500">{o.salesman.name}{o.sentOffline ? " · sent offline" : ""}</span>
                    </>
                  ),
                },
                { key: "tax", label: "GST", render: (o) => <Badge tone={o.interState ? "blue" : "green"}>{o.interState ? "IGST" : "CGST+SGST"}</Badge> },
                { key: "total", label: "Total", align: "right", render: (o) => <span className="font-semibold">{formatINR(o.totalPaisa)}</span> },
              ]}
              rows={pending}
              empty="No orders waiting. New orders from salesmen appear here."
            />
            <p className="mt-4 text-xs text-slate-500">Approving orders and raising GST invoices comes in the next module.</p>
          </Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <LinkTile href="/production" icon="factory" title="Production runs"
              text={`${production.inProgress.length} in progress · ${production.alerts.length} with variance alerts`} />
            <LinkTile href="/purchases/new" icon="truck" title="Record a purchase" text="Material received from a supplier" />
            <LinkTile href="/stock" icon="boxes" title="Stock summary" text={`Total stock value ${formatINR(stock.valuePaisa)}`} />
            <LinkTile href="/accounts" icon="reports" title="Reports" text="Registers and exports for the accountant" />
          </div>
        </div>
        <Card title="Material stock" subtitle="Against each item's reorder level">
          <StockHealth rows={health} />
        </Card>
      </div>
    </>
  );
}

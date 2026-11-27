import Link from "next/link";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { formatDate, istDayEnd, istDayStart, periodFromParams } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import { Badge, Card, PageHeader, StatCard, Table } from "@/components/ui";

export const metadata = { title: "Invoices | Sales" };

export default async function InvoicesPage({ searchParams }) {
  const { from, to } = periodFromParams(await searchParams);
  const invoices = await db.invoice.findMany({
    where: { date: { gte: istDayStart(from), lt: istDayEnd(to) } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  const posted = invoices.filter((i) => i.status === "POSTED");
  const sum = (k) => posted.reduce((s, i) => s + i[k], 0);
  const waiting = posted.filter((i) => !i.dispatchedAt).length;

  return (
    <>
      <PageHeader title="Invoices" subtitle="GST tax invoices raised from approved orders." />
      <PeriodFilter from={from} to={to} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Invoices" value={posted.length} hint="In this period" icon="invoice" tone="blue" />
        <StatCard label="Taxable value" value={formatINR(sum("taxablePaisa"))} icon="reports" tone="green" />
        <StatCard label="GST charged" value={formatINR(sum("cgstPaisa") + sum("sgstPaisa") + sum("igstPaisa"))} hint={`CGST ${formatINR(sum("cgstPaisa"))} · SGST ${formatINR(sum("sgstPaisa"))} · IGST ${formatINR(sum("igstPaisa"))}`} icon="list" tone="slate" />
        <StatCard label="Waiting for dispatch" value={waiting} icon="truck" tone={waiting ? "amber" : "slate"} />
      </div>
      <Card>
        <Table
          columns={[
            { key: "number", label: "Invoice", render: (i) => <Link href={`/admin/invoices/${i.id}`} className="font-mono text-xs font-medium text-brand-800 hover:underline">{i.number}</Link> },
            { key: "date", label: "Date", render: (i) => <span className="whitespace-nowrap">{formatDate(i.date)}</span> },
            { key: "customer", label: "Customer", render: (i) => <><span className="font-medium">{i.customerName}</span><span className="block font-mono text-[11px] text-slate-500">{i.customerGstin ?? "Unregistered"}</span></> },
            { key: "taxable", label: "Taxable", align: "right", render: (i) => formatINR(i.taxablePaisa) },
            { key: "gst", label: "GST", align: "right", render: (i) => formatINR(i.cgstPaisa + i.sgstPaisa + i.igstPaisa) },
            { key: "total", label: "Total", align: "right", render: (i) => <span className="font-semibold">{formatINR(i.totalPaisa)}</span> },
            {
              key: "status",
              label: "Status",
              render: (i) =>
                i.status === "CANCELLED" ? <Badge tone="red" dot>Cancelled</Badge>
                  : i.dispatchedAt ? <Badge tone="slate" dot>Dispatched</Badge>
                  : <Badge tone="amber" dot>To dispatch</Badge>,
            },
          ]}
          rows={invoices}
          empty="No invoices in this period."
        />
      </Card>
    </>
  );
}

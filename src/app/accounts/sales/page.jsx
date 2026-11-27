import Link from "next/link";
import { formatINR } from "@/lib/money";
import { stateName } from "@/lib/gst";
import { formatDate, istDayStart, periodFromParams } from "@/lib/dates";
import { salesRegisterFor } from "@/lib/reportsDb";
import PeriodFilter from "@/components/PeriodFilter";
import PrintButton from "@/components/PrintButton";
import { Badge, ButtonLink, Card, PageHeader, StatCard, Table } from "@/components/ui";

export const metadata = { title: "Sales register | Reports" };

const VIEWS = [
  { key: "invoices", label: "Invoice lines" },
  { key: "customers", label: "By customer" },
  { key: "products", label: "By product" },
];

const money = (k) => ({ key: k, label: { taxable: "Taxable", cgst: "CGST", sgst: "SGST", igst: "IGST", total: "Total" }[k], align: "right", render: (r) => formatINR(r[k]) });

export default async function SalesRegisterPage({ searchParams }) {
  const params = await searchParams;
  const { from, to } = periodFromParams(params);
  const view = VIEWS.some((v) => v.key === params.view) ? params.view : "invoices";
  const reg = await salesRegisterFor({ from, to });
  const t = reg.totals;
  const q = `from=${from}&to=${to}`;

  const columns = {
    invoices: [
      { key: "date", label: "Date", render: (r) => <span className="whitespace-nowrap">{formatDate(istDayStart(r.dateText))}</span> },
      {
        key: "number",
        label: "Document",
        render: (r) => (
          <>
            <span className="font-mono text-xs">{r.number}</span>
            {r.kind === "Credit note" && <span className="block text-xs text-red-700">Credit note against {r.against}</span>}
            {r.kind === "Invoice" && r.status === "CANCELLED" && <span className="block"><Badge tone="red">cancelled later</Badge></span>}
          </>
        ),
      },
      { key: "customer", label: "Customer", render: (r) => <>{r.customerName}<span className="block font-mono text-[11px] text-slate-500">{r.customerGstin ?? "Unregistered"}</span></> },
      { key: "item", label: "Product", render: (r) => <>{r.description}<span className="block text-[11px] text-slate-500">HSN {r.hsnCode}</span></> },
      { key: "qty", label: "Qty", align: "right", render: (r) => r.qty },
      money("taxable"), money("cgst"), money("sgst"), money("igst"), money("total"),
    ],
    customers: [
      { key: "label", label: "Customer", render: (r) => <Link href={`/admin/receivables/${r.key}`} className="font-medium text-brand-800 hover:underline">{r.label}</Link> },
      { key: "invoices", label: "Invoices", align: "right", render: (r) => r.invoices },
      { key: "qty", label: "Packets", align: "right", render: (r) => r.qty },
      money("taxable"), money("cgst"), money("sgst"), money("igst"), money("total"),
    ],
    products: [
      { key: "label", label: "Product", render: (r) => <span className="font-medium">{r.label}</span> },
      { key: "qty", label: "Packets sold", align: "right", render: (r) => r.qty },
      { key: "avg", label: "Average rate", align: "right", render: (r) => (r.qty ? formatINR(Math.round(r.taxable / r.qty)) : "—") },
      money("taxable"), money("cgst"), money("sgst"), money("igst"), money("total"),
    ],
  }[view];
  const rows = { invoices: reg.rows.map((r, i) => ({ ...r, id: i })), customers: reg.byCustomer.map((r) => ({ ...r, id: r.key })), products: reg.byProduct.map((r) => ({ ...r, id: r.key })) }[view];

  return (
    <>
      <PageHeader title="Sales register" subtitle={`Invoices and credit notes from ${formatDate(istDayStart(from))} to ${formatDate(istDayStart(to))}`}>
        <PrintButton />
        <ButtonLink href={`/accounts/sales/export?${q}&view=${view}`} variant="secondary" icon="reports">Download CSV</ButtonLink>
      </PageHeader>
      <PeriodFilter from={from} to={to}><input type="hidden" name="view" value={view} /></PeriodFilter>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Taxable sales" value={formatINR(t.taxable)} hint={`${t.qty} packets, net of credit notes`} icon="reports" tone="green" />
        <StatCard label="CGST + SGST" value={formatINR(t.cgst + t.sgst)} hint="Sales inside Tamil Nadu" icon="list" tone="slate" />
        <StatCard label="IGST" value={formatINR(t.igst)} hint="Sales to other states" icon="truck" tone="blue" />
        <StatCard label="Total with GST" value={formatINR(t.total)} icon="invoice" tone="slate" />
      </div>

      <nav className="mb-4 flex flex-wrap gap-2 print:hidden" aria-label="View">
        {VIEWS.map((v) => (
          <Link key={v.key} href={`/accounts/sales?${q}&view=${v.key}`} aria-current={v.key === view ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${v.key === view ? "bg-brand-700 text-white" : "bg-white text-slate-600 shadow-card hover:bg-slate-50"}`}>
            {v.label}
          </Link>
        ))}
      </nav>

      <Card title={VIEWS.find((v) => v.key === view).label}>
        <Table columns={columns} rows={rows} empty="No sales in this period." />
        {rows.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-sm">
            <span>Taxable <strong>{formatINR(t.taxable)}</strong></span>
            <span>CGST <strong>{formatINR(t.cgst)}</strong></span>
            <span>SGST <strong>{formatINR(t.sgst)}</strong></span>
            <span>IGST <strong>{formatINR(t.igst)}</strong></span>
            <span>Total <strong>{formatINR(t.total)}</strong></span>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        Place of supply decides the tax: {stateName("33")} customers pay CGST + SGST, other states pay IGST. Credit notes are shown as negative lines.
      </p>
    </>
  );
}

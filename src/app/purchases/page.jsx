import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatINR } from "@/lib/money";
import { formatDate, periodFromParams } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";
import { purchaseRegister } from "./data";

export const metadata = { title: "Purchase register | Purchases" };

export default async function PurchasesPage({ searchParams }) {
  const session = await getSession();
  const params = await searchParams;
  const { from, to } = periodFromParams(params);
  const supplierId = Number(params.supplierId) || null;

  const [purchases, suppliers] = await Promise.all([
    purchaseRegister({ from, to, supplierId }),
    db.supplier.findMany({ orderBy: { name: "asc" } }),
  ]);
  const posted = purchases.filter((p) => p.status === "POSTED");
  const sum = (key) => posted.reduce((s, p) => s + p[key], 0);
  const query = new URLSearchParams({ from, to, ...(supplierId ? { supplierId: String(supplierId) } : {}) });

  const columns = [
    { key: "date", label: "Date", render: (p) => formatDate(p.date) },
    {
      key: "number",
      label: "Number",
      render: (p) => (
        <>
          <Link className="font-mono text-xs text-emerald-800 underline" href={`/purchases/${p.id}`}>{p.number}</Link>
          {p.status === "CANCELLED" && <> <Badge tone="red">cancelled</Badge></>}
        </>
      ),
    },
    { key: "supplier", label: "Supplier", render: (p) => p.supplier.name },
    { key: "bill", label: "Supplier bill", render: (p) => `${p.supplierInvoiceNo} (${formatDate(p.supplierInvoiceDate)})` },
    { key: "items", label: "Items", render: (p) => p.lines.map((l) => l.item.name).join(", ") },
    { key: "taxable", label: "Taxable", align: "right", render: (p) => formatINR(p.taxablePaisa) },
    { key: "gst", label: "GST", align: "right", render: (p) => formatINR(p.cgstPaisa + p.sgstPaisa + p.igstPaisa) },
    { key: "total", label: "Total", align: "right", render: (p) => formatINR(p.totalPaisa) },
  ];

  return (
    <>
      <PageHeader title="Purchase register">
        <ButtonLink href={`/purchases/export?${query}`} variant="secondary">Download CSV</ButtonLink>
        {canEdit(session.role, "purchases") && <ButtonLink href="/purchases/new">New purchase</ButtonLink>}
      </PageHeader>
      <PeriodFilter from={from} to={to}>
        <label>
          <span className="block text-slate-600">Supplier</span>
          <select name="supplierId" defaultValue={supplierId ?? ""} className="rounded-md border border-slate-300 px-2 py-1.5">
            <option value="">All suppliers</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      </PeriodFilter>
      <Card>
        <Table columns={columns} rows={purchases} empty="No purchases in this period." />
        {posted.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-sm">
            <span>Taxable <strong>{formatINR(sum("taxablePaisa"))}</strong></span>
            <span>CGST <strong>{formatINR(sum("cgstPaisa"))}</strong></span>
            <span>SGST <strong>{formatINR(sum("sgstPaisa"))}</strong></span>
            <span>IGST <strong>{formatINR(sum("igstPaisa"))}</strong></span>
            <span>Total <strong>{formatINR(sum("totalPaisa"))}</strong></span>
          </div>
        )}
      </Card>
      <p className="mt-2 text-xs text-slate-500">Totals exclude cancelled purchases.</p>
    </>
  );
}

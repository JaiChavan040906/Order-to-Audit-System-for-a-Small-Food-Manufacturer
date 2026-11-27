import { bpToPercent, formatINR } from "@/lib/money";
import { stateName } from "@/lib/gst";
import { formatDate, istDayStart, periodFromParams } from "@/lib/dates";
import { gstSummaryFor } from "@/lib/reportsDb";
import PeriodFilter from "@/components/PeriodFilter";
import PrintButton from "@/components/PrintButton";
import { ButtonLink, Card, PageHeader, StatCard, Table } from "@/components/ui";

export const metadata = { title: "GST summary | Reports" };

const pos = (code) => `${code}-${stateName(code)}`;
const amt = (k, label) => ({ key: k, label, align: "right", render: (r) => formatINR(r[k]) });
const TAX = [amt("taxable", "Taxable"), amt("igst", "IGST"), amt("cgst", "CGST"), amt("sgst", "SGST")];

function Section({ title, subtitle, table, q, children }) {
  return (
    <Card
      className="mb-6"
      title={title}
      subtitle={subtitle}
      action={table && <ButtonLink href={`/accounts/gst/export?${q}&table=${table}`} variant="ghost" icon="reports">CSV</ButtonLink>}
    >
      {children}
    </Card>
  );
}

export default async function GstPage({ searchParams }) {
  const { from, to } = periodFromParams(await searchParams);
  const s = await gstSummaryFor({ from, to });
  const { outward, itc, net } = s.gstr3b;
  const q = `from=${from}&to=${to}`;
  const outTax = outward.cgst + outward.sgst + outward.igst;
  const itcTax = itc.cgst + itc.sgst + itc.igst;

  return (
    <>
      <PageHeader title="GST summary" subtitle={`Outward supplies and input tax credit, ${formatDate(istDayStart(from))} to ${formatDate(istDayStart(to))}. Arranged like GSTR-3B and GSTR-1 for the accountant to file.`}>
        <PrintButton />
        <ButtonLink href={`/accounts/gst/export?${q}&table=all`} variant="secondary" icon="reports">Download all (CSV)</ButtonLink>
      </PageHeader>
      <PeriodFilter from={from} to={to} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Taxable outward supplies" value={formatINR(outward.taxable)} hint="Net of credit notes" icon="reports" tone="green" />
        <StatCard label="Output GST" value={formatINR(outTax)} hint={`IGST ${formatINR(outward.igst)} · CGST ${formatINR(outward.cgst)} · SGST ${formatINR(outward.sgst)}`} icon="invoice" tone="blue" />
        <StatCard label="Input tax credit" value={formatINR(itcTax)} hint="GST paid on purchases" icon="truck" tone="slate" />
        <StatCard label="Net GST (before set-off)" value={formatINR(outTax - itcTax)} icon="calculator" tone="amber" />
      </div>

      <Section title="GSTR-3B summary" subtitle="3.1(a) outward taxable supplies; 4(A)(5) all other ITC" table="3b" q={q}>
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-2.5">Table</th><th className="px-3 py-2.5 text-right">Taxable value</th>
                <th className="px-3 py-2.5 text-right">IGST</th><th className="px-3 py-2.5 text-right">CGST</th><th className="px-5 py-2.5 text-right">SGST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              <tr><td className="px-5 py-3">3.1(a) Outward taxable supplies</td><td className="px-3 py-3 text-right">{formatINR(outward.taxable)}</td><td className="px-3 py-3 text-right">{formatINR(outward.igst)}</td><td className="px-3 py-3 text-right">{formatINR(outward.cgst)}</td><td className="px-5 py-3 text-right">{formatINR(outward.sgst)}</td></tr>
              <tr><td className="px-5 py-3">4(A)(5) Input tax credit (purchases)</td><td className="px-3 py-3 text-right">{formatINR(itc.taxable)}</td><td className="px-3 py-3 text-right">{formatINR(itc.igst)}</td><td className="px-3 py-3 text-right">{formatINR(itc.cgst)}</td><td className="px-5 py-3 text-right">{formatINR(itc.sgst)}</td></tr>
              <tr className="font-semibold"><td className="px-5 py-3">Net, by tax head</td><td className="px-3 py-3 text-right">—</td><td className="px-3 py-3 text-right">{formatINR(net.igst)}</td><td className="px-3 py-3 text-right">{formatINR(net.cgst)}</td><td className="px-5 py-3 text-right">{formatINR(net.sgst)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">The portal&apos;s order of using IGST credit against CGST/SGST is applied by the accountant when filing; a negative figure is credit carried forward.</p>
      </Section>

      <Section title="GSTR-1 · B2B invoices" subtitle="Sales to registered customers, invoice-wise" table="b2b" q={q}>
        <Table
          columns={[
            { key: "gstin", label: "GSTIN", render: (r) => <span className="font-mono text-xs">{r.customerGstin}</span> },
            { key: "name", label: "Customer", render: (r) => r.customerName },
            { key: "number", label: "Invoice", render: (r) => <span className="font-mono text-xs">{r.number}</span> },
            { key: "date", label: "Date", render: (r) => <span className="whitespace-nowrap">{formatDate(istDayStart(r.dateText))}</span> },
            { key: "value", label: "Invoice value", align: "right", render: (r) => formatINR(r.invoiceValue) },
            { key: "pos", label: "Place of supply", render: (r) => pos(r.placeOfSupply) },
            { key: "rate", label: "Rate", align: "right", render: (r) => `${bpToPercent(r.rateBp)}%` },
            ...TAX,
          ]}
          rows={s.b2b.map((r, i) => ({ ...r, id: i }))}
          empty="No B2B invoices in this period."
        />
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="GSTR-1 · B2C large" subtitle="Unregistered, other state, invoice over ₹1 lakh" table="b2cl" q={q}>
          <Table
            columns={[
              { key: "number", label: "Invoice", render: (r) => <span className="font-mono text-xs">{r.number}</span> },
              { key: "pos", label: "Place of supply", render: (r) => pos(r.placeOfSupply) },
              { key: "rate", label: "Rate", align: "right", render: (r) => `${bpToPercent(r.rateBp)}%` },
              amt("taxable", "Taxable"), amt("igst", "IGST"),
            ]}
            rows={s.b2cl.map((r, i) => ({ ...r, id: i }))}
            empty="None in this period."
          />
        </Section>
        <Section title="GSTR-1 · B2C small" subtitle="Other unregistered sales, by state and rate" table="b2cs" q={q}>
          <Table
            columns={[
              { key: "pos", label: "Place of supply", render: (r) => pos(r.placeOfSupply) },
              { key: "type", label: "Type", render: (r) => (r.interState ? "Inter-state" : "Intra-state") },
              { key: "rate", label: "Rate", align: "right", render: (r) => `${bpToPercent(r.rateBp)}%` },
              ...TAX,
            ]}
            rows={s.b2cs.map((r, i) => ({ ...r, id: i }))}
            empty="None in this period."
          />
        </Section>
      </div>

      <Section title="GSTR-1 · Credit notes" subtitle="Registered (CDNR) and unregistered (CDNUR)" table="cdn" q={q}>
        <Table
          columns={[
            { key: "number", label: "Credit note", render: (r) => <span className="font-mono text-xs">{r.number}</span> },
            { key: "date", label: "Date", render: (r) => formatDate(istDayStart(r.dateText)) },
            { key: "inv", label: "Against invoice", render: (r) => <span className="font-mono text-xs">{r.invoiceNumber}</span> },
            { key: "who", label: "Customer", render: (r) => <>{r.customerName}<span className="block font-mono text-[11px] text-slate-500">{r.customerGstin ?? "Unregistered"}</span></> },
            { key: "type", label: "Table", render: (r) => (r.registered ? "CDNR" : "CDNUR") },
            ...TAX,
          ]}
          rows={s.creditNotes.map((r, i) => ({ ...r, id: i }))}
          empty="No credit notes in this period."
        />
      </Section>

      <Section title="GSTR-1 · HSN summary" subtitle="Net of credit notes" table="hsn" q={q}>
        <Table
          columns={[
            { key: "hsn", label: "HSN", render: (r) => <span className="font-mono text-xs">{r.hsnCode}</span> },
            { key: "desc", label: "Description", render: (r) => r.description },
            { key: "uqc", label: "UQC", render: () => "PAC" },
            { key: "qty", label: "Quantity", align: "right", render: (r) => r.qty },
            { key: "rate", label: "Rate", align: "right", render: (r) => `${bpToPercent(r.rateBp)}%` },
            ...TAX,
          ]}
          rows={s.hsn.map((r, i) => ({ ...r, id: i }))}
          empty="No sales in this period."
        />
      </Section>
    </>
  );
}

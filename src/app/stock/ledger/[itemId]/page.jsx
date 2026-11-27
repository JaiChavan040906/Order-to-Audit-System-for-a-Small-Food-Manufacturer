import Link from "next/link";
import { notFound } from "next/navigation";
import { itemLedger, sourceHref } from "@/lib/stock";
import { MOVEMENT_LABEL } from "@/lib/valuation";
import { formatQty } from "@/lib/units";
import { formatINR } from "@/lib/money";
import { formatDate, istDayEnd, istDayStart, periodFromParams } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import { ButtonLink, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Stock ledger | Stock" };

export default async function ItemLedgerPage({ params, searchParams }) {
  const { itemId } = await params;
  const { from, to } = periodFromParams(await searchParams);
  const ledger = await itemLedger(Number(itemId) || 0, {
    fromDate: istDayStart(from),
    toDateExclusive: istDayEnd(to),
  });
  if (!ledger) notFound();
  const { item, openingQty, openingValue, rows } = ledger;
  const closing = rows.at(-1) ?? { balanceQty: openingQty, balanceValue: openingValue };
  const query = `from=${from}&to=${to}`;

  const columns = [
    { key: "date", label: "Date", render: (m) => formatDate(m.date) },
    { key: "type", label: "Movement", render: (m) => MOVEMENT_LABEL[m.sourceType] },
    {
      key: "ref",
      label: "Source document",
      render: (m) => {
        const href = sourceHref(m);
        return href ? <Link className="text-emerald-800 underline" href={href}>{m.sourceRef}</Link> : m.sourceRef;
      },
    },
    { key: "in", label: "In", align: "right", render: (m) => (m.qty > 0 ? formatQty(item, m.qty) : "") },
    { key: "out", label: "Out", align: "right", render: (m) => (m.qty < 0 ? formatQty(item, -m.qty) : "") },
    { key: "balance", label: "Balance", align: "right", render: (m) => formatQty(item, m.balanceQty) },
    { key: "value", label: "Value moved", align: "right", render: (m) => formatINR(m.valuePaisa) },
    { key: "balanceValue", label: "Balance value", align: "right", render: (m) => formatINR(m.balanceValue) },
    { key: "by", label: "By", render: (m) => m.createdBy?.name ?? "—" },
    { key: "note", label: "Note", render: (m) => <span className="text-xs text-slate-500">{m.note}</span> },
  ];

  return (
    <>
      <PageHeader title={`Stock ledger: ${item.name}`}>
        <ButtonLink href={`/stock/export/ledger/${item.id}?${query}`} variant="secondary">Download CSV</ButtonLink>
        <ButtonLink href={`/stock?${query}`} variant="secondary">Back to summary</ButtonLink>
      </PageHeader>
      <PeriodFilter from={from} to={to} />
      <Card>
        <div className="mb-3 grid gap-2 text-sm sm:grid-cols-2">
          <p>
            Balance before {formatDate(istDayStart(from))}: <strong>{formatQty(item, openingQty)}</strong> ({formatINR(openingValue)})
          </p>
          <p className="sm:text-right">
            Balance at end of {formatDate(istDayStart(to))}: <strong>{formatQty(item, closing.balanceQty)}</strong> ({formatINR(closing.balanceValue)})
          </p>
        </div>
        <Table columns={columns} rows={rows} empty="No movements in this period." />
      </Card>
    </>
  );
}

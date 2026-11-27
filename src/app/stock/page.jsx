import Link from "next/link";
import { stockSummary } from "@/lib/stock";
import { averageRate } from "@/lib/valuation";
import { factorFor, formatQty } from "@/lib/units";
import { formatINR } from "@/lib/money";
import { istDayEnd, istDayStart, periodFromParams } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Stock summary | Stock" };

const GROUPS = [
  { type: "RAW", label: "Raw materials" },
  { type: "PACKAGING", label: "Packaging materials" },
  { type: "FINISHED", label: "Finished goods" },
];

export default async function StockSummaryPage({ searchParams }) {
  const { from, to } = periodFromParams(await searchParams);
  const rows = await stockSummary({ fromDate: istDayStart(from), toDateExclusive: istDayEnd(to) });
  const query = `from=${from}&to=${to}`;

  const columns = [
    {
      key: "name",
      label: "Item",
      render: (r) => (
        <>
          <Link className="text-emerald-800 underline" href={`/stock/ledger/${r.item.id}?${query}`}>
            {r.item.name}
          </Link>
          {r.item.reorderLevel != null && r.closing < r.item.reorderLevel && (
            <> <Badge tone="red">below reorder level</Badge></>
          )}
        </>
      ),
    },
    { key: "opening", label: "Opening", align: "right", render: (r) => formatQty(r.item, r.opening) },
    { key: "receipts", label: "+ Receipts", align: "right", render: (r) => formatQty(r.item, r.receipts) },
    { key: "issues", label: "− Issues", align: "right", render: (r) => formatQty(r.item, r.issues) },
    { key: "adjustments", label: "± Adjust", align: "right", render: (r) => formatQty(r.item, r.adjustments) },
    {
      key: "closing",
      label: "= Closing",
      align: "right",
      render: (r) => <strong>{formatQty(r.item, r.closing)}</strong>,
    },
    {
      key: "rate",
      label: "Avg rate",
      align: "right",
      render: (r) => {
        const rate = averageRate(r.closing, r.closingValue, factorFor(r.item, r.item.displayUnitCode));
        return rate == null ? "—" : `${formatINR(rate)}/${r.item.displayUnitCode}`;
      },
    },
    { key: "value", label: "Value", align: "right", render: (r) => formatINR(r.closingValue) },
  ];

  const total = rows.reduce((sum, r) => sum + r.closingValue, 0);

  return (
    <>
      <PageHeader title="Stock summary">
        <ButtonLink href={`/stock/export/summary?${query}`} variant="secondary">Download CSV</ButtonLink>
      </PageHeader>
      <PeriodFilter from={from} to={to} />
      <p className="mb-3 text-sm text-slate-600">
        Every balance is the sum of the stock ledger: opening + receipts − issues ± adjustments = closing.
        Click an item to see each movement and its source document.
      </p>
      <div className="space-y-4">
        {GROUPS.map((g) => {
          const groupRows = rows.filter((r) => r.item.type === g.type);
          const groupValue = groupRows.reduce((sum, r) => sum + r.closingValue, 0);
          return (
            <Card key={g.type}>
              <div className="mb-2 flex justify-between">
                <h2 className="font-semibold">{g.label}</h2>
                <span className="text-sm text-slate-600">Value {formatINR(groupValue)}</span>
              </div>
              <Table columns={columns} rows={groupRows.map((r) => ({ ...r, id: r.item.id }))} />
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-right text-sm font-semibold">Total stock value {formatINR(total)}</p>
      <p className="mt-1 text-right text-xs text-slate-500">Valued at weighted average cost.</p>
    </>
  );
}

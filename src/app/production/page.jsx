import Link from "next/link";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatINR, formatVariance } from "@/lib/money";
import { formatScaled } from "@/lib/decimal";
import { formatQty } from "@/lib/units";
import { formatDate, periodFromParams } from "@/lib/dates";
import PeriodFilter from "@/components/PeriodFilter";
import { Badge, ButtonLink, Card, PageHeader, StatCard, Table } from "@/components/ui";
import { loadRuns } from "./data";

export const metadata = { title: "Production runs | Production" };

const STATUS = {
  IN_PROGRESS: { label: "in progress", tone: "amber" },
  COMPLETED: { label: "completed", tone: "green" },
  CANCELLED: { label: "cancelled", tone: "slate" },
};

export default async function ProductionPage({ searchParams }) {
  const session = await getSession();
  const { from, to } = periodFromParams(await searchParams);
  const runs = await loadRuns({ from, to });
  const wip = runs.filter((r) => r.status === "IN_PROGRESS");
  const wipValue = wip.reduce((s, r) => s + r.materialCostPaisa, 0);
  const completed = runs.filter((r) => r.status === "COMPLETED");
  const flagged = completed.filter((r) => r.analysis.flagCount > 0);
  const packed = completed.reduce((s, r) => s + r.actualOutput, 0);
  const expected = completed.reduce((s, r) => s + r.expectedOutput, 0);

  const columns = [
    {
      key: "number",
      label: "Run",
      render: (r) => (
        <Link className="font-mono text-xs text-emerald-800 underline" href={`/production/runs/${r.id}`}>{r.number}</Link>
      ),
    },
    { key: "date", label: "Started", render: (r) => formatDate(r.date) },
    { key: "product", label: "Product", render: (r) => r.outputItem.name },
    { key: "batches", label: "Batches", align: "right", render: (r) => formatScaled(r.batchesMilli, 1000) },
    { key: "expected", label: "Expected", align: "right", render: (r) => formatQty(r.outputItem, r.expectedOutput) },
    { key: "actual", label: "Good output", align: "right", render: (r) => (r.actualOutput != null ? formatQty(r.outputItem, r.actualOutput) : "—") },
    {
      key: "yield",
      label: "Yield variance",
      align: "right",
      render: (r) => (
        <span className={r.analysis.yieldFlagged ? "font-semibold text-red-700" : ""}>
          {formatVariance(r.analysis.yieldVarBp)}
        </span>
      ),
    },
    {
      key: "flags",
      label: "Alerts",
      render: (r) =>
        r.status === "CANCELLED" ? null : r.analysis.flagCount ? (
          <Badge tone="red">{r.analysis.flagCount} beyond tolerance</Badge>
        ) : r.status === "COMPLETED" ? (
          <Badge tone="green">within tolerance</Badge>
        ) : null,
    },
    { key: "cost", label: "Material cost", align: "right", render: (r) => formatINR(r.materialCostPaisa) },
    { key: "status", label: "Status", render: (r) => <Badge tone={STATUS[r.status].tone} dot>{STATUS[r.status].label}</Badge> },
  ];

  return (
    <>
      <PageHeader title="Production runs" subtitle="Recipe-based runs: materials issued, packets made, and planned vs actual.">
        <ButtonLink href={`/production/export?from=${from}&to=${to}`} variant="secondary">Production report CSV</ButtonLink>
        {canEdit(session.role, "production") && <ButtonLink href="/production/runs/new">Start a run</ButtonLink>}
      </PageHeader>
      <PeriodFilter from={from} to={to} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="In progress" value={wip.length} hint={`Work in progress ${formatINR(wipValue)}`} icon="factory" tone={wip.length ? "amber" : "slate"} />
        <StatCard label="Completed" value={completed.length} hint="In this period" icon="list" tone="green" />
        <StatCard
          label="Overall yield"
          value={expected ? `${((packed / expected) * 100).toFixed(1)}%` : "—"}
          hint={expected ? `${packed} of ${expected} packets expected` : "No completed runs"}
          icon="package"
          tone="blue"
        />
        <StatCard label="Runs with alerts" value={flagged.length} hint="Variance beyond tolerance" icon="alert" tone={flagged.length ? "red" : "slate"} />
      </div>
      <Card>
        <Table columns={columns} rows={runs} empty="No production runs in this period." />
      </Card>
    </>
  );
}

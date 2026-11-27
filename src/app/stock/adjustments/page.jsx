import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatQty } from "@/lib/units";
import { formatINR } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Adjustments | Stock" };

export default async function AdjustmentsPage() {
  const session = await getSession();
  const editable = canEdit(session.role, "stock");

  const adjustments = await db.stockAdjustment.findMany({
    include: { item: { include: { extraUnits: true } }, createdBy: { select: { name: true } } },
    orderBy: { id: "desc" },
  });
  // The value each adjustment moved comes from its ledger movement.
  const movements = await db.stockMovement.findMany({
    where: { sourceType: "ADJUSTMENT", sourceId: { in: adjustments.map((a) => a.id) } },
    select: { sourceId: true, valuePaisa: true },
  });
  const valueById = Object.fromEntries(movements.map((m) => [m.sourceId, m.valuePaisa]));

  return (
    <>
      <PageHeader title="Stock adjustments">
        {editable && <ButtonLink href="/stock/adjustments/new">New adjustment</ButtonLink>}
      </PageHeader>
      <Card>
        {!adjustments.length && <p className="text-sm text-slate-500">No adjustments yet.</p>}
        {adjustments.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="px-2 py-2 font-medium">Number</th>
                  <th className="px-2 py-2 font-medium">Date</th>
                  <th className="px-2 py-2 font-medium">Item</th>
                  <th className="px-2 py-2 text-right font-medium">Quantity</th>
                  <th className="px-2 py-2 text-right font-medium">Value</th>
                  <th className="px-2 py-2 font-medium">Reason</th>
                  <th className="px-2 py-2 font-medium">By</th>
                </tr>
              </thead>
              <tbody>
                {adjustments.map((a) => (
                  // id lets ledger rows link straight to this line: /stock/adjustments#adj-3
                  <tr key={a.id} id={`adj-${a.id}`} className="border-b border-slate-100 target:bg-amber-50">
                    <td className="px-2 py-2 font-mono text-xs">{a.number}</td>
                    <td className="px-2 py-2">{formatDate(a.date)}</td>
                    <td className="px-2 py-2">{a.item.name}</td>
                    <td className="px-2 py-2 text-right tabular-nums">
                      <Badge tone={a.qty > 0 ? "green" : "red"}>
                        {a.qty > 0 ? "+" : "−"}{formatQty(a.item, Math.abs(a.qty))}
                      </Badge>
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatINR(valueById[a.id] ?? 0)}</td>
                    <td className="px-2 py-2">{a.reason}</td>
                    <td className="px-2 py-2">{a.createdBy.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        Adjustments cannot be edited or deleted. To undo one, record an opposite adjustment, so the
        ledger keeps the full history.
      </p>
    </>
  );
}

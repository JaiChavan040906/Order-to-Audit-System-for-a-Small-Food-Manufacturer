import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { formatQty, unitsForItem } from "@/lib/units";
import { toDateInput } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import AdjustmentForm from "../AdjustmentForm";

export const metadata = { title: "New adjustment | Stock" };

export default async function NewAdjustmentPage() {
  await requireRole(EDIT_ROLES.stock);

  const [items, balances] = await Promise.all([
    db.item.findMany({ where: { active: true }, include: { extraUnits: true }, orderBy: [{ type: "asc" }, { name: "asc" }] }),
    db.stockMovement.groupBy({ by: ["itemId"], _sum: { qty: true } }),
  ]);
  const balanceById = Object.fromEntries(balances.map((b) => [b.itemId, b._sum.qty ?? 0]));

  const options = items.map((i) => ({
    id: i.id,
    name: i.name,
    displayUnitCode: i.displayUnitCode,
    units: unitsForItem(i)
      .map((u) => u.code)
      .sort((a, b) => (a === i.displayUnitCode ? -1 : b === i.displayUnitCode ? 1 : 0)),
    balance: formatQty(i, balanceById[i.id] ?? 0),
  }));

  return (
    <>
      <PageHeader title="New stock adjustment" />
      <AdjustmentForm items={options} today={toDateInput()} />
    </>
  );
}

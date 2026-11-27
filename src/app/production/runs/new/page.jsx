import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { formatQty, unitsForItem } from "@/lib/units";
import { toDateInput } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import StartRunForm from "./StartRunForm";

export const metadata = { title: "Start a run | Production" };

export default async function StartRunPage() {
  await requireRole(EDIT_ROLES.production);

  const [boms, balances] = await Promise.all([
    db.bom.findMany({
      where: { active: true },
      include: {
        outputItem: true,
        lines: { include: { material: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
      },
      orderBy: { name: "asc" },
    }),
    db.stockMovement.groupBy({ by: ["itemId"], _sum: { qty: true } }),
  ]);
  const stock = Object.fromEntries(balances.map((b) => [b.itemId, b._sum.qty ?? 0]));

  // Only what the browser needs: recipe lines, units and current stock.
  const options = boms.map((b) => ({
    id: b.id,
    name: b.name,
    product: b.outputItem.name,
    batchOutputQty: b.batchOutputQty,
    raw: b.lines
      .filter((l) => l.material.type === "RAW")
      .map((l) => ({
        itemId: l.materialItemId,
        name: l.material.name,
        qtyPerBatch: l.qtyPerBatch,
        displayUnitCode: l.material.displayUnitCode,
        units: unitsForItem(l.material),
        inStock: formatQty(l.material, stock[l.materialItemId] ?? 0),
      })),
    packaging: b.lines.filter((l) => l.material.type === "PACKAGING").map((l) => l.material.name),
  }));

  return (
    <>
      <PageHeader title="Start a production run" />
      <StartRunForm boms={options} today={toDateInput()} />
    </>
  );
}

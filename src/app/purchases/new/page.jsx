import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { unitsForItem } from "@/lib/units";
import { bpToPercent } from "@/lib/money";
import { toDateInput } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import PurchaseForm from "../PurchaseForm";

export const metadata = { title: "New purchase | Purchases" };

export default async function NewPurchasePage() {
  await requireRole(EDIT_ROLES.purchases);
  const [suppliers, items, company] = await Promise.all([
    db.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.item.findMany({
      where: { type: { in: ["RAW", "PACKAGING"] }, active: true },
      include: { extraUnits: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    }),
    db.company.findUniqueOrThrow({ where: { id: 1 } }),
  ]);

  const itemOptions = items.map((i) => ({
    id: i.id,
    name: i.name,
    displayUnitCode: i.displayUnitCode,
    gstPercent: bpToPercent(i.gstRateBp),
    units: unitsForItem(i).sort((a, b) => (a.code === i.displayUnitCode ? -1 : b.code === i.displayUnitCode ? 1 : 0)),
  }));

  return (
    <>
      <PageHeader title="New purchase (goods received)" />
      <PurchaseForm
        suppliers={suppliers.map((s) => ({ id: s.id, name: s.name, stateCode: s.stateCode }))}
        items={itemOptions}
        companyState={company.stateCode}
        today={toDateInput()}
      />
    </>
  );
}

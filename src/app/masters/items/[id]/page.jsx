import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { bpToPercent, paisaToRupees } from "@/lib/money";
import { qtyInUnit } from "@/lib/units";
import { PageHeader } from "@/components/ui";
import { saveItem } from "../../actions";
import ItemForm from "../ItemForm";

export const metadata = { title: "Edit item | Masters" };

export default async function EditItemPage({ params }) {
  await requireRole(EDIT_ROLES.masters);
  const { id } = await params;
  const item = await db.item.findUnique({
    where: { id: Number(id) || 0 },
    include: { extraUnits: true },
  });
  if (!item) notFound();

  // Turn stored numbers (paisa, basis points, base units) back into text for the form.
  const values = {
    ...item,
    gstPercent: bpToPercent(item.gstRateBp),
    sellingPrice: item.sellingPricePaisa != null ? paisaToRupees(item.sellingPricePaisa) : "",
    reorderLevel: item.reorderLevel != null ? qtyInUnit(item, item.reorderLevel) : "",
    cartonSize: item.extraUnits.find((u) => u.unitCode === "CTN")?.factor ?? "",
    packWeightGrams: item.packWeightGrams ?? "",
    hsnCode: item.hsnCode ?? "",
  };

  return (
    <>
      <PageHeader title={`Edit ${item.name}`} />
      <ItemForm action={saveItem.bind(null, item.id)} item={values} />
    </>
  );
}

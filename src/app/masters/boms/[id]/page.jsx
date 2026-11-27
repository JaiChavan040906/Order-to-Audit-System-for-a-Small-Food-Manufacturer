import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { bpToPercent } from "@/lib/money";
import { qtyInUnit } from "@/lib/units";
import { PageHeader } from "@/components/ui";
import { saveBom } from "../../actions";
import BomForm from "../BomForm";
import { loadBomFormOptions } from "../formData";

export const metadata = { title: "Edit BOM | Masters" };

export default async function EditBomPage({ params }) {
  await requireRole(EDIT_ROLES.bom);
  const { id } = await params;
  const bom = await db.bom.findUnique({
    where: { id: Number(id) || 0 },
    include: { lines: { include: { material: true }, orderBy: { id: "asc" } } },
  });
  if (!bom) notFound();
  const { products, materials } = await loadBomFormOptions();

  // Stored base units -> text in each material's display unit.
  const values = {
    ...bom,
    tolerancePercent: bpToPercent(bom.toleranceBp),
    lines: bom.lines.map((l) => ({
      materialId: String(l.materialItemId),
      qty: qtyInUnit(l.material, l.qtyPerBatch),
      unit: l.material.displayUnitCode,
    })),
  };

  return (
    <>
      <PageHeader title={`Edit ${bom.name}`} />
      <BomForm action={saveBom.bind(null, bom.id)} bom={values} products={products} materials={materials} />
    </>
  );
}

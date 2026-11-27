import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { saveBom } from "../../actions";
import BomForm from "../BomForm";
import { loadBomFormOptions } from "../formData";

export const metadata = { title: "New BOM | Masters" };

export default async function NewBomPage() {
  await requireRole(EDIT_ROLES.bom);
  const { products, materials } = await loadBomFormOptions();
  return (
    <>
      <PageHeader title="New BOM" />
      <BomForm action={saveBom.bind(null, null)} products={products} materials={materials} />
    </>
  );
}

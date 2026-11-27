import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { saveSupplier } from "../../actions";
import PartyForm from "../../PartyForm";

export const metadata = { title: "Edit supplier | Masters" };

export default async function EditSupplierPage({ params }) {
  await requireRole(EDIT_ROLES.masters);
  const { id } = await params;
  const supplier = await db.supplier.findUnique({ where: { id: Number(id) || 0 } });
  if (!supplier) notFound();

  return (
    <>
      <PageHeader title={`Edit ${supplier.name}`} />
      <PartyForm kind="supplier" action={saveSupplier.bind(null, supplier.id)} party={supplier} />
    </>
  );
}

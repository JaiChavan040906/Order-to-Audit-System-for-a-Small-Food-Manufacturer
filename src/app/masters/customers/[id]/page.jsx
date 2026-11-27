import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { saveCustomer } from "../../actions";
import PartyForm from "../../PartyForm";

export const metadata = { title: "Edit customer | Masters" };

export default async function EditCustomerPage({ params }) {
  await requireRole(EDIT_ROLES.masters);
  const { id } = await params;
  const customer = await db.customer.findUnique({ where: { id: Number(id) || 0 } });
  if (!customer) notFound();
  const salesmen = await db.user.findMany({ where: { role: "SALESMAN" }, orderBy: { name: "asc" } });

  return (
    <>
      <PageHeader title={`Edit ${customer.name}`} />
      <PartyForm
        kind="customer"
        action={saveCustomer.bind(null, customer.id)}
        party={customer}
        salesmen={salesmen}
      />
    </>
  );
}

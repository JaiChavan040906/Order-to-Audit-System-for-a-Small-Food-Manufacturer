import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { saveCustomer } from "../../actions";
import PartyForm from "../../PartyForm";

export const metadata = { title: "New customer | Masters" };

export default async function NewCustomerPage() {
  await requireRole(EDIT_ROLES.masters);
  const salesmen = await db.user.findMany({ where: { role: "SALESMAN", active: true }, orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="New customer" />
      <PartyForm kind="customer" action={saveCustomer.bind(null, null)} salesmen={salesmen} />
    </>
  );
}

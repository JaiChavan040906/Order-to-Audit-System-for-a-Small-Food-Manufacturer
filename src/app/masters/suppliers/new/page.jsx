import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { saveSupplier } from "../../actions";
import PartyForm from "../../PartyForm";

export const metadata = { title: "New supplier | Masters" };

export default async function NewSupplierPage() {
  await requireRole(EDIT_ROLES.masters);
  return (
    <>
      <PageHeader title="New supplier" />
      <PartyForm kind="supplier" action={saveSupplier.bind(null, null)} />
    </>
  );
}

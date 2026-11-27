import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { PageHeader } from "@/components/ui";
import { saveItem } from "../../actions";
import ItemForm from "../ItemForm";

export const metadata = { title: "New item | Masters" };

export default async function NewItemPage() {
  await requireRole(EDIT_ROLES.masters);
  return (
    <>
      <PageHeader title="New item" />
      <ItemForm action={saveItem.bind(null, null)} />
    </>
  );
}

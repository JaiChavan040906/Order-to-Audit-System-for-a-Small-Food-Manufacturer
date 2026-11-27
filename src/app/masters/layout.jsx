import AppShell from "@/components/AppShell";
import SubNav from "@/components/SubNav";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

const TABS = [
  { href: "/masters/items", label: "Items" },
  { href: "/masters/boms", label: "BOM (recipes)" },
  { href: "/masters/customers", label: "Customers" },
  { href: "/masters/suppliers", label: "Suppliers" },
  { href: "/masters/units", label: "Units & company" },
];

// Server-side guard for every /masters/* page.
export default async function MastersLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/masters"]);
  return (
    <AppShell session={session} title="Masters">
      <SubNav tabs={TABS} />
      {children}
    </AppShell>
  );
}

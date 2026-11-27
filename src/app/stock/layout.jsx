import AppShell from "@/components/AppShell";
import SubNav from "@/components/SubNav";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

const TABS = [
  { href: "/stock", label: "Stock summary", exact: true },
  { href: "/stock/adjustments", label: "Adjustments" },
];

// Server-side guard for every /stock/* page.
export default async function StockLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/stock"]);
  return (
    <AppShell session={session} title="Stock">
      <SubNav tabs={TABS} />
      {children}
    </AppShell>
  );
}

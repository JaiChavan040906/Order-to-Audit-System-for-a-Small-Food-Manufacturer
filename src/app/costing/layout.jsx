import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard for every /costing/* page.
export default async function CostingLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/costing"]);
  return (
    <AppShell session={session} title="Costing">
      {children}
    </AppShell>
  );
}

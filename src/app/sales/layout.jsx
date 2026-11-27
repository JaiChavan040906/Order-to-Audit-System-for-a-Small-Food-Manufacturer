import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard: runs on every request to /sales/*.
export default async function SalesLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/sales"]);
  return (
    <AppShell session={session} title="Salesman">
      {children}
    </AppShell>
  );
}

import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard: runs on every request to /production/*.
export default async function ProductionLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/production"]);
  return (
    <AppShell session={session} title="Production">
      {children}
    </AppShell>
  );
}

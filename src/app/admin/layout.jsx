import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard: runs on every request to /admin/*.
export default async function AdminLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/admin"]);
  return (
    <AppShell session={session} title="Factory admin">
      {children}
    </AppShell>
  );
}

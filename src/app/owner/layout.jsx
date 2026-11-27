import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard: runs on every request to /owner/*.
export default async function OwnerLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/owner"]);
  return (
    <AppShell session={session} title="Owner dashboard">
      {children}
    </AppShell>
  );
}

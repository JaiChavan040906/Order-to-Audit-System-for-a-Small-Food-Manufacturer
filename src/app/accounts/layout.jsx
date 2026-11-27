import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard: runs on every request to /accounts/*.
export default async function AccountsLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/accounts"]);
  return (
    <AppShell session={session} title="Accounts and audit">
      {children}
    </AppShell>
  );
}

import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

// Server-side guard for every /purchases/* page.
export default async function PurchasesLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/purchases"]);
  return (
    <AppShell session={session} title="Purchases">
      {children}
    </AppShell>
  );
}

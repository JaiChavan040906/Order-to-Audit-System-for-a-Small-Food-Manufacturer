import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import OfflineSync from "./OfflineSync";

// Server-side guard: runs on every request to /sales/*.
// OfflineSync sends any orders saved on the phone while offline.
export default async function SalesLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/sales"]);
  return (
    <AppShell session={session} title="Salesman">
      {session.role === "SALESMAN" && <OfflineSync userId={session.userId} />}
      {children}
    </AppShell>
  );
}

// Frame for every signed-in screen: sidebar (desktop) or top bar and menu
// (phone), a desktop top bar with alerts, then the page.
import { logout } from "@/app/login/actions";
import { NAV, ROLE_LABELS } from "@/lib/roles";
import { alertsFor } from "@/lib/overview";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

const TODAY = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric",
});

export default async function AppShell({ session, title, children }) {
  const isSalesman = session.role === "SALESMAN";
  const alerts = isSalesman ? [] : await alertsFor(session.role);
  return (
    <div className="min-h-screen">
      <Sidebar
        groups={NAV[session.role] ?? []}
        name={session.name}
        roleLabel={ROLE_LABELS[session.role]}
        logoutAction={logout}
        isSalesman={isSalesman}
        alerts={alerts}
      />
      <div className="lg:pl-64 print:pl-0">
        {!isSalesman && <TopBar section={title} today={TODAY.format(new Date())} alerts={alerts} />}
        <main className={`mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:py-7 ${isSalesman ? "pb-28 lg:pb-8" : ""}`}>
          {children}
        </main>
      </div>
    </div>
  );
}

// Common frame for every logged-in screen: header with the user's name,
// role and a logout button. Kept simple so it also works on a phone.
import { logout } from "@/app/login/actions";
import { ROLE_LABELS } from "@/lib/roles";

export default function AppShell({ session, title, children }) {
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between gap-4 bg-emerald-800 px-4 py-3 text-white">
        <div>
          <p className="text-lg font-semibold leading-tight">{title}</p>
          <p className="text-xs text-emerald-100">
            {session.name} · {ROLE_LABELS[session.role]}
          </p>
        </div>
        <form action={logout}>
          <button className="rounded-md border border-emerald-200 px-3 py-1.5 text-sm hover:bg-emerald-700">
            Log out
          </button>
        </form>
      </header>
      <main className="mx-auto max-w-5xl p-4">{children}</main>
    </div>
  );
}

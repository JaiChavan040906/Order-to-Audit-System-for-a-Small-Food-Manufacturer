// Common frame for every logged-in screen: header with the user's name,
// role, a menu for that role and a logout button. Works on a phone too.
import Link from "next/link";
import { logout } from "@/app/login/actions";
import { NAV, ROLE_LABELS } from "@/lib/roles";

export default function AppShell({ session, title, children }) {
  const links = NAV[session.role] ?? [];

  return (
    <div className="min-h-screen">
      <header className="bg-emerald-800 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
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
        </div>
        {links.length > 1 && (
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="whitespace-nowrap rounded-md px-3 py-1.5 text-emerald-50 hover:bg-emerald-700"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}

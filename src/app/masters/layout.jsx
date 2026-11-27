import Link from "next/link";
import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";

const TABS = [
  { href: "/masters/items", label: "Items" },
  { href: "/masters/boms", label: "BOM (recipes)" },
  { href: "/masters/customers", label: "Customers" },
  { href: "/masters/suppliers", label: "Suppliers" },
  { href: "/masters/units", label: "Units & company" },
];

// Server-side guard for every /masters/* page.
export default async function MastersLayout({ children }) {
  const session = await requireRole(SECTION_ROLES["/masters"]);
  return (
    <AppShell session={session} title="Masters">
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200 text-sm">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="whitespace-nowrap rounded-t-md px-3 py-2 text-slate-600 hover:bg-white hover:text-slate-900"
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {children}
    </AppShell>
  );
}

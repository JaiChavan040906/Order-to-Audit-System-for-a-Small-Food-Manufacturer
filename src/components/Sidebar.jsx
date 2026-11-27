"use client";

// Navigation: a fixed sidebar on desktop, a slide-in drawer on phones, and a
// bottom tab bar for salesmen. Highlights the page you are on.
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { ICONS } from "./icons";
import { AlertsBell } from "./TopBar";

function isActive(pathname, item) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

// The most specific matching link wins, so /masters/boms lights up "BOM"
// rather than "Masters" when both are in the menu.
function activeHref(pathname, groups) {
  const all = groups.flatMap((g) => g.items).filter((i) => isActive(pathname, i));
  return all.sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function NavLinks({ groups, onNavigate }) {
  const pathname = usePathname();
  const current = activeHref(pathname, groups);
  return (
    <nav className="space-y-5">
      {groups.map((group, gi) => (
        <div key={gi}>
          {group.title && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-300/50">
              {group.title}
            </p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon] ?? ICONS.rows;
              const active = item.href === current;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      active ? "bg-brand-700 font-semibold text-white shadow-sm" : "text-emerald-50/75 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon size={18} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={32} height={32} className="rounded-lg" />
      <span className="leading-tight">
        <span className="block text-sm font-bold text-white">Snack Factory</span>
        <span className="block text-[11px] text-emerald-200/80">Order to Audit</span>
      </span>
    </Link>
  );
}

function UserBox({ name, roleLabel, logoutAction }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{name}</p>
        <p className="truncate text-xs text-emerald-200/80">{roleLabel}</p>
      </div>
      <form action={logoutAction}>
        <button
          title="Log out"
          aria-label="Log out"
          className="rounded-md p-2 text-emerald-100 hover:bg-white/10 hover:text-white"
        >
          <LogOut size={18} aria-hidden />
        </button>
      </form>
    </div>
  );
}

export default function Sidebar({ groups, name, roleLabel, logoutAction, isSalesman, alerts = [] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const tabs = groups.flatMap((g) => g.items);
  const current = activeHref(pathname, groups);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-brand-950 px-3 py-5 lg:flex print:hidden">
        <div className="mb-7 px-2"><Brand /></div>
        <div className="flex-1 overflow-y-auto"><NavLinks groups={groups} /></div>
        <UserBox name={name} roleLabel={roleLabel} logoutAction={logoutAction} />
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-brand-950 px-4 py-3 shadow lg:hidden print:hidden">
        <Brand />
        {isSalesman ? (
          <form action={logoutAction}>
            <button className="rounded-md p-2 text-emerald-100" aria-label="Log out"><LogOut size={20} aria-hidden /></button>
          </form>
        ) : (
          <div className="flex items-center gap-1">
            <AlertsBell alerts={alerts} dark />
            <button onClick={() => setOpen(true)} className="rounded-md p-2 text-white" aria-label="Open menu">
              <Menu size={22} aria-hidden />
            </button>
          </div>
        )}
      </header>

      {/* Phone drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand-950 px-3 py-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between px-2">
              <Brand />
              <button onClick={() => setOpen(false)} className="rounded-md p-1.5 text-emerald-100" aria-label="Close menu">
                <X size={20} aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto"><NavLinks groups={groups} onNavigate={() => setOpen(false)} /></div>
            <UserBox name={name} roleLabel={roleLabel} logoutAction={logoutAction} />
          </div>
        </div>
      )}

      {/* Salesman bottom tab bar (phone) */}
      {isSalesman && (
        <nav className="fixed inset-x-0 bottom-0 z-30 flex print:hidden border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Main">
          {tabs.map((item) => {
            const Icon = ICONS[item.icon] ?? ICONS.rows;
            const active = item.href === current;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${active ? "font-semibold text-emerald-700" : "text-slate-500"}`}
              >
                <Icon size={22} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

// Shared building blocks so every screen looks the same and page files stay short.
import Link from "next/link";
import { Inbox } from "lucide-react";
import { ICONS } from "./icons";

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 print:hidden">{children}</div>}
    </div>
  );
}

// A white panel. `title`, `subtitle` and `action` add a header row.
export function Card({ children, className = "", title, subtitle, action }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            {title && <h2 className="font-semibold text-slate-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const BUTTON_STYLES = {
  primary: "bg-brand-700 text-white shadow-sm hover:bg-brand-800",
  secondary: "border border-slate-200 bg-white text-slate-700 shadow-card hover:bg-slate-50",
  ghost: "text-brand-800 hover:bg-brand-50",
};

export function ButtonLink({ href, children, variant = "primary", icon }) {
  const Icon = icon ? ICONS[icon] : null;
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${BUTTON_STYLES[variant]}`}
    >
      {Icon && <Icon size={16} aria-hidden />}
      {children}
    </Link>
  );
}

export function EmptyState({ text, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
      <span className="rounded-full bg-slate-100 p-2.5 text-slate-400"><Icon size={20} aria-hidden /></span>
      <p className="text-sm text-slate-500">{text}</p>
    </div>
  );
}

// Simple table: columns = [{ key, label, align, render }]
export function Table({ columns, rows, empty = "Nothing here yet." }) {
  if (!rows.length) return <EmptyState text={empty} />;
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {columns.map((c) => (
              <th key={c.key} className={`whitespace-nowrap px-5 py-2.5 ${c.align === "right" ? "text-right" : ""}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, i) => (
            <tr key={row.id ?? i} className="transition-colors hover:bg-slate-50/70">
              {columns.map((c) => (
                <td key={c.key} className={`px-5 py-3 ${c.align === "right" ? "whitespace-nowrap text-right tabular-nums" : ""}`}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BADGE_TONES = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
};
const DOT_TONES = { slate: "bg-slate-400", green: "bg-good", amber: "bg-warning", red: "bg-critical", blue: "bg-sky-500" };

export function Badge({ children, tone = "slate", dot = false }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_TONES[tone]}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_TONES[tone]}`} aria-hidden />}
      {children}
    </span>
  );
}

const TILE_TONES = {
  slate: "bg-slate-100 text-slate-600",
  green: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-700",
  red: "bg-red-100 text-red-700",
  blue: "bg-sky-100 text-sky-700",
};

// A headline number with a label, for overview pages.
export function StatCard({ label, value, hint, icon, tone = "slate", href }) {
  const Icon = icon ? ICONS[icon] : null;
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
        <p className="mt-1.5 truncate text-xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">{value}</p>
        {hint && <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>}
      </div>
      {Icon && (
        <span className={`hidden rounded-xl p-2.5 sm:block ${TILE_TONES[tone]}`}>
          <Icon size={20} aria-hidden />
        </span>
      )}
    </div>
  );
  const cls = "block min-w-0 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card sm:p-5";
  return href ? (
    <Link href={href} className={`${cls} transition-shadow hover:shadow-lift`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

// A tile that links to a screen, with an icon and one line of help.
export function LinkTile({ href, icon, title, text }) {
  const Icon = ICONS[icon] ?? ICONS.rows;
  return (
    <Link
      href={href}
      className="group flex gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card transition-shadow hover:shadow-lift"
    >
      <span className="h-fit rounded-xl bg-brand-50 p-2.5 text-brand-700 transition-colors group-hover:bg-brand-100">
        <Icon size={20} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-slate-900">{title}</span>
        <span className="text-sm text-slate-500">{text}</span>
      </span>
    </Link>
  );
}

// Grey placeholder shapes shown while a page loads (see loading.jsx files).
export function PageSkeleton({ tiles = 4, rows = 6 }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-2 h-7 w-56" />
      <div className="skeleton mb-6 h-4 w-80 max-w-full" />
      {tiles > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: tiles }, (_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}
        </div>
      )}
      <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card">
        <div className="skeleton mb-5 h-5 w-40" />
        <div className="space-y-3">
          {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-9" />)}
        </div>
      </div>
    </div>
  );
}

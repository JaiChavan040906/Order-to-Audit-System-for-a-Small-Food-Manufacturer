"use client";

// Desktop top bar: the section you are in, today's date, and a bell that
// lists what needs attention (each item links to where to act on it).
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CalendarDays } from "lucide-react";

const DOT = { red: "bg-critical", amber: "bg-warning", blue: "bg-sky-500" };

// The bell and its drop-down list. `dark` = on the green phone header.
export function AlertsBell({ alerts, dark = false }) {
  const [open, setOpen] = useState(false);
  const panel = useRef(null);
  const urgent = alerts.filter((a) => a.tone !== "blue").length;

  // Close the list when clicking anywhere else or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => panel.current && !panel.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={panel}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Alerts: ${alerts.length}`}
        className={`relative rounded-lg p-2 ${dark ? "text-emerald-50 hover:bg-white/10" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}
      >
        <Bell size={19} aria-hidden />
        {alerts.length > 0 && (
          <span className={`absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${urgent ? "bg-critical" : "bg-sky-500"}`}>
            {alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-lift">
          <p className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold">Needs attention</p>
          {!alerts.length && <p className="px-4 py-6 text-center text-sm text-slate-500">All clear. Nothing needs attention.</p>}
          <ul className="max-h-80 overflow-y-auto">
            {alerts.map((a, i) => (
              <li key={i}>
                <Link href={a.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-2.5 text-sm hover:bg-slate-50">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[a.tone]}`} aria-hidden />
                  {a.text}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function TopBar({ section, today, alerts }) {
  return (
    <div className="sticky top-0 z-20 hidden border-b border-slate-200/80 bg-canvas/85 backdrop-blur lg:block print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <p className="text-sm font-medium text-slate-500">{section}</p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-sm text-slate-500">
            <CalendarDays size={16} aria-hidden /> {today}
          </span>
          <AlertsBell alerts={alerts} />
        </div>
      </div>
    </div>
  );
}

"use client";

// Opens the browser's print dialog; choosing "Save as PDF" gives a PDF of
// the report (menus, filters and buttons are hidden when printing).
import { Printer } from "lucide-react";

export default function PrintButton({ label = "Save as PDF" }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-card hover:bg-slate-50"
    >
      <Printer size={16} aria-hidden /> {label}
    </button>
  );
}

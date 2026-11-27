// Stock health meters: one row per material.
// The bar shows stock against three times its reorder level; the thin tick
// marks the reorder level itself. Status is never colour alone: each row has
// an icon and a word (OK / Reorder soon / Reorder now).
import Link from "next/link";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { formatQty } from "@/lib/units";

const STATUS = {
  OK: { word: "OK", icon: CheckCircle2, fill: "bg-good", track: "bg-emerald-100", text: "text-emerald-800" },
  WATCH: { word: "Reorder soon", icon: AlertTriangle, fill: "bg-warning", track: "bg-amber-100", text: "text-amber-800" },
  LOW: { word: "Reorder now", icon: XCircle, fill: "bg-critical", track: "bg-red-100", text: "text-red-700" },
};

export default function StockHealth({ rows }) {
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => {
        const s = STATUS[r.status];
        const Icon = s.icon;
        const scale = r.reorderLevel ? r.reorderLevel * 3 : Math.max(r.qty, 1);
        const pct = Math.min(100, (r.qty / scale) * 100);
        return (
          <li key={r.item.id}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <Link href={`/stock/ledger/${r.item.id}`} className="font-medium text-slate-800 hover:underline">
                {r.item.name}
              </Link>
              <span className="tabular-nums text-slate-600">{formatQty(r.item, r.qty)}</span>
            </div>
            <div className={`relative h-2 rounded-full ${s.track}`} role="meter" aria-valuemin={0} aria-valuemax={scale} aria-valuenow={r.qty} aria-label={`${r.item.name}: ${s.word}`}>
              <div className={`h-2 rounded-full ${s.fill}`} style={{ width: `${pct}%` }} />
              {r.reorderLevel != null && (
                <span className="absolute top-[-3px] h-3.5 w-0.5 rounded bg-slate-500" style={{ left: `${100 / 3}%` }} title="Reorder level" />
              )}
            </div>
            <p className={`mt-1 flex items-center gap-1 text-xs ${s.text}`}>
              <Icon size={13} aria-hidden /> {s.word}
              {r.reorderLevel != null && <span className="text-slate-400">· reorder at {formatQty(r.item, r.reorderLevel)}</span>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

"use client";

// Admin verifies quantities and prices before approving. Every change is
// saved with the old and new values in the audit log.
import { useActionState, useState } from "react";
import { ActionForm, FormError, SubmitButton } from "@/components/form";
import { lineAmounts, documentTotals } from "@/lib/billing";
import { parseScaled } from "@/lib/decimal";
import { formatINR } from "@/lib/money";
import { updateOrderLines } from "../../actions";

// lines = [{ id, name, qty: "150", rate: "50.00", listRate, gstRateBp }]
export default function OrderLinesEditor({ orderId, lines, interState }) {
  const [state, formAction, pending] = useActionState(updateOrderLines.bind(null, orderId), null);
  const [values, setValues] = useState(Object.fromEntries(lines.map((l) => [l.id, { qty: l.qty, rate: l.rate }])));

  const amounts = lines.map((l) => {
    try {
      const qty = parseScaled(values[l.id].qty, 1);
      const ratePaisa = parseScaled(values[l.id].rate, 100);
      return lineAmounts({ qty, factor: 1, ratePaisa, gstRateBp: l.gstRateBp, interState });
    } catch {
      return null;
    }
  });
  const totals = documentTotals(amounts.filter(Boolean));
  const changed = lines.some((l) => values[l.id].qty !== l.qty || values[l.id].rate !== l.rate);
  const set = (id, k, v) => setValues((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));

  return (
    <ActionForm formAction={formAction} pending={pending} className="space-y-4">
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-2.5">Product</th>
              <th className="px-3 py-2.5">Packets</th>
              <th className="px-3 py-2.5">Rate ₹ (before GST)</th>
              <th className="px-5 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((l, i) => {
              const error = state?.fieldErrors?.[`line_${l.id}`];
              const priceChanged = values[l.id].rate !== l.listRate;
              return (
                <tr key={l.id} className="align-top">
                  <td className="px-5 py-3 font-medium">
                    {l.name}
                    {error && <span className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
                  </td>
                  <td className="px-3 py-2">
                    <input name={`qty_${l.id}`} aria-label={`${l.name} packets`} value={values[l.id].qty} inputMode="numeric"
                      onChange={(e) => set(l.id, "qty", e.target.value)}
                      className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right" />
                  </td>
                  <td className="px-3 py-2">
                    <input name={`rate_${l.id}`} aria-label={`${l.name} rate`} value={values[l.id].rate} inputMode="decimal"
                      onChange={(e) => set(l.id, "rate", e.target.value)}
                      className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right" />
                    {priceChanged && <span className="mt-1 block text-xs text-amber-700">Price list: ₹{l.listRate}</span>}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{amounts[i] ? formatINR(amounts[i].taxable) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {changed && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-amber-50 p-3">
          <div className="flex-1 text-sm text-amber-900">
            New total <strong>{formatINR(totals.total)}</strong>. Saving keeps a record of the old figures.
          </div>
          <input name="note" placeholder="Reason for the change (optional)" className="min-w-56 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          <SubmitButton>Save changes</SubmitButton>
        </div>
      )}
      <FormError state={state} />
      {state?.ok && <p className="text-sm text-emerald-700">{state.message}</p>}
    </ActionForm>
  );
}

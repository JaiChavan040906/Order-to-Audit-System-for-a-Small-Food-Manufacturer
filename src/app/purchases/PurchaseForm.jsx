"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";
import { lineAmounts, documentTotals } from "@/lib/billing";
import { parseScaled } from "@/lib/decimal";
import { formatINR } from "@/lib/money";
import { createPurchase } from "./actions";

const EMPTY_LINE = { itemId: "", qty: "", unit: "", rate: "", gst: "" };

// Live preview only; the server recalculates everything on save.
function preview(line, item, interState) {
  if (!item) return null;
  try {
    const unit = item.units.find((u) => u.code === line.unit);
    const qty = parseScaled(line.qty, unit.factor);
    const ratePaisa = parseScaled(line.rate, 100);
    const gstRateBp = parseScaled(line.gst || "0", 100);
    return lineAmounts({ qty, factor: unit.factor, ratePaisa, gstRateBp, interState });
  } catch {
    return null;
  }
}

// suppliers = [{ id, name, stateCode }]
// items = [{ id, name, displayUnitCode, gstPercent, units: [{ code, factor }] }]
export default function PurchaseForm({ suppliers, items, companyState, today }) {
  const [state, formAction, pending] = useActionState(createPurchase, null);
  const [supplierId, setSupplierId] = useState("");
  const [lines, setLines] = useState([EMPTY_LINE]);

  const supplier = suppliers.find((s) => String(s.id) === supplierId);
  const interState = supplier ? supplier.stateCode !== companyState : false;
  const itemById = Object.fromEntries(items.map((i) => [String(i.id), i]));
  const previews = lines.map((l) => preview(l, itemById[l.itemId], interState));
  const totals = documentTotals(previews.filter(Boolean));

  function updateLine(index, changes) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...changes } : l)));
  }

  return (
    <Card className="max-w-5xl">
      <ActionForm formAction={formAction} pending={pending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectInput
            label="Supplier"
            name="supplierId"
            state={state}
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            options={[{ value: "", label: "Choose a supplier" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]}
            hint={supplier ? (interState ? "Other state: IGST" : "Same state: CGST + SGST") : undefined}
          />
          <TextInput label="Supplier bill no." name="supplierInvoiceNo" state={state} required />
          <TextInput label="Bill date" name="supplierInvoiceDate" type="date" state={state} defaultValue={today} max={today} required />
          <TextInput label="Received on" name="date" type="date" state={state} defaultValue={today} max={today} required />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Items received</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-1 font-medium">Item</th>
                  <th className="py-1 font-medium">Qty</th>
                  <th className="py-1 font-medium">Unit</th>
                  <th className="py-1 font-medium">Rate ₹ / unit</th>
                  <th className="py-1 font-medium">GST %</th>
                  <th className="py-1 text-right font-medium">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lines.map((line, i) => {
                  const item = itemById[line.itemId];
                  const p = previews[i];
                  const error = state?.fieldErrors?.[`line${i}`];
                  return (
                    <tr key={i} className="align-top">
                      <td className="py-1 pr-2">
                        <select
                          name="itemId"
                          aria-label={`Item ${i + 1}`}
                          value={line.itemId}
                          onChange={(e) => {
                            const it = itemById[e.target.value];
                            updateLine(i, { itemId: e.target.value, unit: it?.displayUnitCode ?? "", gst: it?.gstPercent ?? "" });
                          }}
                          className="w-full rounded-md border border-slate-300 px-2 py-2"
                        >
                          <option value="">Choose item</option>
                          {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
                        </select>
                        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                      </td>
                      <td className="py-1 pr-2">
                        <input name="qty" aria-label={`Quantity ${i + 1}`} value={line.qty} inputMode="decimal"
                          onChange={(e) => updateLine(i, { qty: e.target.value })}
                          className="w-24 rounded-md border border-slate-300 px-2 py-2 text-right" />
                      </td>
                      <td className="py-1 pr-2">
                        <select name="unit" aria-label={`Unit ${i + 1}`} value={line.unit}
                          onChange={(e) => updateLine(i, { unit: e.target.value })}
                          className="w-20 rounded-md border border-slate-300 px-2 py-2">
                          {(item?.units ?? []).map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
                        </select>
                      </td>
                      <td className="py-1 pr-2">
                        <input name="rate" aria-label={`Rate ${i + 1}`} value={line.rate} inputMode="decimal"
                          onChange={(e) => updateLine(i, { rate: e.target.value })}
                          className="w-28 rounded-md border border-slate-300 px-2 py-2 text-right" />
                      </td>
                      <td className="py-1 pr-2">
                        <input name="gst" aria-label={`GST ${i + 1}`} value={line.gst} inputMode="decimal"
                          onChange={(e) => updateLine(i, { gst: e.target.value })}
                          className="w-16 rounded-md border border-slate-300 px-2 py-2 text-right" />
                      </td>
                      <td className="py-1 pr-2 pt-3 text-right tabular-nums">{p ? formatINR(p.total) : "—"}</td>
                      <td className="py-1">
                        <button type="button" onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                          className="rounded-md px-2 py-2 text-sm text-red-600 hover:bg-red-50" aria-label={`Remove line ${i + 1}`}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={() => setLines((prev) => [...prev, EMPTY_LINE])}
            className="mt-2 rounded-md border border-dashed border-slate-400 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
            + Add item
          </button>
          {state?.fieldErrors?.lines && <p className="mt-1 text-xs text-red-600">{state.fieldErrors.lines}</p>}
        </div>

        <div className="ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><span>Taxable value</span><span className="tabular-nums">{formatINR(totals.taxable)}</span></div>
          {interState ? (
            <div className="flex justify-between"><span>IGST</span><span className="tabular-nums">{formatINR(totals.igst)}</span></div>
          ) : (
            <>
              <div className="flex justify-between"><span>CGST</span><span className="tabular-nums">{formatINR(totals.cgst)}</span></div>
              <div className="flex justify-between"><span>SGST</span><span className="tabular-nums">{formatINR(totals.sgst)}</span></div>
            </>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold"><span>Bill total</span><span className="tabular-nums">{formatINR(totals.total)}</span></div>
        </div>

        <TextInput label="Notes" name="notes" state={state} />
        <FormError state={state} />
        <div className="flex gap-2">
          <SubmitButton>Post purchase</SubmitButton>
          <ButtonLink href="/purchases" variant="secondary">Cancel</ButtonLink>
        </div>
        <p className="text-xs text-slate-500">
          Posting adds the items to stock straight away at the taxable value (GST is claimed back as input credit).
        </p>
      </ActionForm>
    </Card>
  );
}

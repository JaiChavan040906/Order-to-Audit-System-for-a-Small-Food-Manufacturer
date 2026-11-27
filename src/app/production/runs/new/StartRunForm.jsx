"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";
import { parseScaled, formatScaled } from "@/lib/decimal";
import { expectedOutput, plannedRaw } from "@/lib/production";
import { startRun } from "../../actions";

// Planned quantity as text in the material's display unit.
function plannedText(material, batchesMilli) {
  const factor = material.units.find((u) => u.code === material.displayUnitCode).factor;
  return formatScaled(plannedRaw(material.qtyPerBatch, batchesMilli), factor);
}

function readBatches(text) {
  try {
    return parseScaled(text, 1000);
  } catch {
    return null;
  }
}

export default function StartRunForm({ boms, today }) {
  const [state, formAction, pending] = useActionState(startRun, null);
  const [bomId, setBomId] = useState(boms.length === 1 ? String(boms[0].id) : "");
  const [batches, setBatches] = useState("1");
  // Actual quantities typed by the user, by item id. Empty = use the plan.
  const [actual, setActual] = useState({});
  const [units, setUnits] = useState({});

  const bom = boms.find((b) => String(b.id) === bomId);
  const batchesMilli = readBatches(batches);

  return (
    <Card className="max-w-4xl">
      <ActionForm formAction={formAction} pending={pending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectInput
            label="Recipe (BOM)"
            name="bomId"
            state={state}
            value={bomId}
            onChange={(e) => { setBomId(e.target.value); setActual({}); setUnits({}); }}
            options={[{ value: "", label: "Choose a recipe" }, ...boms.map((b) => ({ value: b.id, label: b.name }))]}
          />
          <TextInput
            label="Batches"
            name="batches"
            state={state}
            value={batches}
            onChange={(e) => setBatches(e.target.value)}
            inputMode="decimal"
            hint={bom && batchesMilli ? `Expected output: ${expectedOutput(bom.batchOutputQty, batchesMilli)} packets` : "e.g. 1, 2 or 0.5"}
          />
          <TextInput label="Date" name="date" type="date" state={state} defaultValue={today} max={today} required />
        </div>

        {bom && (
          <div>
            <h3 className="mb-1 text-sm font-semibold">Raw materials issued to the floor</h3>
            <p className="mb-2 text-xs text-slate-500">
              Filled in from the recipe. Change any figure to what was actually weighed out.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="py-1 font-medium">Material</th>
                    <th className="py-1 text-right font-medium">Planned</th>
                    <th className="py-1 pl-4 font-medium">Actually issued</th>
                    <th className="py-1 text-right font-medium">In stock</th>
                  </tr>
                </thead>
                <tbody>
                  {bom.raw.map((m) => {
                    const planned = batchesMilli ? plannedText(m, batchesMilli) : "";
                    const unit = units[m.itemId] ?? m.displayUnitCode;
                    const error = state?.fieldErrors?.[`qty_${m.itemId}`];
                    return (
                      <tr key={m.itemId} className="border-t border-slate-100 align-top">
                        <td className="py-2">{m.name}</td>
                        <td className="py-2 text-right tabular-nums">{planned} {m.displayUnitCode}</td>
                        <td className="py-2 pl-4">
                          <div className="flex gap-2">
                            <input
                              name={`qty_${m.itemId}`}
                              aria-label={`${m.name} issued`}
                              value={actual[m.itemId] ?? (unit === m.displayUnitCode ? planned : "")}
                              onChange={(e) => setActual((a) => ({ ...a, [m.itemId]: e.target.value }))}
                              inputMode="decimal"
                              className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-right"
                            />
                            <select
                              name={`unit_${m.itemId}`}
                              aria-label={`${m.name} unit`}
                              value={unit}
                              onChange={(e) => setUnits((u) => ({ ...u, [m.itemId]: e.target.value }))}
                              className="rounded-md border border-slate-300 px-2 py-1.5"
                            >
                              {m.units.map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
                            </select>
                          </div>
                          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                        </td>
                        <td className="py-2 text-right text-slate-500 tabular-nums">{m.inStock}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Packaging ({bom.packaging.join(", ")}) is recorded when the run is completed, against the packets actually packed.
            </p>
          </div>
        )}

        <TextInput label="Notes" name="notes" state={state} />
        <FormError state={state} />
        <div className="flex gap-2">
          <SubmitButton>Start run and issue materials</SubmitButton>
          <ButtonLink href="/production" variant="secondary">Cancel</ButtonLink>
        </div>
      </ActionForm>
    </Card>
  );
}

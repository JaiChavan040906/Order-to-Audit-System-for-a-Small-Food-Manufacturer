"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";

// materials = [{ id, name, displayUnitCode, units: ["KG", "G"] }]
// bom.lines = [{ materialId, qty, unit }] with qty already as text.
export default function BomForm({ action, bom = {}, products, materials }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [lines, setLines] = useState(
    bom.lines?.length ? bom.lines : [{ materialId: "", qty: "", unit: "" }]
  );

  const materialById = Object.fromEntries(materials.map((m) => [String(m.id), m]));

  function updateLine(index, changes) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...changes } : l)));
  }

  return (
    <Card className="max-w-3xl">
      <ActionForm formAction={formAction} pending={pending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextInput label="BOM name" name="name" state={state} defaultValue={bom.name} required />
          </div>
          <SelectInput
            label="Finished product"
            name="outputItemId"
            state={state}
            defaultValue={bom.outputItemId ?? ""}
            options={[{ value: "", label: "Choose a product" }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
          />
          <TextInput
            label="Expected packets per batch (yield)"
            name="batchOutputQty"
            state={state}
            defaultValue={bom.batchOutputQty}
            inputMode="numeric"
            required
          />
          <TextInput
            label="Variance tolerance %"
            name="tolerancePercent"
            state={state}
            defaultValue={bom.tolerancePercent ?? "3"}
            inputMode="decimal"
            hint="Planned vs actual differences beyond this are flagged."
          />
          <TextInput label="Notes" name="notes" state={state} defaultValue={bom.notes ?? ""} />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Materials per batch</h3>
          <div className="space-y-2">
            {lines.map((line, i) => {
              const material = materialById[line.materialId];
              const units = material?.units ?? [];
              const error = state?.fieldErrors?.[`line${i}`];
              return (
                <div key={i}>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      name="materialId"
                      aria-label={`Material ${i + 1}`}
                      value={line.materialId}
                      onChange={(e) => {
                        const m = materialById[e.target.value];
                        updateLine(i, { materialId: e.target.value, unit: m?.displayUnitCode ?? "" });
                      }}
                      className="min-w-48 flex-1 rounded-md border border-slate-300 px-2 py-2"
                    >
                      <option value="">Choose material</option>
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    <input
                      name="lineQty"
                      aria-label={`Quantity ${i + 1}`}
                      value={line.qty}
                      onChange={(e) => updateLine(i, { qty: e.target.value })}
                      inputMode="decimal"
                      placeholder="Qty"
                      className="w-28 rounded-md border border-slate-300 px-2 py-2 text-right"
                    />
                    <select
                      name="lineUnit"
                      aria-label={`Unit ${i + 1}`}
                      value={line.unit}
                      onChange={(e) => updateLine(i, { unit: e.target.value })}
                      className="w-24 rounded-md border border-slate-300 px-2 py-2"
                    >
                      {units.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                      className="rounded-md px-2 py-2 text-sm text-red-600 hover:bg-red-50"
                      aria-label={`Remove line ${i + 1}`}
                    >
                      Remove
                    </button>
                  </div>
                  {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, { materialId: "", qty: "", unit: "" }])}
            className="mt-2 rounded-md border border-dashed border-slate-400 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            + Add material
          </button>
          {state?.fieldErrors?.lines && <p className="mt-1 text-xs text-red-600">{state.fieldErrors.lines}</p>}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={bom.active ?? true} /> Active
        </label>

        <FormError state={state} />
        <div className="flex gap-2">
          <SubmitButton>{bom.id ? "Save BOM" : "Create BOM"}</SubmitButton>
          <ButtonLink href="/masters/boms" variant="secondary">Cancel</ButtonLink>
        </div>
      </ActionForm>
    </Card>
  );
}

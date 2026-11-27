"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SubmitButton, TextInput } from "@/components/form";
import { Card } from "@/components/ui";
import { parseScaled } from "@/lib/decimal";
import { plannedPackaging } from "@/lib/production";

// run = { expectedOutput, bomBatchOutputQty, outputUnits: [{code, factor}], outputUnit }
// packaging = [{ itemId, name, qtyPerBatch, unit }]
export default function CompleteRunForm({ action, run, packaging, today, startDate }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [output, setOutput] = useState(String(run.expectedOutput));
  const [outputUnit, setOutputUnit] = useState(run.outputUnit);
  const [used, setUsed] = useState({});

  // Good packets, for suggesting the packaging that should have been used.
  let goodPackets = null;
  try {
    const factor = run.outputUnits.find((u) => u.code === outputUnit).factor;
    goodPackets = parseScaled(output, factor);
  } catch {
    goodPackets = null;
  }

  if (state?.ok) {
    return (
      <Card>
        <p className="text-sm text-emerald-700">Run completed. Stock has been updated.</p>
      </Card>
    );
  }

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Complete the run</h2>
      <p className="mb-3 text-xs text-slate-500">
        Count the good packets and the packaging used. Damaged pouches or cartons are part of what was used.
      </p>
      <ActionForm formAction={formAction} pending={pending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <TextInput
              label="Good packets produced"
              name="actualOutput"
              state={state}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              inputMode="numeric"
            />
          </div>
          <div>
            <label htmlFor="outputUnit" className="block text-sm font-medium">Counted in</label>
            <select
              id="outputUnit"
              name="outputUnit"
              value={outputUnit}
              onChange={(e) => setOutputUnit(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            >
              {run.outputUnits.map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
            </select>
          </div>
          <TextInput label="Completed on" name="completedDate" type="date" state={state} defaultValue={today} min={startDate} max={today} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-1 font-medium">Packaging</th>
                <th className="py-1 text-right font-medium">Should use</th>
                <th className="py-1 pl-4 font-medium">Total used</th>
                <th className="py-1 pl-4 font-medium">of which damaged</th>
              </tr>
            </thead>
            <tbody>
              {packaging.map((p) => {
                const suggested = goodPackets != null ? plannedPackaging(p.qtyPerBatch, goodPackets, run.bomBatchOutputQty) : "";
                const error = state?.fieldErrors?.[`qty_${p.itemId}`];
                return (
                  <tr key={p.itemId} className="border-t border-slate-100 align-top">
                    <td className="py-2">{p.name}</td>
                    <td className="py-2 text-right tabular-nums">{suggested} {p.unit}</td>
                    <td className="py-2 pl-4">
                      <input
                        name={`qty_${p.itemId}`}
                        aria-label={`${p.name} used`}
                        value={used[p.itemId] ?? String(suggested)}
                        onChange={(e) => setUsed((u) => ({ ...u, [p.itemId]: e.target.value }))}
                        inputMode="numeric"
                        className="w-24 rounded-md border border-slate-300 px-2 py-1.5 text-right"
                      />
                      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                    </td>
                    <td className="py-2 pl-4">
                      <input
                        name={`waste_${p.itemId}`}
                        aria-label={`${p.name} damaged`}
                        defaultValue="0"
                        inputMode="numeric"
                        className="w-20 rounded-md border border-slate-300 px-2 py-1.5 text-right"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <TextInput
          label="Scrap / wastage note"
          name="scrapNote"
          state={state}
          placeholder="e.g. 12 packets' worth of broken murukku sold as scrap"
        />
        <FormError state={state} />
        <SubmitButton>Complete run</SubmitButton>
      </ActionForm>
    </Card>
  );
}

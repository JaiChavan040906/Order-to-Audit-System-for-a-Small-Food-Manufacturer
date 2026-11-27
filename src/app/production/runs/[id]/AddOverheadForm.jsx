"use client";

import { useActionState, useRef, useEffect } from "react";
import { Plus } from "lucide-react";
import { ActionForm, FormError } from "@/components/form";

export default function AddOverheadForm({ action }) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef(null);

  // Clear the amount after a successful add so the next one starts blank.
  useEffect(() => {
    if (state?.ok) formRef.current?.querySelector("form")?.reset();
  }, [state]);

  return (
    <div ref={formRef}>
      <p className="mb-2 text-sm font-medium">Add an overhead to this run</p>
      <ActionForm formAction={formAction} pending={pending} className="space-y-2">
        <div className="flex gap-2">
          <select name="kind" aria-label="Overhead type" defaultValue="LABOUR" className="rounded-lg border border-slate-300 px-2 py-2 text-sm">
            <option value="LABOUR">Labour</option>
            <option value="POWER_FUEL">Gas / power</option>
            <option value="PACKING">Packing</option>
            <option value="OTHER">Other</option>
          </select>
          <input name="amount" aria-label="Amount in rupees" placeholder="₹ amount" inputMode="decimal" required
            className="w-28 rounded-lg border border-slate-300 px-2.5 py-2 text-right text-sm" />
        </div>
        <div className="flex gap-2">
          <input name="description" aria-label="Note" placeholder="Note (optional), e.g. 3 workers x 8 h"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
          <button type="submit" disabled={pending}
            className="flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50">
            <Plus size={16} aria-hidden /> Add
          </button>
        </div>
        <FormError state={state} />
        {state?.fieldErrors?.amount && <p className="text-xs text-red-600">{state.fieldErrors.amount}</p>}
      </ActionForm>
    </div>
  );
}

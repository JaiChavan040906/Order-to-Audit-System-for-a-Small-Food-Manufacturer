"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { ActionForm, FormError } from "@/components/form";
import { addMonthlyOverhead } from "./actions";

export default function MonthlyOverheadForm({ defaultMonth }) {
  const [state, formAction, pending] = useActionState(addMonthlyOverhead, null);
  const err = state?.fieldErrors ?? {};
  return (
    <ActionForm formAction={formAction} pending={pending} className="space-y-2">
      <p className="text-sm font-medium">Add a monthly overhead</p>
      <div className="flex flex-wrap gap-2">
        <input type="month" name="month" defaultValue={defaultMonth} aria-label="Month" required
          className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
        <select name="kind" aria-label="Type" defaultValue="OTHER" className="rounded-lg border border-slate-300 px-2 py-2 text-sm">
          <option value="OTHER">Other</option>
          <option value="LABOUR">Labour</option>
          <option value="POWER_FUEL">Gas / power</option>
          <option value="PACKING">Packing</option>
        </select>
        <input name="description" aria-label="What it is" placeholder="e.g. Factory rent" required
          className="min-w-40 flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
        <input name="amount" aria-label="Amount in rupees" placeholder="₹ amount" inputMode="decimal" required
          className="w-28 rounded-lg border border-slate-300 px-2.5 py-2 text-right text-sm" />
        <button type="submit" disabled={pending}
          className="flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50">
          <Plus size={16} aria-hidden /> Add
        </button>
      </div>
      {Object.values(err).map((m) => <p key={m} className="text-xs text-red-600">{m}</p>)}
      <FormError state={state} />
    </ActionForm>
  );
}

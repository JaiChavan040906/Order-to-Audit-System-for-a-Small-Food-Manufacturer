"use client";

import { useActionState } from "react";
import { Truck } from "lucide-react";
import { ActionForm, FormError, TextInput } from "@/components/form";

export default function DispatchForm({ action, today, minDate }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <p className="text-sm text-emerald-700">Dispatched. Finished stock has been reduced.</p>;

  return (
    <ActionForm formAction={formAction} pending={pending} className="space-y-3">
      <p className="text-sm text-slate-500">Recording dispatch takes the packets out of finished stock.</p>
      <TextInput label="Dispatch date" name="date" type="date" state={state} defaultValue={today} min={minDate} max={today} required />
      <TextInput label="Vehicle number" name="vehicleNo" state={state} placeholder="TN 45 AB 1234" autoCapitalize="characters" />
      <TextInput label="Note" name="note" state={state} placeholder="Optional" />
      <FormError state={state} />
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
      >
        <Truck size={17} aria-hidden /> {pending ? "Recording…" : "Record dispatch"}
      </button>
    </ActionForm>
  );
}

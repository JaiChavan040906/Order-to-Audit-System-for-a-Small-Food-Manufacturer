"use client";

// Small "cancel with a reason" form, reused for any document that can be
// cancelled (purchases now, invoices and production runs later).
import { useActionState } from "react";
import { ActionForm, FormError } from "@/components/form";

export default function CancelForm({ action, label = "Cancel" }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <p className="text-sm text-emerald-700">Done.</p>;

  return (
    <ActionForm formAction={formAction} pending={pending} className="space-y-2">
      <input
        name="reason"
        aria-label="Reason for cancelling"
        placeholder="Reason (required)"
        required
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
      />
      <FormError state={state} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {pending ? "Cancelling…" : label}
      </button>
    </ActionForm>
  );
}

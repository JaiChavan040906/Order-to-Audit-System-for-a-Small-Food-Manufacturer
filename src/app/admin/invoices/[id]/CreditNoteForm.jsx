"use client";

import { useActionState, useState } from "react";
import { FileX2 } from "lucide-react";
import { ActionForm, FormError } from "@/components/form";

export default function CreditNoteForm({ action, dispatched }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [open, setOpen] = useState(false);
  if (state?.ok) return <p className="text-sm text-emerald-700">Credit note issued. The invoice is cancelled.</p>;

  if (!open) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-slate-500">
          Issues a credit note for the full amount (same taxable value and GST). The invoice stays on record, marked cancelled.
        </p>
        <button type="button" onClick={() => setOpen(true)} className="w-full rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
          Cancel this invoice…
        </button>
      </div>
    );
  }

  return (
    <ActionForm formAction={formAction} pending={pending} className="space-y-3">
      <input name="reason" required placeholder="Reason, e.g. wrong customer, goods rejected" aria-label="Reason for the credit note"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      {dispatched && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="goodsReturned" defaultChecked className="mt-0.5" />
          <span>The goods came back: return them to finished stock</span>
        </label>
      )}
      <FormError state={state} />
      <button type="submit" disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50">
        <FileX2 size={17} aria-hidden /> {pending ? "Issuing…" : "Issue credit note"}
      </button>
    </ActionForm>
  );
}

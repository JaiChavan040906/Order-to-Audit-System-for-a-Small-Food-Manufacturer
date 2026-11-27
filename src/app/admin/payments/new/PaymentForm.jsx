"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";
import { allocateOldestFirst } from "@/lib/receivables";
import { parseScaled } from "@/lib/decimal";
import { formatINR } from "@/lib/money";
import { recordPayment } from "../actions";

const MODES = [
  { value: "UPI", label: "UPI" },
  { value: "BANK", label: "Bank transfer (NEFT/RTGS/IMPS)" },
  { value: "CASH", label: "Cash" },
  { value: "CHEQUE", label: "Cheque" },
];

// open = { customerId: [{ id, number, date, outstanding }] }
export default function PaymentForm({ customers, open, today, initialCustomerId }) {
  const [state, formAction, pending] = useActionState(recordPayment, null);
  const [customerId, setCustomerId] = useState(String(initialCustomerId));
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("UPI");

  const invoices = open[customerId] ?? [];
  const owed = invoices.reduce((s, i) => s + i.outstanding, 0);
  let paisa = null;
  try {
    paisa = amount ? parseScaled(amount, 100) : null;
  } catch {
    paisa = null;
  }
  const preview = paisa ? allocateOldestFirst(paisa, invoices) : null;
  const allocatedTo = Object.fromEntries((preview?.allocations ?? []).map((a) => [a.invoiceId, a.amount]));

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <ActionForm formAction={formAction} pending={pending} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <SelectInput
              label="Customer"
              name="customerId"
              state={state}
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              options={[{ value: "", label: "Choose a customer" }, ...customers.map((c) => ({ value: c.id, label: c.name }))]}
              hint={customerId ? `Owes ${formatINR(owed)} on ${invoices.length} unpaid invoice${invoices.length === 1 ? "" : "s"}` : undefined}
            />
          </div>
          <TextInput label="Amount received (₹)" name="amount" state={state} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
          <TextInput label="Date received" name="date" type="date" state={state} defaultValue={today} max={today} required />
          <SelectInput label="Paid by" name="mode" state={state} value={mode} onChange={(e) => setMode(e.target.value)} options={MODES} />
          <TextInput
            label={mode === "CHEQUE" ? "Cheque number" : mode === "CASH" ? "Receipt book no. (optional)" : "UTR / transaction no."}
            name="reference"
            state={state}
            required={mode !== "CASH"}
          />
          <div className="sm:col-span-2"><TextInput label="Notes" name="notes" state={state} /></div>
          <div className="space-y-3 sm:col-span-2">
            <FormError state={state} />
            <div className="flex gap-2">
              <SubmitButton>Record payment</SubmitButton>
              <ButtonLink href="/admin/payments" variant="secondary">Cancel</ButtonLink>
            </div>
          </div>
        </ActionForm>
      </Card>

      <Card title="This payment will pay" subtitle="Oldest unpaid invoice first">
        {!customerId && <p className="text-sm text-slate-500">Choose a customer to see their unpaid invoices.</p>}
        {customerId && !invoices.length && <p className="text-sm text-slate-500">No unpaid invoices. The whole amount will be kept as an advance.</p>}
        <ul className="space-y-2">
          {invoices.map((i) => {
            const paying = allocatedTo[i.id] ?? 0;
            const after = i.outstanding - paying;
            return (
              <li key={i.id} className={`rounded-xl border p-3 text-sm ${paying ? "border-brand-600 bg-brand-50" : "border-slate-200"}`}>
                <div className="flex justify-between"><span className="font-mono text-xs">{i.number}</span><span className="text-xs text-slate-500">{i.date}</span></div>
                <div className="mt-1 flex justify-between"><span className="text-slate-500">Unpaid</span><span className="tabular-nums">{formatINR(i.outstanding)}</span></div>
                {paying > 0 && (
                  <>
                    <div className="flex justify-between text-brand-800"><span>This payment</span><span className="tabular-nums">−{formatINR(paying)}</span></div>
                    <div className="flex justify-between font-semibold"><span>Still owed</span><span className="tabular-nums">{formatINR(after)}</span></div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {preview?.unallocated > 0 && (
          <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">
            {formatINR(preview.unallocated)} more than is owed: kept on account as an advance for the next invoice.
          </p>
        )}
      </Card>
    </div>
  );
}

"use client";

// The admin's decision on an order: approve (all, or what is in stock plus a
// back-order), reject with a reason, or (once approved) raise the GST invoice.
import { useActionState, useState } from "react";
import { CheckCircle2, ReceiptText, Scissors, XCircle } from "lucide-react";
import { ActionForm, FormError } from "@/components/form";
import { Card } from "@/components/ui";
import { approveOrder, createInvoice, rejectOrder } from "../../actions";

function Button({ pending, children, tone = "primary", icon: Icon, ...props }) {
  const styles = {
    primary: "bg-brand-700 text-white hover:bg-brand-800",
    amber: "bg-amber-500 text-white hover:bg-amber-600",
    danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  };
  return (
    <button
      type="submit"
      disabled={pending}
      className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50 ${styles[tone]}`}
      {...props}
    >
      {Icon && <Icon size={17} aria-hidden />}
      {children}
    </button>
  );
}

export default function OrderDecision({ orderId, status, covered }) {
  const [approveState, approveFull, approvingFull] = useActionState(approveOrder.bind(null, orderId, "full"), null);
  const [partialState, approvePartial, approvingPartial] = useActionState(approveOrder.bind(null, orderId, "partial"), null);
  const [rejectState, reject, rejecting] = useActionState(rejectOrder.bind(null, orderId), null);
  const [invoiceState, invoice, invoicing] = useActionState(createInvoice.bind(null, orderId), null);
  const [showReject, setShowReject] = useState(false);

  if (status === "APPROVED") {
    return (
      <Card title="Next step" subtitle="The order is approved and its packets are reserved.">
        <ActionForm formAction={invoice} pending={invoicing}>
          <Button pending={invoicing} icon={ReceiptText}>{invoicing ? "Creating…" : "Raise GST invoice"}</Button>
        </ActionForm>
        <FormError state={invoiceState} />
      </Card>
    );
  }

  return (
    <Card title="Decision">
      <div className="space-y-3">
        {covered ? (
          <ActionForm formAction={approveFull} pending={approvingFull}>
            <Button pending={approvingFull} icon={CheckCircle2}>{approvingFull ? "Approving…" : "Approve order"}</Button>
          </ActionForm>
        ) : (
          <>
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
              Stock does not cover this order. You can approve what is in stock now and keep the rest as a back-order,
              wait for production, or reject it.
            </p>
            <ActionForm formAction={approvePartial} pending={approvingPartial}>
              <Button pending={approvingPartial} tone="amber" icon={Scissors}>
                {approvingPartial ? "Approving…" : "Approve available, back-order the rest"}
              </Button>
            </ActionForm>
          </>
        )}
        <FormError state={approveState} />
        <FormError state={partialState} />
        {approveState?.ok && <p className="text-sm text-emerald-700">{approveState.message}</p>}
        {partialState?.ok && <p className="text-sm text-emerald-700">{partialState.message}</p>}

        {!showReject ? (
          <button type="button" onClick={() => setShowReject(true)} className="w-full rounded-xl px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
            Reject order…
          </button>
        ) : (
          <ActionForm formAction={reject} pending={rejecting} className="space-y-2 rounded-xl border border-red-100 p-3">
            <input name="reason" required placeholder="Reason (the salesman will see it)" aria-label="Reason for rejecting"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <Button pending={rejecting} tone="danger" icon={XCircle}>{rejecting ? "Rejecting…" : "Reject order"}</Button>
            <FormError state={rejectState} />
          </ActionForm>
        )}
      </div>
    </Card>
  );
}

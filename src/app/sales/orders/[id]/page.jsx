import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { formatDate } from "@/lib/dates";
import { stateName } from "@/lib/gst";
import { ORDER_STATUS, ORDER_STEPS } from "@/lib/orderStatus";
import { Badge, ButtonLink, Card } from "@/components/ui";

export const metadata = { title: "Order | Salesman" };

export default async function OrderPage({ params }) {
  const session = await getSession();
  const { id } = await params;
  const order = await db.salesOrder.findUnique({
    where: { id: Number(id) || 0 },
    include: {
      customer: true,
      salesman: { select: { name: true } },
      lines: { include: { item: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
    },
  });
  // A salesman can only see his own orders.
  if (!order || (session.role === "SALESMAN" && order.salesmanId !== session.userId)) notFound();

  const stepIndex = ORDER_STEPS.indexOf(order.status);
  const stopped = order.status === "REJECTED" || order.status === "CANCELLED";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card>
        <div className="mb-2 flex items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold">{order.customer.name}</h1>
            <p className="text-xs text-slate-500">
              {order.number} · {formatDate(order.orderedAt)} · {stateName(order.customer.stateCode)}
            </p>
          </div>
          <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
        </div>

        {/* Status timeline */}
        {!stopped && (
          <ol className="mb-3 flex gap-1 text-[11px]">
            {ORDER_STEPS.map((s, i) => (
              <li key={s} className={`flex-1 rounded px-1 py-1 text-center ${i <= stepIndex ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-400"}`}>
                {ORDER_STATUS[s].label}
              </li>
            ))}
          </ol>
        )}
        {order.decisionNote && (
          <p className={`mb-3 rounded-md px-3 py-2 text-sm ${stopped ? "bg-red-50 text-red-800" : "bg-slate-50"}`}>
            Factory note: {order.decisionNote}
          </p>
        )}

        <ul className="divide-y divide-slate-100 text-sm">
          {order.lines.map((l) => (
            <li key={l.id} className="flex justify-between py-2">
              <span>
                {l.item.name}
                <span className="block text-xs text-slate-500">
                  {formatQty(l.item, l.qty)}
                  {l.unitCode === "CTN" && ` (${formatQty(l.item, l.qty, "CTN")})`} × {formatINR(l.ratePaisa)}
                </span>
              </span>
              <span>{formatINR(l.taxablePaisa)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-sm">
          <div className="flex justify-between"><span>Taxable value</span><span>{formatINR(order.taxablePaisa)}</span></div>
          {order.interState ? (
            <div className="flex justify-between"><span>IGST</span><span>{formatINR(order.igstPaisa)}</span></div>
          ) : (
            <>
              <div className="flex justify-between"><span>CGST</span><span>{formatINR(order.cgstPaisa)}</span></div>
              <div className="flex justify-between"><span>SGST</span><span>{formatINR(order.sgstPaisa)}</span></div>
            </>
          )}
          <div className="flex justify-between font-semibold"><span>Total</span><span>{formatINR(order.totalPaisa)}</span></div>
        </div>
        {order.notes && <p className="mt-2 text-sm text-slate-600">Note: {order.notes}</p>}
        <p className="mt-2 text-xs text-slate-500">
          Taken by {order.salesman.name}{order.sentOffline ? ", saved offline and sent later" : ""}. Received {formatDate(order.createdAt)}.
        </p>
      </Card>
      <ButtonLink href="/sales" variant="secondary">Back to my orders</ButtonLink>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, Factory } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatINR, paisaToRupees, bpToPercent } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { formatDate } from "@/lib/dates";
import { stateName } from "@/lib/gst";
import { ORDER_STATUS, ORDER_STEPS } from "@/lib/orderStatus";
import { checkOrderStock } from "@/lib/salesDesk";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import OrderLinesEditor from "./OrderLinesEditor";
import OrderDecision from "./OrderDecision";

export const metadata = { title: "Order | Sales" };

export default async function OrderReviewPage({ params }) {
  const session = await getSession();
  const { id } = await params;
  const order = await db.salesOrder.findUnique({
    where: { id: Number(id) || 0 },
    include: {
      customer: true,
      salesman: { select: { name: true } },
      decidedBy: { select: { name: true } },
      backOrderOf: { select: { id: true, number: true } },
      backOrders: { select: { id: true, number: true, status: true } },
      invoice: { select: { id: true, number: true } },
      lines: { include: { item: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
    },
  });
  if (!order) notFound();

  const editable = canEdit(session.role, "sales");
  const submitted = order.status === "SUBMITTED";
  const check = submitted || order.status === "APPROVED" ? await checkOrderStock(db, order) : null;
  const checkByLine = Object.fromEntries((check?.lines ?? []).map((c) => [c.lineId, c]));
  const stepIndex = ORDER_STEPS.indexOf(order.status);

  return (
    <>
      <PageHeader
        title={`Order ${order.number}`}
        subtitle={`${order.customer.name} · taken by ${order.salesman.name} on ${formatDate(order.orderedAt)}${order.sentOffline ? " (sent from offline)" : ""}`}
      >
        <Badge tone={ORDER_STATUS[order.status].tone} dot>{ORDER_STATUS[order.status].label}</Badge>
        <ButtonLink href="/admin/orders" variant="secondary">All orders</ButtonLink>
      </PageHeader>

      {order.status !== "REJECTED" && order.status !== "CANCELLED" && (
        <ol className="mb-6 grid grid-cols-4 gap-2 text-xs font-medium">
          {ORDER_STEPS.map((s, i) => (
            <li key={s} className={`rounded-xl px-3 py-2 text-center ${i <= stepIndex ? "bg-brand-700 text-white" : "bg-white text-slate-400 shadow-card"}`}>
              {i + 1}. {ORDER_STATUS[s].label}
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Order lines" subtitle={submitted && editable ? "Check quantities and prices; change them if needed before approving." : undefined}>
            {submitted && editable ? (
              <OrderLinesEditor
                orderId={order.id}
                interState={order.interState}
                lines={order.lines.map((l) => ({
                  id: l.id, name: l.item.name, qty: String(l.qty), rate: paisaToRupees(l.ratePaisa),
                  listRate: paisaToRupees(l.item.sellingPricePaisa ?? l.ratePaisa), gstRateBp: l.gstRateBp,
                }))}
              />
            ) : (
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-2.5">Product</th><th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Rate</th><th className="px-3 py-2.5 text-right">GST</th>
                      <th className="px-5 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="px-5 py-3 font-medium">{l.item.name}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatQty(l.item, l.qty)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatINR(l.ratePaisa)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{bpToPercent(l.gstRateBp)}%</td>
                        <td className="px-5 py-3 text-right tabular-nums">{formatINR(l.taxablePaisa)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Taxable value</span><span className="tabular-nums">{formatINR(order.taxablePaisa)}</span></div>
              {order.interState ? (
                <div className="flex justify-between"><span className="text-slate-500">IGST</span><span className="tabular-nums">{formatINR(order.igstPaisa)}</span></div>
              ) : (
                <>
                  <div className="flex justify-between"><span className="text-slate-500">CGST</span><span className="tabular-nums">{formatINR(order.cgstPaisa)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">SGST</span><span className="tabular-nums">{formatINR(order.sgstPaisa)}</span></div>
                </>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-bold"><span>Total</span><span className="tabular-nums">{formatINR(order.totalPaisa)}</span></div>
            </div>
          </Card>

          {check && (
            <Card title="Finished stock check" subtitle="On hand, minus packets already promised to other approved orders">
              <ul className="space-y-3">
                {order.lines.map((l) => {
                  const c = checkByLine[l.id];
                  return (
                    <li key={l.id} className={`rounded-xl border p-4 ${c.covered ? "border-emerald-200 bg-emerald-50/50" : "border-red-200 bg-red-50/60"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-semibold">
                          {c.covered ? <CheckCircle2 size={18} className="text-good" aria-hidden /> : <AlertTriangle size={18} className="text-critical" aria-hidden />}
                          {l.item.name}: {c.covered ? "stock covers this order" : `short by ${formatQty(l.item, c.shortage)}`}
                        </span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                        <div><dt className="text-xs text-slate-500">On hand</dt><dd className="font-semibold tabular-nums">{formatQty(l.item, c.onHand)}</dd></div>
                        <div><dt className="text-xs text-slate-500">Promised to others</dt><dd className="font-semibold tabular-nums">{formatQty(l.item, c.reserved)}</dd></div>
                        <div><dt className="text-xs text-slate-500">Available</dt><dd className="font-semibold tabular-nums">{formatQty(l.item, c.available)}</dd></div>
                        <div><dt className="text-xs text-slate-500">This order</dt><dd className="font-semibold tabular-nums">{formatQty(l.item, c.requested)}</dd></div>
                      </dl>
                      {!c.covered && c.batches != null && (
                        <p className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                          <Factory size={16} className="text-slate-500" aria-hidden />
                          To cover it, make <strong>{c.batches} batch{c.batches > 1 ? "es" : ""}</strong> of {c.bomName}.{" "}
                          <Link href="/production/runs/new" className="font-medium text-brand-800 underline">Start a run</Link>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-xs text-slate-500">Name</dt><dd className="font-medium">{order.customer.name}</dd></div>
              <div><dt className="text-xs text-slate-500">GSTIN</dt><dd className="font-mono text-xs">{order.customer.gstin ?? "Unregistered"}</dd></div>
              <div>
                <dt className="text-xs text-slate-500">Place of supply</dt>
                <dd>{stateName(order.customer.stateCode)} <Badge tone={order.interState ? "blue" : "green"}>{order.interState ? "IGST" : "CGST + SGST"}</Badge></dd>
              </div>
              {order.notes && <div><dt className="text-xs text-slate-500">Salesman&apos;s note</dt><dd>{order.notes}</dd></div>}
              {order.backOrderOf && <div><dt className="text-xs text-slate-500">Back-order of</dt><dd><Link className="underline" href={`/admin/orders/${order.backOrderOf.id}`}>{order.backOrderOf.number}</Link></dd></div>}
              {order.backOrders.map((b) => (
                <div key={b.id}><dt className="text-xs text-slate-500">Back-order</dt><dd><Link className="underline" href={`/admin/orders/${b.id}`}>{b.number}</Link> ({ORDER_STATUS[b.status].label})</dd></div>
              ))}
            </dl>
          </Card>

          {order.decisionNote && (
            <Card title="Decision">
              <p className="text-sm">{order.decisionNote}</p>
              {order.decidedBy && <p className="mt-1 text-xs text-slate-500">By {order.decidedBy.name} on {formatDate(order.decidedAt)}</p>}
            </Card>
          )}

          {editable && (submitted || order.status === "APPROVED") && (
            <OrderDecision orderId={order.id} status={order.status} covered={check?.covered ?? true} />
          )}

          {order.invoice && (
            <Card title="Invoice">
              <ButtonLink href={`/admin/invoices/${order.invoice.id}`} icon="invoice">{order.invoice.number}</ButtonLink>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

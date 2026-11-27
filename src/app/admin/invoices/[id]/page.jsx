import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { bpToPercent, formatINR } from "@/lib/money";
import { formatDate, toDateInput } from "@/lib/dates";
import { stateName } from "@/lib/gst";
import { amountInWords } from "@/lib/words";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { cancelInvoice, dispatchInvoice } from "../../actions";
import { paymentStatus } from "@/lib/receivables";
import CreditNoteForm from "./CreditNoteForm";
import { loadCompany, loadInvoice } from "../data";
import DispatchForm from "./DispatchForm";
import ShareButtons from "./ShareButtons";

export const metadata = { title: "Invoice | Sales" };

export default async function InvoicePage({ params }) {
  const session = await getSession();
  const { id } = await params;
  const [invoice, company] = await Promise.all([loadInvoice({ id: Number(id) || 0 }), loadCompany()]);
  if (!invoice) notFound();

  // Absolute link for the customer's copy (works on whatever address the app is served from).
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const shareUrl = `${origin}/i/${invoice.shareToken}`;
  const tax = invoice.cgstPaisa + invoice.sgstPaisa + invoice.igstPaisa;
  const paid = invoice.allocations.reduce((s, a) => s + a.amountPaisa, 0);
  const pay = paymentStatus(invoice.totalPaisa, paid);
  const PAY_BADGE = { PAID: ["green", "Paid"], PART_PAID: ["amber", "Part paid"], UNPAID: ["red", "Unpaid"] };
  const editable = canEdit(session.role, "sales");

  return (
    <>
      <PageHeader title={`Invoice ${invoice.number}`} subtitle={`${invoice.customerName} · ${formatDate(invoice.date)} · order ${invoice.order.number}`}>
        {invoice.status === "CANCELLED" ? <Badge tone="red" dot>Cancelled</Badge>
          : invoice.dispatchedAt ? <Badge tone="slate" dot>Dispatched</Badge> : <Badge tone="amber" dot>To dispatch</Badge>}
        <ButtonLink href={`/admin/invoices/${invoice.id}/pdf?download=1`} variant="secondary" icon="reports">Download PDF</ButtonLink>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* The invoice, laid out like the printed copy */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card xl:col-span-2">
          <div className="h-1.5 bg-brand-800" />
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap justify-between gap-6">
              <div>
                <p className="text-lg font-bold text-brand-800">{company.name}</p>
                <p className="mt-1 max-w-xs text-sm text-slate-500">{company.address}</p>
                <p className="mt-1 text-xs text-slate-500">GSTIN <span className="font-mono">{company.gstin}</span> · {stateName(company.stateCode)} ({company.stateCode})</p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold tracking-tight">TAX INVOICE</p>
                <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm">
                  <dt className="text-slate-500">Invoice no.</dt><dd className="font-semibold">{invoice.number}</dd>
                  <dt className="text-slate-500">Date</dt><dd className="font-semibold">{formatDate(invoice.date)}</dd>
                  <dt className="text-slate-500">Place of supply</dt><dd className="font-semibold">{stateName(invoice.customerStateCode)} ({invoice.customerStateCode})</dd>
                </dl>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-between gap-4 rounded-xl bg-slate-50 p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bill to</p>
                <p className="mt-1 font-semibold">{invoice.customerName}</p>
                <p className="text-sm text-slate-500">{invoice.customerAddress}</p>
              </div>
              <div className="text-right text-sm">
                <p>GSTIN <span className="font-mono">{invoice.customerGstin ?? "Unregistered"}</span></p>
                <p className="text-slate-500">{invoice.interState ? "Inter-state supply: IGST" : "Intra-state supply: CGST + SGST"}</p>
              </div>
            </div>

            <div className="-mx-6 mt-6 overflow-x-auto sm:-mx-8">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-2.5 sm:px-8">Description</th><th className="px-3 py-2.5">HSN</th>
                    <th className="px-3 py-2.5 text-right">Qty</th><th className="px-3 py-2.5 text-right">Rate</th>
                    <th className="px-3 py-2.5 text-right">Taxable</th><th className="px-3 py-2.5 text-right">GST</th>
                    <th className="px-6 py-2.5 text-right sm:px-8">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="px-6 py-3 font-medium sm:px-8">{l.description}</td>
                      <td className="px-3 py-3 font-mono text-xs">{l.hsnCode}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{l.qty} PKT</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatINR(l.ratePaisa)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatINR(l.taxablePaisa)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{bpToPercent(l.gstRateBp)}%</td>
                      <td className="px-6 py-3 text-right font-medium tabular-nums sm:px-8">{formatINR(l.taxablePaisa + l.cgstPaisa + l.sgstPaisa + l.igstPaisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Amount in words</p>
                <p className="mt-1 text-sm font-semibold">{amountInWords(invoice.totalPaisa)}</p>
              </div>
              <dl className="w-64 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Taxable value</dt><dd className="tabular-nums">{formatINR(invoice.taxablePaisa)}</dd></div>
                {invoice.interState ? (
                  <div className="flex justify-between"><dt className="text-slate-500">IGST</dt><dd className="tabular-nums">{formatINR(invoice.igstPaisa)}</dd></div>
                ) : (
                  <>
                    <div className="flex justify-between"><dt className="text-slate-500">CGST</dt><dd className="tabular-nums">{formatINR(invoice.cgstPaisa)}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">SGST</dt><dd className="tabular-nums">{formatINR(invoice.sgstPaisa)}</dd></div>
                  </>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(invoice.totalPaisa)}</dd></div>
              </dl>
            </div>
          </div>
        </section>

        <div className="space-y-6">
          {invoice.status === "POSTED" ? (
            <Card title="Payment" action={<Badge tone={PAY_BADGE[pay][0]} dot>{PAY_BADGE[pay][1]}</Badge>}>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Invoice total</dt><dd className="tabular-nums">{formatINR(invoice.totalPaisa)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Received</dt><dd className="tabular-nums">{formatINR(paid)}</dd></div>
                <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-bold"><dt>Outstanding</dt><dd className="tabular-nums">{formatINR(invoice.totalPaisa - paid)}</dd></div>
              </dl>
              {invoice.allocations.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-slate-600">
                  {invoice.allocations.map((a) => (
                    <li key={a.id} className="flex justify-between">
                      <Link href={`/admin/payments#pay-${a.payment.id}`} className="font-mono hover:underline">{a.payment.number} · {formatDate(a.payment.date)}</Link>
                      <span className="tabular-nums">{formatINR(a.amountPaisa)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {editable && pay !== "PAID" && (
                <div className="mt-4"><ButtonLink href={`/admin/payments/new?customerId=${invoice.customerId}`} icon="wallet">Record payment</ButtonLink></div>
              )}
            </Card>
          ) : (
            <Card title={`Cancelled by credit note ${invoice.creditNote?.number ?? ""}`} className="border-red-200">
              <div id="credit-note" className="space-y-1.5 text-sm">
                <p>{invoice.creditNote?.reason}</p>
                <p className="text-slate-500">
                  {formatDate(invoice.creditNote?.date)} by {invoice.creditNote?.createdBy.name}. Credit {formatINR(invoice.creditNote?.totalPaisa ?? 0)}
                  {" "}(taxable {formatINR(invoice.creditNote?.taxablePaisa ?? 0)} + GST {formatINR(tax)}).
                </p>
                <p className="text-slate-500">
                  {invoice.creditNote?.goodsReturned ? "The goods came back and were returned to stock." : invoice.dispatchedAt ? "The goods were not returned to stock." : "Nothing had been dispatched; the reserved packets were released."}
                  {" "}Any payment against it became an advance for the customer&apos;s other invoices.
                </p>
              </div>
            </Card>
          )}

          <Card title="Send to customer" subtitle="The link opens the PDF; it works without signing in.">
            <ShareButtons
              shareUrl={shareUrl}
              phone={invoice.customer.phone}
              email={invoice.customer.email}
              number={invoice.number}
              customer={invoice.customerName}
              company={company.name}
              total={formatINR(invoice.totalPaisa)}
            />
          </Card>

          <Card title="Dispatch">
            {invoice.dispatchedAt ? (
              <dl className="space-y-2 text-sm">
                <div><dt className="text-xs text-slate-500">Dispatched on</dt><dd className="font-medium">{formatDate(invoice.dispatchDate)}</dd></div>
                {invoice.vehicleNo && <div><dt className="text-xs text-slate-500">Vehicle</dt><dd className="font-medium">{invoice.vehicleNo}</dd></div>}
                {invoice.dispatchNote && <div><dt className="text-xs text-slate-500">Note</dt><dd>{invoice.dispatchNote}</dd></div>}
                <div><dt className="text-xs text-slate-500">Recorded by</dt><dd>{invoice.dispatchedBy?.name}</dd></div>
                <p className="pt-1 text-xs text-slate-500">
                  Finished stock was reduced by this dispatch.{" "}
                  {invoice.lines.map((l) => <Link key={l.id} className="underline" href={`/stock/ledger/${l.itemId}`}>See the ledger</Link>)}
                </p>
              </dl>
            ) : canEdit(session.role, "sales") && invoice.status === "POSTED" ? (
              <DispatchForm action={dispatchInvoice.bind(null, invoice.id)} today={toDateInput()} minDate={toDateInput(invoice.date)} />
            ) : (
              <p className="text-sm text-slate-500">Not dispatched yet.</p>
            )}
          </Card>

          <Card title="Record">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Raised by</dt><dd>{invoice.createdBy.name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Order</dt><dd><Link className="underline" href={`/admin/orders/${invoice.order.id}`}>{invoice.order.number}</Link></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">GST in this invoice</dt><dd className="tabular-nums">{formatINR(tax)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">Invoices are never deleted or edited. A wrong invoice is cancelled with a credit note for the full amount.</p>
          </Card>

          {editable && invoice.status === "POSTED" && (
            <Card title="Cancel with a credit note">
              <CreditNoteForm action={cancelInvoice.bind(null, invoice.id)} dispatched={Boolean(invoice.dispatchedAt)} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

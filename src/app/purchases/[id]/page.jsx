import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatINR, bpToPercent } from "@/lib/money";
import { formatScaled } from "@/lib/decimal";
import { factorFor, formatQty } from "@/lib/units";
import { stateName } from "@/lib/gst";
import { formatDate } from "@/lib/dates";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";
import { cancelPurchase } from "../actions";
import CancelForm from "@/components/CancelForm";

export const metadata = { title: "Purchase | Purchases" };

export default async function PurchasePage({ params }) {
  const session = await getSession();
  const { id } = await params;
  const purchase = await db.purchase.findUnique({
    where: { id: Number(id) || 0 },
    include: {
      supplier: true,
      createdBy: { select: { name: true } },
      cancelledBy: { select: { name: true } },
      lines: { include: { item: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
    },
  });
  if (!purchase) notFound();

  const movements = await db.stockMovement.findMany({
    where: { sourceType: "PURCHASE", sourceId: purchase.id },
    include: { item: { include: { extraUnits: true } } },
    orderBy: { id: "asc" },
  });
  const cancelled = purchase.status === "CANCELLED";

  return (
    <>
      <PageHeader title={`Purchase ${purchase.number}`}>
        {cancelled ? <Badge tone="red">CANCELLED</Badge> : <Badge tone="green">POSTED</Badge>}
        <ButtonLink href="/purchases" variant="secondary">Back to register</ButtonLink>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <dl className="mb-4 grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
            <dt className="text-slate-500">Supplier</dt>
            <dd>{purchase.supplier.name} {purchase.supplier.gstin && <span className="font-mono text-xs">({purchase.supplier.gstin})</span>}</dd>
            <dt className="text-slate-500">State</dt>
            <dd>{stateName(purchase.supplier.stateCode)}: {purchase.interState ? "IGST" : "CGST + SGST"}</dd>
            <dt className="text-slate-500">Supplier bill</dt>
            <dd>{purchase.supplierInvoiceNo} dated {formatDate(purchase.supplierInvoiceDate)}</dd>
            <dt className="text-slate-500">Received on</dt>
            <dd>{formatDate(purchase.date)}</dd>
            <dt className="text-slate-500">Entered by</dt>
            <dd>{purchase.createdBy.name} on {formatDate(purchase.createdAt)}</dd>
            {purchase.notes && (<><dt className="text-slate-500">Notes</dt><dd>{purchase.notes}</dd></>)}
          </dl>
          <Table
            columns={[
              { key: "item", label: "Item", render: (l) => `${l.item.name}${l.item.hsnCode ? ` (HSN ${l.item.hsnCode})` : ""}` },
              { key: "qty", label: "Qty", align: "right", render: (l) => `${formatScaled(l.qty, factorFor(l.item, l.unitCode))} ${l.unitCode}` },
              { key: "rate", label: "Rate", align: "right", render: (l) => `${formatINR(l.ratePaisa)}/${l.unitCode}` },
              { key: "taxable", label: "Taxable", align: "right", render: (l) => formatINR(l.taxablePaisa) },
              { key: "gst", label: "GST", align: "right", render: (l) => `${bpToPercent(l.gstRateBp)}% = ${formatINR(l.cgstPaisa + l.sgstPaisa + l.igstPaisa)}` },
              { key: "total", label: "Total", align: "right", render: (l) => formatINR(l.taxablePaisa + l.cgstPaisa + l.sgstPaisa + l.igstPaisa) },
            ]}
            rows={purchase.lines}
          />
          <div className="ml-auto mt-3 max-w-xs space-y-1 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between"><span>Taxable value</span><span>{formatINR(purchase.taxablePaisa)}</span></div>
            {purchase.interState ? (
              <div className="flex justify-between"><span>IGST</span><span>{formatINR(purchase.igstPaisa)}</span></div>
            ) : (
              <>
                <div className="flex justify-between"><span>CGST</span><span>{formatINR(purchase.cgstPaisa)}</span></div>
                <div className="flex justify-between"><span>SGST</span><span>{formatINR(purchase.sgstPaisa)}</span></div>
              </>
            )}
            <div className="flex justify-between font-semibold"><span>Bill total</span><span>{formatINR(purchase.totalPaisa)}</span></div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 font-semibold">Stock movements</h2>
            <ul className="space-y-1 text-sm">
              {movements.map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <Link className="text-emerald-800 underline" href={`/stock/ledger/${m.itemId}`}>{m.item.name}</Link>
                  <span className={m.qty > 0 ? "text-emerald-700" : "text-red-700"}>
                    {m.qty > 0 ? "+" : "−"}{formatQty(m.item, Math.abs(m.qty))}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {cancelled && (
            <Card>
              <h2 className="mb-1 font-semibold text-red-700">Cancelled</h2>
              <p className="text-sm">
                By {purchase.cancelledBy?.name} on {formatDate(purchase.cancelledAt)}: {purchase.cancelReason}
              </p>
            </Card>
          )}

          {!cancelled && canEdit(session.role, "purchaseCancel") && (
            <Card>
              <h2 className="mb-1 font-semibold">Cancel this purchase</h2>
              <p className="mb-2 text-xs text-slate-500">
                The purchase stays on record, marked cancelled, and its stock is taken back out.
              </p>
              <CancelForm action={cancelPurchase.bind(null, purchase.id)} label="Cancel purchase" />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

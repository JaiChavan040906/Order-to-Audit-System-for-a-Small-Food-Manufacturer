"use client";

// The salesman's order screen, built for a phone and for speed:
//   1. tap a customer   2. type quantities (or tap + / -)   3. tap Send.
// Works offline: if the order cannot be sent it is saved on the phone and
// OfflineSync sends it later.
import { useState } from "react";
import { CheckCircle2, CloudOff, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lineAmounts, documentTotals } from "@/lib/billing";
import { parseScaled } from "@/lib/decimal";
import { formatINR } from "@/lib/money";
import { enqueue, newClientRef, sendOrder } from "@/lib/orderQueue";

function packetsFor(product, line) {
  try {
    const qty = parseScaled(line?.qty || "0", 1);
    return line?.unit === "CTN" ? qty * product.cartonSize : qty;
  } catch {
    return null; // not a whole number
  }
}

export default function OrderForm({ userId, customers, products, companyState }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(customers.length === 1 ? customers[0].id : null);
  const [lines, setLines] = useState({}); // productId -> { qty: "150", unit: "PKT" }
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null); // { kind: "sent"|"queued"|"error", ... }

  const customer = customers.find((c) => c.id === customerId);
  const interState = customer ? customer.stateCode !== companyState : false;

  const priced = products
    .map((p) => {
      const packets = packetsFor(p, lines[p.id]);
      if (!packets) return null;
      return { product: p, packets, ...lineAmounts({ qty: packets, factor: 1, ratePaisa: p.ratePaisa, gstRateBp: p.gstRateBp, interState }) };
    })
    .filter(Boolean);
  const totals = documentTotals(priced);
  const invalid = products.some((p) => lines[p.id]?.qty && packetsFor(p, lines[p.id]) === null);

  function setLine(id, changes) {
    setLines((prev) => ({ ...prev, [id]: { unit: "PKT", qty: "", ...prev[id], ...changes } }));
  }

  // + / - buttons: change the typed quantity by one (in the chosen unit).
  function step(product, delta) {
    const now = Math.max(0, (parseInt(lines[product.id]?.qty || "0", 10) || 0) + delta);
    setLine(product.id, { qty: now ? String(now) : "" });
  }

  async function submit() {
    if (!customer || !priced.length || invalid) return;
    const payload = {
      clientRef: newClientRef(),
      customerId: customer.id,
      customerName: customer.name, // only for showing the queue on the phone
      orderedAt: new Date().toISOString(),
      notes: notes.trim() || null,
      lines: priced.map((l) => ({ itemId: l.product.id, qty: lines[l.product.id].qty, unit: lines[l.product.id].unit })),
      estimateTotalPaisa: totals.total,
    };
    setSending(true);
    const res = await sendOrder(fetch, payload);
    setSending(false);

    if (res.status === "sent") {
      setResult({ kind: "sent", order: res.order });
      router.refresh();
    } else if (res.status === "rejected") {
      setResult({ kind: "error", message: res.error });
      return;
    } else {
      // offline, server down or signed out: keep it on the phone
      enqueue(localStorage, userId, payload);
      setResult({ kind: "queued", signedOut: res.status === "signedOut" });
    }
    setLines({});
    setNotes("");
  }

  if (result?.kind === "sent" || result?.kind === "queued") {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200/70 bg-white p-6 text-center shadow-card">
        {result.kind === "sent" ? (
          <>
            <CheckCircle2 size={56} className="mx-auto text-good" aria-hidden />
            <p className="text-lg font-semibold">Order {result.order.number} sent</p>
            <p className="text-sm text-slate-600">Total {formatINR(result.order.totalPaisa)}. The factory will verify it.</p>
          </>
        ) : (
          <>
            <CloudOff size={56} className="mx-auto text-amber-500" aria-hidden />
            <p className="text-lg font-semibold">Saved on this phone</p>
            <p className="text-sm text-slate-600">
              {result.signedOut
                ? "Your sign-in has expired. Sign in again and the order will be sent."
                : "No network right now. It will be sent automatically when you are back online."}
            </p>
          </>
        )}
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setResult(null)}
            className="rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white shadow-sm"
          >
            Next order
          </button>
          <Link href="/sales" className="rounded-xl border border-slate-200 px-5 py-3 font-semibold shadow-card">My orders</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md pb-32">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">New order</h1>

      {/* 1. Customer */}
      <section className="mb-4">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">1 · Customer</h2>
        {!customers.length && <p className="text-sm text-slate-500">No customers are assigned to you yet.</p>}
        <div className="grid gap-2">
          {customers.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCustomerId(c.id)}
              aria-pressed={c.id === customerId}
              className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left shadow-card transition ${c.id === customerId ? "border-brand-600 bg-brand-50 ring-2 ring-brand-600" : "border-slate-200 bg-white"}`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${c.id === customerId ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"}`} aria-hidden>
                {c.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
              </span>
              <span className="min-w-0 flex-1">
              <span className="block font-semibold">{c.name}</span>
              <span className="text-xs text-slate-500">
                {c.type === "RETAILER" ? "Retailer" : "Distributor"} · {c.place}
              </span>
              </span>
              {c.id === customerId && <CheckCircle2 size={20} className="shrink-0 text-brand-700" aria-hidden />}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Products */}
      <section className="mb-4">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">2 · Products</h2>
        <div className="space-y-2">
          {products.map((p) => {
            const line = lines[p.id] ?? { qty: "", unit: "PKT" };
            const packets = packetsFor(p, line);
            return (
              <div key={p.id} className={`rounded-2xl border bg-white p-3.5 shadow-card ${packets ? "border-brand-600" : "border-slate-200"}`}>
                <div className="mb-2 flex justify-between gap-2">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-sm text-slate-600">{formatINR(p.ratePaisa)}/packet</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => step(p, -1)} aria-label={`Less ${p.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 active:bg-slate-100"><Minus size={18} aria-hidden /></button>
                  <input
                    aria-label={`${p.name} quantity`}
                    value={line.qty}
                    onChange={(e) => setLine(p.id, { qty: e.target.value.trim() })}
                    inputMode="numeric"
                    placeholder="0"
                    className="h-11 w-20 rounded-xl border border-slate-300 text-center text-lg font-semibold"
                  />
                  <button type="button" onClick={() => step(p, 1)} aria-label={`More ${p.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 active:bg-slate-100"><Plus size={18} aria-hidden /></button>
                  {p.cartonSize && (
                    <div className="flex w-full overflow-hidden rounded-xl border border-slate-200 text-sm min-[400px]:ml-auto min-[400px]:w-auto" role="group" aria-label="Unit">
                      {["PKT", "CTN"].map((u) => (
                        <button key={u} type="button" onClick={() => setLine(p.id, { unit: u })} aria-pressed={line.unit === u}
                          className={`flex-1 px-3 py-2 font-medium ${line.unit === u ? "bg-brand-700 text-white" : "bg-white text-slate-600"}`}>
                          {u === "PKT" ? "Packets" : "Cartons"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {line.qty && (
                  <p className={`mt-1 text-xs ${packets === null ? "text-red-600" : "text-slate-500"}`}>
                    {packets === null ? "Whole numbers only" : `${packets} packets${line.unit === "CTN" ? ` (1 carton = ${p.cartonSize})` : ""}`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mb-4">
        <label htmlFor="notes" className="mb-1 block text-sm font-medium text-slate-600">Note for the factory (optional)</label>
        <input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5" placeholder="e.g. deliver before Friday" />
      </section>

      {result?.kind === "error" && (
        <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{result.message}</p>
      )}

      {/* 3. Total and send: stays at the bottom of the phone screen */}
      <div className="fixed inset-x-0 bottom-14 z-20 border-t border-slate-200 bg-white p-3 shadow-lg lg:bottom-0 lg:left-64">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="flex-1 text-sm">
            <p className="text-lg font-bold">{formatINR(totals.total)}</p>
            <p className="text-xs text-slate-500">
              {customer
                ? `${formatINR(totals.taxable)} + ${interState ? "IGST" : "CGST+SGST"} ${formatINR(totals.cgst + totals.sgst + totals.igst)}`
                : "Choose a customer"}
            </p>
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!customer || !priced.length || invalid || sending}
            className="rounded-xl bg-brand-700 px-6 py-3 font-semibold text-white shadow-sm disabled:opacity-40"
          >
            {sending ? "Sending…" : "Send order"}
          </button>
        </div>
      </div>
    </div>
  );
}

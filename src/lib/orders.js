// Creating a sales order from the salesman's phone.
//
// The phone sends: { clientRef, customerId, orderedAt, notes, sentOffline,
//                    lines: [{ itemId, qty: "150", unit: "PKT" }] }
// Prices are NOT taken from the phone: they always come from the price list
// (Item.sellingPricePaisa), so nobody can change a price by editing the app.
import "server-only";
import { db } from "@/lib/db";
import { lineAmounts, documentTotals } from "@/lib/billing";
import { toBase } from "@/lib/units";
import { nextDocNumber } from "@/lib/numbering";
import { writeAudit } from "@/lib/audit";

export class OrderError extends Error {
  constructor(message, fieldErrors) {
    super(message);
    this.fieldErrors = fieldErrors;
  }
}

const CLIENT_REF_RE = /^[A-Za-z0-9-]{8,64}$/;
const MAX_BACKDATE_MS = 7 * 24 * 60 * 60 * 1000; // queued up to a week offline

// When the salesman took the order. Phone clocks can be wrong, so anything
// in the future or more than a week old is replaced by the server time.
function orderedAtFrom(text, now = new Date()) {
  const d = new Date(text);
  if (Number.isNaN(d.getTime())) return now;
  if (d > new Date(now.getTime() + 10 * 60 * 1000)) return now;
  if (now - d > MAX_BACKDATE_MS) return now;
  return d;
}

export async function createOrder(session, payload) {
  if (!payload || typeof payload !== "object") throw new OrderError("Invalid order");
  const { clientRef, customerId, lines = [], notes, sentOffline, orderedAt } = payload;
  if (!CLIENT_REF_RE.test(String(clientRef ?? ""))) throw new OrderError("Invalid order reference");

  // Same order sent again (retry after a network drop): return the first one.
  const existing = await db.salesOrder.findUnique({ where: { clientRef } });
  if (existing) {
    if (existing.salesmanId !== session.userId) throw new OrderError("Invalid order reference");
    return { order: existing, duplicate: true };
  }

  const fieldErrors = {};
  const [customer, company, items] = await Promise.all([
    db.customer.findFirst({ where: { id: Number(customerId) || 0, active: true } }),
    db.company.findUniqueOrThrow({ where: { id: 1 } }),
    db.item.findMany({ where: { type: "FINISHED", active: true }, include: { extraUnits: true } }),
  ]);
  // A salesman may only order for the customers assigned to him.
  if (!customer || customer.salesmanId !== session.userId) fieldErrors.customerId = "Choose one of your customers";
  const interState = customer ? customer.stateCode !== company.stateCode : false;

  const itemById = Object.fromEntries(items.map((i) => [i.id, i]));
  const seen = new Set();
  const priced = [];
  (Array.isArray(lines) ? lines : []).forEach((l, i) => {
    const item = itemById[Number(l?.itemId)];
    const key = `line${i}`;
    if (!item || item.sellingPricePaisa == null) return void (fieldErrors[key] = "Unknown product");
    if (seen.has(item.id)) return void (fieldErrors[key] = `${item.name} is listed twice`);
    seen.add(item.id);
    try {
      const qty = toBase(item, String(l.qty ?? ""), String(l.unit ?? item.displayUnitCode));
      if (qty === 0) return; // product left at zero: not ordered
      priced.push({
        item, qty, unitCode: String(l.unit ?? item.displayUnitCode), ratePaisa: item.sellingPricePaisa,
        gstRateBp: item.gstRateBp,
        ...lineAmounts({ qty, factor: 1, ratePaisa: item.sellingPricePaisa, gstRateBp: item.gstRateBp, interState }),
      });
    } catch (e) {
      fieldErrors[key] = e.message;
    }
  });
  if (!priced.length && !Object.keys(fieldErrors).length) fieldErrors.lines = "Add at least one product";
  if (Object.keys(fieldErrors).length) throw new OrderError("Please check the order", fieldErrors);

  const totals = documentTotals(priced);
  const when = orderedAtFrom(orderedAt);

  try {
    const order = await db.$transaction(async (tx) => {
      const number = await nextDocNumber(tx, "SO", when);
      const created = await tx.salesOrder.create({
        data: {
          number, clientRef, orderedAt: when, customerId: customer.id, salesmanId: session.userId, interState,
          taxablePaisa: totals.taxable, cgstPaisa: totals.cgst, sgstPaisa: totals.sgst, igstPaisa: totals.igst,
          totalPaisa: totals.total, notes: notes ? String(notes).slice(0, 500) : null, sentOffline: Boolean(sentOffline),
          lines: {
            create: priced.map((l) => ({
              itemId: l.item.id, qty: l.qty, unitCode: l.unitCode, ratePaisa: l.ratePaisa, taxablePaisa: l.taxable,
              gstRateBp: l.gstRateBp, cgstPaisa: l.cgst, sgstPaisa: l.sgst, igstPaisa: l.igst,
            })),
          },
        },
      });
      await writeAudit(tx, {
        userId: session.userId, action: "CREATE", entityType: "SalesOrder", entityId: created.id,
        details: { number, customer: customer.code, totalPaisa: totals.total, sentOffline: Boolean(sentOffline) },
      });
      return created;
    });
    return { order, duplicate: false };
  } catch (e) {
    // Two copies of the same order arrived at the same moment.
    if (e?.code === "P2002") {
      const order = await db.salesOrder.findUnique({ where: { clientRef } });
      if (order) return { order, duplicate: true };
    }
    throw e;
  }
}

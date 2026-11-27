// Stock ledger service. The ONLY place that writes StockMovement rows.
// Purchases, production runs, dispatches and adjustments all call
// postMovement() inside their own database transaction.
import "server-only";
import { db } from "@/lib/db";
import { divRound, issueValue, summarize, withRunningBalance } from "@/lib/valuation";
import { formatQty } from "@/lib/units";

export class StockError extends Error {}

// Current balance of one item: SUM of all its movements.
export async function itemBalance(tx, itemId) {
  const agg = await tx.stockMovement.aggregate({
    where: { itemId },
    _sum: { qty: true, valuePaisa: true },
  });
  return { qty: agg._sum.qty ?? 0, valuePaisa: agg._sum.valuePaisa ?? 0 };
}

// Records one stock movement and returns it.
//   qty > 0 (into stock):  give valuePaisa = actual cost (qty x rate).
//                          If omitted, the current average rate is used.
//   qty < 0 (out of stock): value is taken at the weighted average.
//                          Refuses to take out more than the balance.
//   reversal: true          an exact undo of an earlier receipt (cancelling a
//                          purchase): takes out valuePaisa as given, so the
//                          ledger returns to where it was before.
export async function postMovement(tx, m) {
  if (!Number.isInteger(m.qty) || m.qty === 0) throw new StockError("Quantity must be a non-zero whole number");

  // Lock this item's row until the transaction ends, so two people posting
  // the same item at once cannot both read the same old balance.
  await tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${m.itemId} FOR UPDATE`;

  const item = await tx.item.findUniqueOrThrow({ where: { id: m.itemId }, include: { extraUnits: true } });
  const balance = await itemBalance(tx, m.itemId);

  let valuePaisa;
  if (m.qty < 0) {
    const out = -m.qty;
    if (out > balance.qty) {
      throw new StockError(
        `Not enough ${item.name}: need ${formatQty(item, out)}, only ${formatQty(item, balance.qty)} in stock`
      );
    }
    if (m.reversal) {
      if (m.valuePaisa == null || m.valuePaisa > 0) throw new StockError("A reversal needs a negative value");
      // Never leave negative value behind if the price has moved since.
      valuePaisa = out === balance.qty ? -balance.valuePaisa : Math.max(m.valuePaisa, -balance.valuePaisa);
    } else {
      valuePaisa = -issueValue(balance.qty, balance.valuePaisa, out);
    }
  } else if (m.valuePaisa != null) {
    valuePaisa = m.valuePaisa;
  } else if (balance.qty > 0) {
    // e.g. an adjustment that finds extra stock: value it at today's average
    valuePaisa = divRound(balance.valuePaisa * m.qty, balance.qty);
  } else {
    throw new StockError(`${item.name} has no stock to take an average rate from; enter a rate`);
  }

  return tx.stockMovement.create({
    data: {
      itemId: m.itemId,
      date: m.date,
      qty: m.qty,
      valuePaisa,
      sourceType: m.sourceType,
      sourceId: m.sourceId ?? null,
      sourceRef: m.sourceRef,
      note: m.note ?? null,
      createdById: m.userId ?? null,
    },
  });
}

// Stock summary for a period, one row per item:
// opening + receipts - issues +/- adjustments = closing (with value).
export async function stockSummary({ fromDate, toDateExclusive, types }) {
  const items = await db.item.findMany({
    where: types ? { type: { in: types } } : undefined,
    include: { extraUnits: true },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  const ids = items.map((i) => i.id);

  const [before, inRange] = await Promise.all([
    db.stockMovement.groupBy({
      by: ["itemId"],
      where: { itemId: { in: ids }, date: { lt: fromDate } },
      _sum: { qty: true, valuePaisa: true },
    }),
    db.stockMovement.groupBy({
      by: ["itemId", "sourceType"],
      where: { itemId: { in: ids }, date: { gte: fromDate, lt: toDateExclusive } },
      _sum: { qty: true, valuePaisa: true },
    }),
  ]);

  const flat = (rows) => rows.map((r) => ({ ...r, qty: r._sum.qty ?? 0, valuePaisa: r._sum.valuePaisa ?? 0 }));
  return summarize(items, flat(before), flat(inRange));
}

// Every movement of one item in a period, with the running balance.
export async function itemLedger(itemId, { fromDate, toDateExclusive }) {
  const item = await db.item.findUnique({ where: { id: itemId }, include: { extraUnits: true } });
  if (!item) return null;

  const [opening, movements] = await Promise.all([
    db.stockMovement.aggregate({
      where: { itemId, date: { lt: fromDate } },
      _sum: { qty: true, valuePaisa: true },
    }),
    db.stockMovement.findMany({
      where: { itemId, date: { gte: fromDate, lt: toDateExclusive } },
      include: { createdBy: { select: { name: true } } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
  ]);

  const openingQty = opening._sum.qty ?? 0;
  const openingValue = opening._sum.valuePaisa ?? 0;
  return {
    item,
    openingQty,
    openingValue,
    rows: withRunningBalance(openingQty, openingValue, movements),
  };
}

// Link from a ledger row to its source document (filled in as modules land).
export function sourceHref(m) {
  switch (m.sourceType) {
    case "ADJUSTMENT":
      return `/stock/adjustments#adj-${m.sourceId}`;
    case "PURCHASE":
      return `/purchases/${m.sourceId}`;
    case "SALE_DISPATCH":
      return `/admin/invoices/${m.sourceId}`;
    case "SALE_RETURN":
      return `/admin/credit-notes/${m.sourceId}`;
    case "PRODUCTION_ISSUE":
    case "PRODUCTION_OUTPUT":
      return `/production/runs/${m.sourceId}`;
    default:
      return null;
  }
}

// Stock figures the sales desk needs before approving an order.
import "server-only";
import { stockCheck, batchesToCover } from "@/lib/stockCheck";

// Statuses where packets are promised to a customer but still in the godown.
export const RESERVING = ["APPROVED", "INVOICED"];

// On-hand finished stock for the given items: SUM of the ledger.
export async function onHandFor(tx, itemIds) {
  const rows = await tx.stockMovement.groupBy({
    by: ["itemId"],
    where: { itemId: { in: itemIds } },
    _sum: { qty: true },
  });
  return Object.fromEntries(rows.map((r) => [r.itemId, r._sum.qty ?? 0]));
}

// Packets promised to other orders (approved or invoiced, not dispatched).
export async function reservedFor(tx, itemIds, excludeOrderId = 0) {
  const rows = await tx.salesOrderLine.groupBy({
    by: ["itemId"],
    where: { itemId: { in: itemIds }, order: { status: { in: RESERVING }, id: { not: excludeOrderId } } },
    _sum: { qty: true },
  });
  return Object.fromEntries(rows.map((r) => [r.itemId, r._sum.qty ?? 0]));
}

// Stock check for every line of an order, plus how many batches would cover
// any shortage (from the product's active BOM).
export async function checkOrderStock(tx, order) {
  const itemIds = order.lines.map((l) => l.itemId);
  const [onHand, reserved, boms] = await Promise.all([
    onHandFor(tx, itemIds),
    reservedFor(tx, itemIds, order.id),
    tx.bom.findMany({ where: { outputItemId: { in: itemIds }, active: true } }),
  ]);
  const bomByItem = Object.fromEntries(boms.map((b) => [b.outputItemId, b]));
  const lines = order.lines.map((l) => {
    const check = stockCheck({ onHand: onHand[l.itemId] ?? 0, reserved: reserved[l.itemId] ?? 0, requested: l.qty });
    const bom = bomByItem[l.itemId];
    return {
      ...check,
      lineId: l.id,
      itemId: l.itemId,
      batches: bom ? batchesToCover(check.shortage, bom.batchOutputQty) : null,
      bomName: bom?.name ?? null,
    };
  });
  return { lines, covered: lines.every((l) => l.covered) };
}

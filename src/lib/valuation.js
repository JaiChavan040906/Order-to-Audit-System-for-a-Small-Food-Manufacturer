// Pure stock maths: weighted average valuation, period summaries and
// running balances. No database here, so every rule can be unit tested.
//
// Valuation method: WEIGHTED AVERAGE COST (perpetual).
//   * A receipt adds its actual cost (qty x purchase rate).
//   * An issue takes value at the current average: balanceValue / balanceQty.
//   * Issuing the whole balance takes the whole remaining value, so no
//     stray paisa are ever left behind by rounding.
// Example (benchmark flour): 100 kg @ Rs 42 + 60 kg @ Rs 45
//   = 160 kg worth Rs 6,900 -> average Rs 43.125/kg -> 40 kg issued = Rs 1,725.

// Round a / b to the nearest whole number, half away from zero. BigInt keeps
// large products (value x qty) exact.
export function divRound(a, b) {
  const A = BigInt(a);
  const B = BigInt(b);
  if (B === 0n) throw new Error("division by zero");
  const negative = (A < 0n) !== (B < 0n);
  const absA = A < 0n ? -A : A;
  const absB = B < 0n ? -B : B;
  const q = (absA * 2n + absB) / (absB * 2n);
  return Number(negative ? -q : q);
}

// Value (paisa, positive) of taking `qty` base units out of a balance.
export function issueValue(balanceQty, balanceValue, qty) {
  if (qty <= 0) throw new Error("issue quantity must be positive");
  if (qty > balanceQty) throw new Error("cannot issue more than the balance");
  if (qty === balanceQty) return balanceValue;
  return divRound(balanceValue * qty, balanceQty);
}

// Average cost in paisa per `factor` base units (e.g. per kg = 1000 g).
export function averageRate(balanceQty, balanceValue, factor = 1) {
  if (balanceQty <= 0) return null;
  return divRound(balanceValue * factor, balanceQty);
}

// How each movement type is reported in a stock summary.
export const MOVEMENT_GROUP = {
  OPENING: "opening",
  PURCHASE: "receipts",
  PRODUCTION_OUTPUT: "receipts",
  SALE_RETURN: "receipts",
  PRODUCTION_ISSUE: "issues",
  SALE_DISPATCH: "issues",
  ADJUSTMENT: "adjustments",
};

export const MOVEMENT_LABEL = {
  OPENING: "Opening balance",
  PURCHASE: "Purchase",
  PRODUCTION_ISSUE: "Issued to production",
  PRODUCTION_OUTPUT: "Produced",
  SALE_DISPATCH: "Dispatched (sale)",
  SALE_RETURN: "Sales return",
  ADJUSTMENT: "Adjustment",
};

// Builds one summary row per item for a period:
//   opening + receipts - issues +/- adjustments = closing
// before:  [{ itemId, qty, valuePaisa }] totals of movements BEFORE the period
// inRange: [{ itemId, sourceType, qty, valuePaisa }] totals inside the period
// OPENING movements inside the period count as opening, not as receipts.
export function summarize(items, before, inRange) {
  const rows = new Map(
    items.map((item) => [
      item.id,
      { item, opening: 0, openingValue: 0, receipts: 0, issues: 0, adjustments: 0, closing: 0, closingValue: 0 },
    ])
  );

  for (const b of before) {
    const row = rows.get(b.itemId);
    if (!row) continue;
    row.opening += b.qty;
    row.openingValue += b.valuePaisa;
  }
  for (const m of inRange) {
    const row = rows.get(m.itemId);
    if (!row) continue;
    const group = MOVEMENT_GROUP[m.sourceType];
    if (group === "opening") {
      row.opening += m.qty;
      row.openingValue += m.valuePaisa;
    } else if (group === "issues") {
      row.issues += -m.qty; // issues are stored negative; report as positive
    } else {
      row[group] += m.qty;
    }
    row.closingValue += group === "opening" ? 0 : m.valuePaisa;
  }

  for (const row of rows.values()) {
    row.closing = row.opening + row.receipts - row.issues + row.adjustments;
    row.closingValue += row.openingValue;
  }
  return [...rows.values()];
}

// Adds a running balance to ledger rows (already sorted by date, id).
export function withRunningBalance(openingQty, openingValue, movements) {
  let qty = openingQty;
  let value = openingValue;
  return movements.map((m) => {
    qty += m.qty;
    value += m.valuePaisa;
    return { ...m, balanceQty: qty, balanceValue: value };
  });
}

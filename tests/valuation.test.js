import { describe, expect, it } from "vitest";
import { averageRate, divRound, issueValue, summarize, withRunningBalance } from "@/lib/valuation";

describe("weighted average valuation", () => {
  it("values the benchmark flour issue at the average rate", () => {
    // Opening 100 kg @ Rs 42, purchase 60 kg @ Rs 45 (grams and paisa)
    const qty = 100000 + 60000;
    const value = 100 * 4200 + 60 * 4500; // Rs 6,900
    expect(value).toBe(690000);
    expect(averageRate(qty, value, 1000)).toBe(4313); // Rs 43.125/kg, shown rounded
    expect(issueValue(qty, value, 40000)).toBe(172500); // 40 kg = Rs 1,725 exactly
    // What remains: 120 kg worth Rs 5,175
    expect(qty - 40000).toBe(120000);
    expect(value - 172500).toBe(517500);
  });

  it("takes the whole remaining value when the whole balance is issued", () => {
    // 3 units worth 100 paisa: two issues of 1 and then the last 1
    let q = 3;
    let v = 100;
    const first = issueValue(q, v, 1); // 33
    q -= 1; v -= first;
    const second = issueValue(q, v, 1); // 34 (67/2 rounded)
    q -= 1; v -= second;
    const last = issueValue(q, v, 1);
    expect(first + second + last).toBe(100);
    expect(v - last).toBe(0);
  });

  it("refuses to issue more than the balance", () => {
    expect(() => issueValue(100, 500, 101)).toThrow();
    expect(() => issueValue(100, 500, 0)).toThrow();
  });

  it("rounds half away from zero", () => {
    expect(divRound(5, 2)).toBe(3);
    expect(divRound(-5, 2)).toBe(-3);
    expect(divRound(4, 3)).toBe(1);
  });
});

describe("stock summary", () => {
  const flour = { id: 1, name: "Flour" };
  const pouch = { id: 2, name: "Pouch" };

  it("follows opening + receipts - issues +/- adjustments = closing", () => {
    const rows = summarize(
      [flour, pouch],
      [], // nothing before the period
      [
        { itemId: 1, sourceType: "OPENING", qty: 100000, valuePaisa: 420000 },
        { itemId: 1, sourceType: "PURCHASE", qty: 60000, valuePaisa: 270000 },
        { itemId: 1, sourceType: "PRODUCTION_ISSUE", qty: -40000, valuePaisa: -172500 },
        { itemId: 2, sourceType: "OPENING", qty: 500, valuePaisa: 125000 },
        { itemId: 2, sourceType: "PRODUCTION_ISSUE", qty: -194, valuePaisa: -48500 },
        { itemId: 2, sourceType: "ADJUSTMENT", qty: -6, valuePaisa: -1500 },
      ]
    );
    const [f, p] = rows;
    expect(f).toMatchObject({ opening: 100000, receipts: 60000, issues: 40000, adjustments: 0, closing: 120000, closingValue: 517500 });
    expect(p).toMatchObject({ opening: 500, receipts: 0, issues: 194, adjustments: -6, closing: 300 });
  });

  it("uses movements before the period as the opening balance", () => {
    const [f] = summarize(
      [flour],
      [{ itemId: 1, qty: 120000, valuePaisa: 517500 }],
      [{ itemId: 1, sourceType: "PRODUCTION_ISSUE", qty: -40000, valuePaisa: -172500 }]
    );
    expect(f).toMatchObject({ opening: 120000, openingValue: 517500, issues: 40000, closing: 80000, closingValue: 345000 });
  });
});

describe("ledger running balance", () => {
  it("adds each movement to the balance", () => {
    const rows = withRunningBalance(100000, 420000, [
      { qty: 60000, valuePaisa: 270000 },
      { qty: -40000, valuePaisa: -172500 },
    ]);
    expect(rows.map((r) => r.balanceQty)).toEqual([160000, 120000]);
    expect(rows.map((r) => r.balanceValue)).toEqual([690000, 517500]);
  });
});

import { describe, expect, it } from "vitest";
import { lineAmounts, documentTotals } from "@/lib/billing";

describe("bill lines", () => {
  it("benchmark step 1: 60 kg flour at Rs 45/kg = Rs 2,700", () => {
    const line = lineAmounts({ qty: 60000, factor: 1000, ratePaisa: 4500, gstRateBp: 0, interState: false });
    expect(line).toEqual({ taxable: 270000, cgst: 0, sgst: 0, igst: 0, total: 270000 });
  });

  it("benchmark invoice: 150 packets at Rs 50 + 5% GST in Tamil Nadu = Rs 7,875", () => {
    const line = lineAmounts({ qty: 150, factor: 1, ratePaisa: 5000, gstRateBp: 500, interState: false });
    expect(line).toEqual({ taxable: 750000, cgst: 18750, sgst: 18750, igst: 0, total: 787500 });
  });

  it("prices per kg work for gram quantities (1.2 kg spice at Rs 200/kg)", () => {
    expect(lineAmounts({ qty: 1200, factor: 1000, ratePaisa: 20000, gstRateBp: 500, interState: true }))
      .toEqual({ taxable: 24000, cgst: 0, sgst: 0, igst: 1200, total: 25200 });
  });

  it("adds up a document", () => {
    const t = documentTotals([
      { taxable: 100, cgst: 3, sgst: 3, igst: 0, total: 106 },
      { taxable: 200, cgst: 9, sgst: 9, igst: 0, total: 218 },
    ]);
    expect(t).toEqual({ taxable: 300, cgst: 12, sgst: 12, igst: 0, total: 324 });
  });
});

import { describe, expect, it } from "vitest";
import { splitGst, fyLabel, formatDocNumber } from "@/lib/gst";

describe("GST split by place of supply", () => {
  it("charges CGST + SGST inside Tamil Nadu (benchmark Retailer A)", () => {
    expect(splitGst(750000, 500, false)).toEqual({ cgst: 18750, sgst: 18750, igst: 0 });
  });

  it("charges IGST to another state (benchmark Distributor B, 120 packets)", () => {
    expect(splitGst(600000, 500, true)).toEqual({ cgst: 0, sgst: 0, igst: 30000 });
  });

  it("charges nothing at 0% (flour purchase)", () => {
    expect(splitGst(270000, 0, false)).toEqual({ cgst: 0, sgst: 0, igst: 0 });
  });

  it("rounds each half to the paisa", () => {
    // 18% of Rs 0.05 = 0.9 paisa: CGST 9% = 0.45 -> 0, IGST 0.9 -> 1
    expect(splitGst(5, 1800, false)).toEqual({ cgst: 0, sgst: 0, igst: 0 });
    expect(splitGst(5, 1800, true)).toEqual({ cgst: 0, sgst: 0, igst: 1 });
    // 18% of Rs 1.01 = 18.18 paisa: halves 9.09 -> 9 each
    expect(splitGst(101, 1800, false)).toEqual({ cgst: 9, sgst: 9, igst: 0 });
  });
});

describe("financial year numbering", () => {
  it("runs April to March", () => {
    expect(fyLabel("2026-04-01")).toBe("2026-27");
    expect(fyLabel("2026-11-27")).toBe("2026-27");
    expect(fyLabel("2027-03-31")).toBe("2026-27");
    expect(fyLabel("2027-04-01")).toBe("2027-28");
    expect(fyLabel("2099-06-01")).toBe("2099-00");
  });

  it("formats document numbers", () => {
    expect(formatDocNumber("PUR", "2026-27", 1)).toBe("PUR/2026-27/0001");
    expect(formatDocNumber("INV", "2026-27", 125)).toBe("INV/2026-27/0125");
  });
});

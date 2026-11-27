import { describe, expect, it } from "vitest";
import { rupeesToPaisa, paisaToRupees, formatINR, percentOf, percentToBp } from "@/lib/money";
import { gstinProblem } from "@/lib/gst";

describe("money", () => {
  it("parses and prints rupees as whole paisa", () => {
    expect(rupeesToPaisa("45")).toBe(4500);
    expect(rupeesToPaisa("187.50")).toBe(18750);
    expect(rupeesToPaisa("2.5")).toBe(250);
    expect(paisaToRupees(787500)).toBe("7875.00");
    expect(() => rupeesToPaisa("1.005")).toThrow();
  });

  it("uses Indian digit grouping", () => {
    expect(formatINR(787500)).toBe("₹7,875.00");
    expect(formatINR(1234567890)).toBe("₹1,23,45,678.90");
    expect(formatINR(-387500)).toBe("-₹3,875.00");
  });

  it("calculates GST on the benchmark invoice exactly", () => {
    const taxable = 150 * rupeesToPaisa("50"); // 150 packets x Rs 50
    expect(taxable).toBe(750000);
    expect(percentOf(taxable, percentToBp("2.5"))).toBe(18750); // CGST Rs 187.50
    expect(percentOf(taxable, percentToBp("5"))).toBe(37500); // IGST Rs 375.00
  });

  it("rounds half a paisa up", () => {
    expect(percentOf(1, 5000)).toBe(1); // 0.5 paisa -> 1
    expect(percentOf(1, 4900)).toBe(0);
  });
});

describe("GSTIN check", () => {
  it("accepts a well-formed GSTIN for the right state", () => {
    expect(gstinProblem("33AABCS1234K1Z5", "33")).toBeNull();
    expect(gstinProblem("", "33")).toBeNull();
  });

  it("rejects bad format or wrong state", () => {
    expect(gstinProblem("33ABC", "33")).toMatch(/GSTIN/);
    expect(gstinProblem("29AABCD5678L1Z2", "33")).toMatch(/state code/);
  });
});

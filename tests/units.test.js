import { describe, expect, it } from "vitest";
import { parseScaled, formatScaled } from "@/lib/decimal";
import { toBase, formatQty, unitsForItem, qtyInUnit } from "@/lib/units";

const flour = { baseUnitCode: "G", displayUnitCode: "KG", extraUnits: [] };
const oil = { baseUnitCode: "ML", displayUnitCode: "L", extraUnits: [] };
const murukku = {
  baseUnitCode: "PKT",
  displayUnitCode: "PKT",
  extraUnits: [{ unitCode: "CTN", factor: 20 }],
};

describe("parseScaled / formatScaled", () => {
  it("converts decimals exactly, without floating point errors", () => {
    expect(parseScaled("10.5", 1000)).toBe(10500);
    expect(parseScaled("1.2", 1000)).toBe(1200);
    expect(parseScaled("0.1", 1000) + parseScaled("0.2", 1000)).toBe(parseScaled("0.3", 1000));
    expect(parseScaled("45", 100)).toBe(4500);
  });

  it("rejects bad input and too many decimals", () => {
    expect(() => parseScaled("abc", 1000)).toThrow();
    expect(() => parseScaled("-1", 1000)).toThrow();
    expect(() => parseScaled("1.2345", 1000)).toThrow(/decimal places/);
    expect(() => parseScaled("1.5", 1)).toThrow(/decimal places/);
  });

  it("formats back to text", () => {
    expect(formatScaled(19500, 1000)).toBe("19.5");
    expect(formatScaled(120000, 1000)).toBe("120");
    expect(formatScaled(4500, 100, 2)).toBe("45.00");
    expect(formatScaled(-250, 100)).toBe("-2.5");
    expect(formatScaled(306, 1)).toBe("306");
  });
});

describe("unit conversion for items", () => {
  it("converts kg and litres to grams and millilitres", () => {
    expect(toBase(flour, "40", "KG")).toBe(40000);
    expect(toBase(flour, "500", "G")).toBe(500);
    expect(toBase(oil, "10.5", "L")).toBe(10500);
  });

  it("converts cartons to packets using the item's own carton size", () => {
    expect(toBase(murukku, "9", "CTN")).toBe(180);
    expect(toBase(murukku, "150", "PKT")).toBe(150);
  });

  it("refuses units of the wrong kind", () => {
    expect(() => toBase(flour, "1", "L")).toThrow();
    expect(() => toBase(oil, "1", "KG")).toThrow();
    expect(() => toBase(flour, "1", "CTN")).toThrow();
  });

  it("lists the allowed units", () => {
    expect(unitsForItem(flour).map((u) => u.code)).toEqual(["G", "KG"]);
    expect(unitsForItem(murukku).map((u) => u.code)).toEqual(["PCS", "PKT", "CTN"]);
  });

  it("formats quantities for display and for inputs", () => {
    expect(formatQty(flour, 120000)).toBe("120 KG");
    expect(formatQty(oil, 19500)).toBe("19.5 L");
    expect(formatQty(murukku, 188, "CTN")).toBe("9 CTN + 8 PKT");
    expect(formatQty(murukku, 180, "CTN")).toBe("9 CTN");
    expect(qtyInUnit(flour, 1200)).toBe("1.2");
  });
});

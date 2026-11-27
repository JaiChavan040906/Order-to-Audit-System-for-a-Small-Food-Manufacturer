import { describe, expect, it } from "vitest";
import { gstSummary, salesRegister, B2CL_LIMIT_PAISA } from "@/lib/gstReturns";

const murukku = (qty, interState) => {
  const taxable = qty * 5000;
  const half = Math.floor((taxable * 500 + 10000) / 20000);
  const full = Math.floor((taxable * 500 + 5000) / 10000);
  return {
    itemId: 6, description: "Murukku 200 g", hsnCode: "21069099", qty, taxable, gstRateBp: 500,
    cgst: interState ? 0 : half, sgst: interState ? 0 : half, igst: interState ? full : 0,
  };
};

// Benchmark invoice to Retailer A (Tamil Nadu, registered).
const invA = {
  id: 1, number: "INV/2026-27/0001", dateText: "2026-11-27", customerId: 1, customerName: "Retailer A",
  customerGstin: "33AAACR1234A1Z5", customerStateCode: "33", interState: false, status: "POSTED",
  totalPaisa: 787500, lines: [murukku(150, false)],
};
// If Distributor B (Karnataka) were invoiced for the 88 packets in stock.
const invB = {
  id: 2, number: "INV/2026-27/0002", dateText: "2026-11-28", customerId: 2, customerName: "Distributor B",
  customerGstin: "29AAACD5678B1Z3", customerStateCode: "29", interState: true, status: "POSTED",
  totalPaisa: 462000, lines: [murukku(88, true)],
};

describe("sales register", () => {
  it("lists the benchmark invoice and totals it", () => {
    const r = salesRegister([invA], []);
    expect(r.rows).toHaveLength(1);
    expect(r.totals).toMatchObject({ taxable: 750000, cgst: 18750, sgst: 18750, igst: 0, total: 787500, qty: 150 });
    expect(r.byCustomer[0]).toMatchObject({ label: "Retailer A", invoices: 1, qty: 150, total: 787500 });
    expect(r.byProduct[0]).toMatchObject({ label: "Murukku 200 g", qty: 150, taxable: 750000 });
  });

  it("subtracts credit notes", () => {
    const cn = { number: "CN/2026-27/0001", dateText: "2026-11-29", invoiceNumber: invA.number, customerId: 1, customerName: "Retailer A",
      customerGstin: invA.customerGstin, customerStateCode: "33", interState: false, totalPaisa: 787500, lines: invA.lines };
    const r = salesRegister([invA], [cn]);
    expect(r.rows).toHaveLength(2);
    expect(r.totals).toMatchObject({ taxable: 0, cgst: 0, sgst: 0, total: 0, qty: 0 });
    expect(r.byCustomer[0].invoices).toBe(1);
  });
});

describe("GST summary", () => {
  const purchases = [{ taxable: 270000, cgst: 0, sgst: 0, igst: 0 }, { taxable: 25000, cgst: 2250, sgst: 2250, igst: 0 }];
  const s = gstSummary([invA, invB], [], purchases);

  it("puts registered customers in B2B, with place of supply", () => {
    expect(s.b2b).toHaveLength(2);
    expect(s.b2b[0]).toMatchObject({ number: "INV/2026-27/0001", placeOfSupply: "33", rateBp: 500, taxable: 750000, cgst: 18750, sgst: 18750, igst: 0 });
    expect(s.b2b[1]).toMatchObject({ placeOfSupply: "29", taxable: 440000, igst: 22000, cgst: 0 });
  });

  it("builds the HSN summary", () => {
    expect(s.hsn).toEqual([
      { hsnCode: "21069099", description: "Murukku 200 g", rateBp: 500, qty: 238, taxable: 1190000, cgst: 18750, sgst: 18750, igst: 22000 },
    ]);
  });

  it("totals GSTR-3B 3.1(a) and nets input tax credit", () => {
    expect(s.gstr3b.outward).toEqual({ taxable: 1190000, cgst: 18750, sgst: 18750, igst: 22000 });
    expect(s.gstr3b.itc).toEqual({ taxable: 295000, cgst: 2250, sgst: 2250, igst: 0 });
    expect(s.gstr3b.net).toEqual({ igst: 22000, cgst: 16500, sgst: 16500 });
  });

  it("sends unregistered sales to B2CS, or B2CL when inter-state above Rs 1 lakh", () => {
    const small = { ...invA, number: "X1", customerGstin: null };
    const bigInter = { ...invB, number: "X2", customerGstin: null, totalPaisa: B2CL_LIMIT_PAISA + 1, lines: [murukku(1905, true)] };
    const r = gstSummary([small, bigInter], []);
    expect(r.b2b).toHaveLength(0);
    expect(r.b2cl.map((x) => x.number)).toEqual(["X2"]);
    expect(r.b2cs).toEqual([{ placeOfSupply: "33", rateBp: 500, interState: false, taxable: 750000, cgst: 18750, sgst: 18750, igst: 0 }]);
  });

  it("nets a credit note out of 3.1(a) and HSN", () => {
    const cn = { number: "CN/2026-27/0001", dateText: "2026-11-29", invoiceNumber: invA.number, customerName: "Retailer A",
      customerGstin: invA.customerGstin, customerStateCode: "33", totalPaisa: 787500, lines: invA.lines };
    const r = gstSummary([invA], [cn]);
    expect(r.creditNotes[0]).toMatchObject({ registered: true, taxable: 750000, cgst: 18750 });
    expect(r.gstr3b.outward).toEqual({ taxable: 0, cgst: 0, sgst: 0, igst: 0 });
    expect(r.hsn[0]).toMatchObject({ qty: 0, taxable: 0 });
  });
});

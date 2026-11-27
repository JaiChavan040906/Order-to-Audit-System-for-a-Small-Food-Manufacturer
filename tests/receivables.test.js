import { describe, expect, it } from "vitest";
import { ageBucket, ageing, allocateOldestFirst, daysBetween, paymentStatus } from "@/lib/receivables";

describe("allocating a payment", () => {
  it("benchmark step 7: Rs 4,000 against the Rs 7,875 invoice leaves Rs 3,875", () => {
    const { allocations, unallocated } = allocateOldestFirst(400000, [{ id: 1, date: "2026-11-27", outstanding: 787500 }]);
    expect(allocations).toEqual([{ invoiceId: 1, amount: 400000 }]);
    expect(unallocated).toBe(0);
    expect(787500 - allocations[0].amount).toBe(387500);
  });

  it("pays the oldest invoice first", () => {
    const { allocations } = allocateOldestFirst(150000, [
      { id: 2, date: "2026-11-20", outstanding: 100000 },
      { id: 1, date: "2026-10-01", outstanding: 100000 },
    ]);
    expect(allocations).toEqual([
      { invoiceId: 1, amount: 100000 },
      { invoiceId: 2, amount: 50000 },
    ]);
  });

  it("keeps any excess on account as an advance", () => {
    const { allocations, unallocated } = allocateOldestFirst(900000, [{ id: 1, date: "2026-11-27", outstanding: 787500 }]);
    expect(allocations).toEqual([{ invoiceId: 1, amount: 787500 }]);
    expect(unallocated).toBe(112500);
  });

  it("can be a pure advance when nothing is owed", () => {
    expect(allocateOldestFirst(50000, [])).toEqual({ allocations: [], unallocated: 50000 });
  });
});

describe("ageing", () => {
  it("counts days between dates", () => {
    expect(daysBetween("2026-11-27", "2026-11-27")).toBe(0);
    expect(daysBetween("2026-10-28", "2026-11-27")).toBe(30);
    expect(daysBetween("2026-02-27", "2026-03-01")).toBe(2);
  });

  it("puts invoices in 0-30, 31-60, 61-90 and 90+ buckets", () => {
    expect(ageBucket(0)).toBe("0-30");
    expect(ageBucket(30)).toBe("0-30");
    expect(ageBucket(31)).toBe("31-60");
    expect(ageBucket(90)).toBe("61-90");
    expect(ageBucket(91)).toBe("90+");
  });

  it("ages Retailer A's Rs 3,875 as current (0-30), not yet overdue on 15 days' credit", () => {
    const r = ageing([{ dateText: "2026-11-27", outstanding: 387500, creditDays: 15 }], "2026-11-27");
    expect(r.buckets).toEqual({ "0-30": 387500, "31-60": 0, "61-90": 0, "90+": 0 });
    expect(r.total).toBe(387500);
    expect(r.overdue).toBe(0);
  });

  it("marks invoices past their credit days as overdue", () => {
    const r = ageing(
      [
        { dateText: "2026-09-01", outstanding: 1000, creditDays: 30 }, // 87 days
        { dateText: "2026-11-20", outstanding: 500, creditDays: 30 }, // 7 days
      ],
      "2026-11-27"
    );
    expect(r.buckets["61-90"]).toBe(1000);
    expect(r.buckets["0-30"]).toBe(500);
    expect(r.overdue).toBe(1000);
  });
});

describe("payment status", () => {
  it("labels unpaid, part paid and paid", () => {
    expect(paymentStatus(787500, 0)).toBe("UNPAID");
    expect(paymentStatus(787500, 400000)).toBe("PART_PAID");
    expect(paymentStatus(787500, 787500)).toBe("PAID");
  });
});

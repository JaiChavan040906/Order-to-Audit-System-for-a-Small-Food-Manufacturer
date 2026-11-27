import { describe, expect, it } from "vitest";
import { amountInWords, numberInWords } from "@/lib/words";
import { batchesToCover, stockCheck } from "@/lib/stockCheck";

describe("amount in words (Indian system)", () => {
  it("writes the benchmark invoice total", () => {
    expect(amountInWords(787500)).toBe("Rupees Seven Thousand Eight Hundred Seventy-Five Only");
  });

  it("uses lakh and crore", () => {
    expect(numberInWords(150000)).toBe("One Lakh Fifty Thousand");
    expect(numberInWords(12345678)).toBe("One Crore Twenty-Three Lakh Forty-Five Thousand Six Hundred Seventy-Eight");
    expect(numberInWords(100)).toBe("One Hundred");
    expect(numberInWords(0)).toBe("Zero");
  });

  it("adds paise", () => {
    expect(amountInWords(18750)).toBe("Rupees One Hundred Eighty-Seven and Fifty Paise Only");
    expect(amountInWords(5)).toBe("Rupees Zero and Five Paise Only");
  });
});

describe("stock check before approval", () => {
  it("covers Retailer A: 150 packets from 238 in stock", () => {
    expect(stockCheck({ onHand: 238, reserved: 0, requested: 150 })).toMatchObject({ available: 238, shortage: 0, covered: true });
  });

  it("flags Distributor B: 120 packets with 88 left, short by 32", () => {
    expect(stockCheck({ onHand: 88, reserved: 0, requested: 120 })).toMatchObject({ available: 88, shortage: 32, covered: false });
  });

  it("counts stock promised to other approved orders as unavailable", () => {
    // 238 on hand, Retailer A's 150 approved but not yet dispatched
    expect(stockCheck({ onHand: 238, reserved: 150, requested: 120 })).toMatchObject({ available: 88, shortage: 32 });
  });

  it("works out how many batches make up a shortage", () => {
    expect(batchesToCover(32, 200)).toBe(1);
    expect(batchesToCover(201, 200)).toBe(2);
    expect(batchesToCover(0, 200)).toBe(0);
  });
});

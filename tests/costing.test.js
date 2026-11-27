import { describe, expect, it } from "vitest";
import { allocateByOutput, margin, productCost, runCost } from "@/lib/costing";

describe("benchmark cost per packet (step 8)", () => {
  const cost = runCost({ materialPaisa: 405500, directPaisa: 120000 + 60000, goodPackets: 188 });

  it("adds labour Rs 1,200 and gas Rs 600 to Rs 4,055 of materials", () => {
    expect(cost.totalPaisa).toBe(585500); // Rs 5,855.00
  });

  it("gives Rs 31.14 per packet (Rs 21.57 of it materials)", () => {
    expect(cost.perPacketPaisa).toBe(3114);
    expect(cost.materialPerPacketPaisa).toBe(2157);
  });

  it("leaves a margin of Rs 18.86 per packet at Rs 50, 37.72% of the price", () => {
    expect(margin(5000, cost.perPacketPaisa)).toEqual({ marginPaisa: 1886, marginBp: 3772 });
  });

  it("would be Rs 30.90 per packet with FIFO (flour all from the Rs 42 opening stock)", () => {
    const fifo = runCost({ materialPaisa: 405500 - 172500 + 168000, directPaisa: 180000, goodPackets: 188 });
    expect(fifo.perPacketPaisa).toBe(3090);
  });
});

describe("sharing monthly overheads by output", () => {
  it("splits in proportion to good packets", () => {
    expect(allocateByOutput(100000, [{ id: 1, goodPackets: 188 }, { id: 2, goodPackets: 188 }])).toEqual({ 1: 50000, 2: 50000 });
    expect(allocateByOutput(90000, [{ id: 1, goodPackets: 200 }, { id: 2, goodPackets: 100 }])).toEqual({ 1: 60000, 2: 30000 });
  });

  it("never loses or invents a paisa", () => {
    const shares = allocateByOutput(100, [{ id: 1, goodPackets: 1 }, { id: 2, goodPackets: 1 }, { id: 3, goodPackets: 1 }]);
    expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(100);
    expect(shares).toEqual({ 1: 34, 2: 33, 3: 33 });
  });

  it("gives nothing when there is no output", () => {
    expect(allocateByOutput(5000, [])).toEqual({});
    expect(allocateByOutput(5000, [{ id: 1, goodPackets: 0 }])).toEqual({ 1: 0 });
  });
});

describe("product cost across runs", () => {
  it("is total cost over total packets, not an average of averages", () => {
    const p = productCost([
      { totalPaisa: 585500, goodPackets: 188 },
      { totalPaisa: 600000, goodPackets: 200 },
    ]);
    expect(p.packets).toBe(388);
    expect(p.perPacketPaisa).toBe(3055); // (5855 + 6000) / 388 = 30.55
  });

  it("has no margin without a price", () => {
    expect(margin(null, 3114)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  analyseRun, expectedOutput, isFlagged, plannedPackaging, plannedRaw, varianceBp,
} from "@/lib/production";

describe("planned quantities", () => {
  it("expects 200 packets from one batch, 100 from half a batch", () => {
    expect(expectedOutput(200, 1000)).toBe(200);
    expect(expectedOutput(200, 500)).toBe(100);
    expect(expectedOutput(200, 1500)).toBe(300);
  });

  it("plans raw material by batches started", () => {
    expect(plannedRaw(40000, 1000)).toBe(40000); // 40 kg flour
    expect(plannedRaw(1200, 500)).toBe(600); // half batch: 0.6 kg spice
  });

  it("plans packaging by good packets produced", () => {
    expect(plannedPackaging(200, 188, 200)).toBe(188); // pouches
    expect(plannedPackaging(10, 188, 200)).toBe(9); // 9.4 cartons -> 9 full
    expect(plannedPackaging(10, 200, 200)).toBe(10);
  });
});

describe("variance", () => {
  it("is measured against plan in basis points", () => {
    expect(varianceBp(10500, 10000)).toBe(500); // oil +5%
    expect(varianceBp(188, 200)).toBe(-600); // yield -6%
    expect(varianceBp(194, 188)).toBe(319); // pouches +3.19%
    expect(varianceBp(0, 0)).toBe(0);
    expect(varianceBp(5, 0)).toBe(10000);
  });

  it("flags only beyond the tolerance", () => {
    expect(isFlagged(500, 300)).toBe(true);
    expect(isFlagged(-600, 300)).toBe(true);
    expect(isFlagged(300, 300)).toBe(false); // exactly 3% is within tolerance
    expect(isFlagged(-299, 300)).toBe(false);
  });
});

describe("benchmark production run", () => {
  const run = { batchesMilli: 1000, bomBatchOutputQty: 200, toleranceBp: 300, expectedOutput: 200, actualOutput: 188 };
  const lines = [
    { code: "FLOUR", materialType: "RAW", qtyPerBatch: 40000, actualQty: 40000, valuePaisa: 172500 },
    { code: "OIL", materialType: "RAW", qtyPerBatch: 10000, actualQty: 10500, valuePaisa: 147000 },
    { code: "SPICE", materialType: "RAW", qtyPerBatch: 1200, actualQty: 1200, valuePaisa: 24000 },
    { code: "POUCH", materialType: "PACKAGING", qtyPerBatch: 200, actualQty: 194, wastageQty: 6, valuePaisa: 48500 },
    { code: "CARTON", materialType: "PACKAGING", qtyPerBatch: 10, actualQty: 9, valuePaisa: 13500 },
  ];
  const result = analyseRun(run, lines);
  const byCode = Object.fromEntries(result.lines.map((l) => [l.code, l]));

  it("flags the -6% yield", () => {
    expect(result.yieldVarBp).toBe(-600);
    expect(result.yieldFlagged).toBe(true);
  });

  it("flags oil +5% and the 6 damaged pouches, but not flour, spice or cartons", () => {
    expect(byCode.OIL).toMatchObject({ planned: 10000, varQty: 500, varBp: 500, flagged: true });
    expect(byCode.FLOUR).toMatchObject({ planned: 40000, varBp: 0, flagged: false });
    expect(byCode.SPICE).toMatchObject({ planned: 1200, varBp: 0, flagged: false });
    expect(byCode.POUCH).toMatchObject({ planned: 188, varQty: 6, varBp: 319, flagged: true });
    expect(byCode.CARTON).toMatchObject({ planned: 9, varQty: 0, flagged: false });
    expect(result.flagCount).toBe(3);
  });

  it("adds up material cost: Rs 4,055 for 188 packets", () => {
    expect(result.materialCost).toBe(405500);
    expect(result.materialCostPerUnit).toBe(2157); // Rs 21.57 per packet before overheads
  });

  it("cannot plan packaging before the output is known", () => {
    const inProgress = analyseRun({ ...run, actualOutput: null }, lines);
    expect(inProgress.lines.find((l) => l.code === "POUCH").planned).toBeNull();
    expect(inProgress.yieldVarBp).toBeNull();
  });
});

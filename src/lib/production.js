// Production maths: planned quantities, variance and flags.
// Pure functions, so every rule is unit tested with the benchmark numbers.
//
// PLANNED (standard) quantity for a run:
//   * Raw materials are planned from the batches started:
//       planned = BOM qty per batch x batches          (40 kg flour x 1)
//     because they are mixed in before anyone knows the yield.
//   * Packaging is planned from the GOOD packets actually produced:
//       planned = BOM qty per batch x good packets / BOM yield per batch
//     because you only pack what you made: 188 packets need 188 pouches,
//     and 10 cartons x 188/200 = 9.4 -> 9 full cartons.
//     Using the batch figure instead would call a 6% yield loss "pouch saving".
//
// VARIANCE = (actual - planned) / planned, in basis points (100 = 1%).
// A line is FLAGGED when |variance| is MORE than the tolerance (3% by default).
//
// Benchmark run: flour 40 vs 40 kg (0%), oil 10.5 vs 10 L (+5%, flagged),
// spice 1.2 vs 1.2 kg (0%), pouches 194 vs 188 (+3.19%, flagged: 6 damaged),
// cartons 9 vs 9 (0%), yield 188 vs 200 packets (-6%, flagged).
import { divRound } from "./valuation.js";

// Expected good packets: yield per batch x batches (batches given x 1000).
export function expectedOutput(bomBatchOutputQty, batchesMilli) {
  return divRound(bomBatchOutputQty * batchesMilli, 1000);
}

// Planned raw material for the batches started.
export function plannedRaw(qtyPerBatch, batchesMilli) {
  return divRound(qtyPerBatch * batchesMilli, 1000);
}

// Planned packaging for the good packets produced. Rounded DOWN: a part
// carton is not a carton (9.4 -> 9), and pouches are 1 per packet anyway.
export function plannedPackaging(qtyPerBatch, actualOutput, bomBatchOutputQty) {
  return Math.floor((qtyPerBatch * actualOutput) / bomBatchOutputQty);
}

export function plannedFor(materialType, { qtyPerBatch, batchesMilli, actualOutput, bomBatchOutputQty }) {
  return materialType === "PACKAGING"
    ? plannedPackaging(qtyPerBatch, actualOutput, bomBatchOutputQty)
    : plannedRaw(qtyPerBatch, batchesMilli);
}

// Variance in basis points: +500 = 5% over plan, -600 = 6% under.
// Planned 0 with actual > 0 is reported as +100%.
export function varianceBp(actual, planned) {
  if (planned === 0) return actual === 0 ? 0 : 10000;
  return divRound((actual - planned) * 10000, planned);
}

export function isFlagged(varBp, toleranceBp) {
  return Math.abs(varBp) > toleranceBp;
}

// Everything the screens need for one run (completed or in progress).
// run   = { batchesMilli, bomBatchOutputQty, toleranceBp, expectedOutput, actualOutput }
// lines = [{ materialType, qtyPerBatch, actualQty, wastageQty, valuePaisa, ... }]
export function analyseRun(run, lines) {
  const completed = run.actualOutput != null;
  const analysed = lines.map((l) => {
    const canPlan = l.materialType !== "PACKAGING" || completed;
    const planned = canPlan
      ? plannedFor(l.materialType, { ...l, ...run })
      : null;
    const hasActual = l.actualQty != null && planned != null;
    const varQty = hasActual ? l.actualQty - planned : null;
    const varBp = hasActual ? varianceBp(l.actualQty, planned) : null;
    return { ...l, planned, varQty, varBp, flagged: varBp != null && isFlagged(varBp, run.toleranceBp) };
  });

  const yieldVarBp = completed ? varianceBp(run.actualOutput, run.expectedOutput) : null;
  const materialCost = lines.reduce((s, l) => s + (l.valuePaisa ?? 0), 0);
  return {
    lines: analysed,
    yieldVarBp,
    yieldFlagged: yieldVarBp != null && isFlagged(yieldVarBp, run.toleranceBp),
    flagCount: analysed.filter((l) => l.flagged).length + (yieldVarBp != null && isFlagged(yieldVarBp, run.toleranceBp) ? 1 : 0),
    materialCost,
    // Material cost per good packet (overheads are added in costing).
    materialCostPerUnit: completed && run.actualOutput > 0 ? divRound(materialCost, run.actualOutput) : null,
  };
}

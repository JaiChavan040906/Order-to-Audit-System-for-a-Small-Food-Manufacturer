// Costing maths. Pure functions, unit tested with the benchmark run.
//
// Benchmark (weighted average materials, labour and gas booked to the run):
//   materials  Rs 4,055.00 (flour 1,725 + oil 1,470 + spice 240 + pouches 485 + cartons 135)
//   overheads  Rs 1,800.00 (labour 1,200 + gas/power 600)
//   total      Rs 5,855.00 / 188 good packets = Rs 31.14 per packet
//   margin     Rs 50.00 - 31.14 = Rs 18.86 per packet (37.7% of the selling price)
import { divRound } from "./valuation.js";

export const OVERHEAD_LABEL = {
  LABOUR: "Labour",
  POWER_FUEL: "Gas / power",
  PACKING: "Packing",
  OTHER: "Other",
};

// Shares `pool` paisa among runs in proportion to their good packets, so the
// shares add up to the pool exactly (largest remainder for the odd paisa).
// runs = [{ id, goodPackets }] -> { [id]: share }
export function allocateByOutput(pool, runs) {
  const totalPackets = runs.reduce((s, r) => s + r.goodPackets, 0);
  const shares = Object.fromEntries(runs.map((r) => [r.id, 0]));
  if (pool <= 0 || totalPackets <= 0) return shares;

  const exact = runs.map((r) => {
    const num = BigInt(pool) * BigInt(r.goodPackets);
    const base = Number(num / BigInt(totalPackets));
    const rem = Number(num % BigInt(totalPackets));
    return { id: r.id, base, rem };
  });
  let left = pool - exact.reduce((s, e) => s + e.base, 0);
  for (const e of exact) shares[e.id] = e.base;
  for (const e of [...exact].sort((a, b) => b.rem - a.rem || a.id - b.id)) {
    if (left <= 0) break;
    shares[e.id] += 1;
    left -= 1;
  }
  return shares;
}

// Full cost of one run and the cost of one good packet.
export function runCost({ materialPaisa, directPaisa = 0, allocatedPaisa = 0, goodPackets }) {
  const totalPaisa = materialPaisa + directPaisa + allocatedPaisa;
  return {
    materialPaisa,
    directPaisa,
    allocatedPaisa,
    totalPaisa,
    perPacketPaisa: goodPackets > 0 ? divRound(totalPaisa, goodPackets) : null,
    materialPerPacketPaisa: goodPackets > 0 ? divRound(materialPaisa, goodPackets) : null,
  };
}

// Margin per packet against the selling price (before GST).
export function margin(sellingPaisa, costPaisa) {
  if (sellingPaisa == null || costPaisa == null) return null;
  const marginPaisa = sellingPaisa - costPaisa;
  return { marginPaisa, marginBp: sellingPaisa > 0 ? divRound(marginPaisa * 10000, sellingPaisa) : null };
}

// Average cost per packet over several runs of one product: total cost of
// all runs / all good packets (a weighted average, not an average of averages).
export function productCost(runs) {
  const totalPaisa = runs.reduce((s, r) => s + r.totalPaisa, 0);
  const packets = runs.reduce((s, r) => s + r.goodPackets, 0);
  return { totalPaisa, packets, perPacketPaisa: packets > 0 ? divRound(totalPaisa, packets) : null };
}

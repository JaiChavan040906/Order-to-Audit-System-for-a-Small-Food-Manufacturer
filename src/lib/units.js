// Unit conversion. Every item stores quantities in its BASE unit
// (G, ML, PCS or PKT). Users may type quantities in any compatible unit.
//
// A conversion factor is "how many base units one of this unit holds":
//   KG -> 1000 (g), L -> 1000 (ml), PCS/PKT -> 1,
//   CTN for Murukku 200 g -> 20 (packets), stored per item in ItemUnit.
import { parseScaled, formatScaled } from "./decimal.js";

// The fixed, global units. The seed script copies these into the Unit table.
export const UNITS = [
  { code: "G", name: "Gram", dimension: "MASS", factorToBase: 1 },
  { code: "KG", name: "Kilogram", dimension: "MASS", factorToBase: 1000 },
  { code: "ML", name: "Millilitre", dimension: "VOLUME", factorToBase: 1 },
  { code: "L", name: "Litre", dimension: "VOLUME", factorToBase: 1000 },
  { code: "PCS", name: "Piece", dimension: "COUNT", factorToBase: 1 },
  { code: "PKT", name: "Packet", dimension: "COUNT", factorToBase: 1 },
  // Carton size depends on the item, so its factor lives in ItemUnit.
  { code: "CTN", name: "Carton", dimension: "COUNT", factorToBase: 0 },
];

const UNIT_BY_CODE = Object.fromEntries(UNITS.map((u) => [u.code, u]));

// Which units can be used for an item.
// item = { baseUnitCode, extraUnits: [{ unitCode, factor }] }
// Returns [{ code, factor }], factor = base units per one of that unit.
export function unitsForItem(item) {
  const base = UNIT_BY_CODE[item.baseUnitCode];
  if (!base) throw new Error(`Unknown base unit ${item.baseUnitCode}`);

  const list = UNITS.filter(
    (u) => u.dimension === base.dimension && u.factorToBase > 0
  ).map((u) => ({ code: u.code, factor: u.factorToBase }));

  for (const extra of item.extraUnits ?? []) {
    if (!list.some((u) => u.code === extra.unitCode)) {
      list.push({ code: extra.unitCode, factor: extra.factor });
    }
  }
  return list;
}

export function factorFor(item, unitCode) {
  const unit = unitsForItem(item).find((u) => u.code === unitCode);
  if (!unit) {
    throw new Error(`${unitCode} cannot be used for this item (stored in ${item.baseUnitCode})`);
  }
  return unit.factor;
}

// toBase(oil, "10.5", "L")    -> 10500 (ml)
// toBase(murukku, "9", "CTN") -> 180 (packets)
export function toBase(item, qtyText, unitCode) {
  return parseScaled(qtyText, factorFor(item, unitCode));
}

function isPowerOf10(n) {
  return 10 ** Math.round(Math.log10(n)) === n;
}

// Plain number (no unit) in the chosen unit, for form inputs: 19500 ml -> "19.5".
export function qtyInUnit(item, baseQty, unitCode = item.displayUnitCode) {
  const factor = factorFor(item, unitCode);
  if (!isPowerOf10(factor)) throw new Error(`${unitCode} is not a decimal unit`);
  return formatScaled(baseQty, factor);
}

// Show a base quantity with its unit.
// formatQty(flour, 120000)        -> "120 KG"
// formatQty(murukku, 188, "CTN")  -> "9 CTN + 8 PKT"
export function formatQty(item, baseQty, unitCode = item.displayUnitCode) {
  const factor = factorFor(item, unitCode);
  if (isPowerOf10(factor)) return `${formatScaled(baseQty, factor)} ${unitCode}`;

  const whole = Math.trunc(baseQty / factor);
  const rest = baseQty - whole * factor;
  return rest
    ? `${whole} ${unitCode} + ${rest} ${item.baseUnitCode}`
    : `${whole} ${unitCode}`;
}

// Money helpers. All amounts are whole paisa (Int). Rs 1 = 100 paisa.
import { parseScaled, formatScaled } from "./decimal.js";

// "45" -> 4500, "187.50" -> 18750
export function rupeesToPaisa(text) {
  return parseScaled(text, 100);
}

// 4500 -> "45.00" (plain, for form inputs and CSV)
export function paisaToRupees(paisa) {
  return formatScaled(paisa, 100, 2);
}

// 787500 -> "₹7,875.00" (Indian digit grouping: 1,00,000)
export function formatINR(paisa) {
  const negative = paisa < 0;
  const abs = Math.abs(paisa);
  const rupees = new Intl.NumberFormat("en-IN").format(BigInt(Math.floor(abs / 100)));
  const paise = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}₹${rupees}.${paise}`;
}

// Percentage of an amount, rounded to the nearest paisa (half up).
// rateBp is in basis points: 250 = 2.5%.
// percentOf(750000, 250) -> 18750  (2.5% of Rs 7,500 = Rs 187.50)
export function percentOf(paisa, rateBp) {
  if (paisa < 0) return -percentOf(-paisa, rateBp);
  return Math.floor((paisa * rateBp + 5000) / 10000);
}

// "5" -> 500 basis points, "2.5" -> 250
export function percentToBp(text) {
  return parseScaled(text, 100);
}

// 500 -> "5", 250 -> "2.5"
export function bpToPercent(bp) {
  return formatScaled(bp, 100);
}

// Signed percentage for variances: 500 -> "+5%", -600 -> "−6%", 319 -> "+3.19%"
export function formatVariance(bp) {
  if (bp == null) return "—";
  if (bp === 0) return "0%";
  return `${bp > 0 ? "+" : "−"}${formatScaled(Math.abs(bp), 100)}%`;
}

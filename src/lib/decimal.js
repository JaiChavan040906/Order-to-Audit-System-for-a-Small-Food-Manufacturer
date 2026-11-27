// Exact conversion between decimal text typed by a user ("10.5") and the
// whole numbers we store (10500 ml). We never use floating point for this:
// 0.1 + 0.2 !== 0.3 in JavaScript, and stock or money must not drift.

const DECIMAL_RE = /^\d+(\.\d+)?$/;

// parseScaled("10.5", 1000) -> 10500
// parseScaled("1.2", 1000)  -> 1200
// parseScaled("45", 100)    -> 4500   (rupees -> paisa)
// Throws if the text is not a plain non-negative number, or if it has more
// decimals than the factor can hold exactly (e.g. "1.2345" kg -> grams).
export function parseScaled(text, factor) {
  const s = String(text ?? "").trim();
  if (!DECIMAL_RE.test(s)) throw new Error(`"${s}" is not a valid number`);
  if (!Number.isInteger(factor) || factor <= 0) throw new Error("factor must be a positive integer");

  const [whole, frac = ""] = s.split(".");
  const f = BigInt(factor);
  const fracScale = 10n ** BigInt(frac.length);
  const numerator = BigInt(whole) * f * fracScale + BigInt(frac || "0") * f;

  if (numerator % fracScale !== 0n) {
    throw new Error(`"${s}" has too many decimal places`);
  }
  const result = numerator / fracScale;
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`"${s}" is too large`);
  return Number(result);
}

// formatScaled(19500, 1000)  -> "19.5"
// formatScaled(4500, 100, 2) -> "45.00"
// Works only for factors that are powers of 10 (1, 10, 100, 1000 ...).
export function formatScaled(value, factor, minDecimals = 0) {
  const digits = Math.round(Math.log10(factor));
  if (10 ** digits !== factor) throw new Error("factor must be a power of 10");

  const negative = value < 0;
  const abs = BigInt(Math.abs(value));
  const f = BigInt(factor);
  const whole = (abs / f).toString();
  let frac = digits ? (abs % f).toString().padStart(digits, "0") : "";
  frac = frac.replace(/0+$/, "");
  if (frac.length < minDecimals) frac = frac.padEnd(minDecimals, "0");

  return (negative ? "-" : "") + whole + (frac ? "." + frac : "");
}

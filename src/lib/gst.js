// GST master data and checks.

// GST state codes: the first two digits of a GSTIN, and the "place of supply".
export const STATES = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab",
  "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram",
  "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep",
  "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh",
  "38": "Ladakh",
};

export function stateName(code) {
  return STATES[code] ?? `State ${code}`;
}

// 15 characters: 2-digit state, 10-character PAN, entity number, "Z", check character.
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

// Returns an error message, or null if the GSTIN looks right for the state.
// We check the format and the state code. We do not verify the check
// character or call the government API, since all data here is dummy data.
export function gstinProblem(gstin, stateCode) {
  if (!gstin) return null; // an unregistered customer is allowed
  if (!GSTIN_RE.test(gstin)) return "GSTIN must look like 33ABCDE1234F1Z5";
  if (gstin.slice(0, 2) !== stateCode) {
    return `GSTIN starts with ${gstin.slice(0, 2)} but the state code is ${stateCode}`;
  }
  return null;
}

// Splits GST on a taxable value (paisa) by place of supply.
//   Same state as the seller  -> CGST + SGST, each at half the rate.
//   Different state           -> IGST at the full rate.
// Each tax is rounded to the nearest paisa on its own, as it is printed.
// splitGst(750000, 500, false) -> { cgst: 18750, sgst: 18750, igst: 0 }
export function splitGst(taxablePaisa, rateBp, interState) {
  // rate/2 of the taxable value = taxable * rateBp / 20000, rounded half up
  const half = Math.floor((taxablePaisa * rateBp + 10000) / 20000);
  const full = Math.floor((taxablePaisa * rateBp + 5000) / 10000);
  return interState
    ? { cgst: 0, sgst: 0, igst: full }
    : { cgst: half, sgst: half, igst: 0 };
}

// Indian financial year (1 April - 31 March) of an IST date "YYYY-MM-DD".
// fyLabel("2026-11-27") -> "2026-27", fyLabel("2027-03-31") -> "2026-27"
export function fyLabel(dateText) {
  const [y, m] = dateText.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

// formatDocNumber("PUR", "2026-27", 1) -> "PUR/2026-27/0001"
export function formatDocNumber(prefix, fy, n) {
  return `${prefix}/${fy}/${String(n).padStart(4, "0")}`;
}

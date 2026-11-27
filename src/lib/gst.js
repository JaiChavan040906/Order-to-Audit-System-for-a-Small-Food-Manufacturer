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

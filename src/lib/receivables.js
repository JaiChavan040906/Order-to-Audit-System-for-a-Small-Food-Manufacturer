// Receivables maths: allocating payments to invoices and ageing what is
// still unpaid. Pure functions, unit tested with the benchmark figures.

// Spreads a payment over unpaid invoices, OLDEST FIRST (the usual practice,
// and what customers expect). Whatever is left is an advance "on account".
// open = [{ id, date, outstanding }] in paisa
// allocateOldestFirst(400000, [{ id: 1, outstanding: 787500 }])
//   -> { allocations: [{ invoiceId: 1, amount: 400000 }], unallocated: 0 }
export function allocateOldestFirst(amount, open) {
  let left = amount;
  const allocations = [];
  const sorted = [...open].sort((a, b) => new Date(a.date) - new Date(b.date) || a.id - b.id);
  for (const inv of sorted) {
    if (left <= 0) break;
    if (inv.outstanding <= 0) continue;
    const take = Math.min(left, inv.outstanding);
    allocations.push({ invoiceId: inv.id, amount: take });
    left -= take;
  }
  return { allocations, unallocated: left };
}

// Whole days from one IST date ("YYYY-MM-DD") to another.
export function daysBetween(fromText, toText) {
  const [y1, m1, d1] = fromText.split("-").map(Number);
  const [y2, m2, d2] = toText.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export const AGE_BUCKETS = [
  { key: "0-30", label: "0-30 days", max: 30 },
  { key: "31-60", label: "31-60 days", max: 60 },
  { key: "61-90", label: "61-90 days", max: 90 },
  { key: "90+", label: "Over 90 days", max: Infinity },
];

// Which ageing column an unpaid invoice falls in, by its age in days.
export function ageBucket(ageDays) {
  return AGE_BUCKETS.find((b) => ageDays <= b.max).key;
}

// Ages a list of unpaid invoices as of a date.
// open = [{ dateText: "2026-11-27", outstanding, creditDays }]
// Returns totals per bucket, the total, and how much is past its credit period.
export function ageing(open, asOfText) {
  const buckets = Object.fromEntries(AGE_BUCKETS.map((b) => [b.key, 0]));
  let total = 0;
  let overdue = 0;
  for (const inv of open) {
    if (inv.outstanding <= 0) continue;
    const age = Math.max(0, daysBetween(inv.dateText, asOfText));
    buckets[ageBucket(age)] += inv.outstanding;
    total += inv.outstanding;
    if (age > (inv.creditDays ?? 0)) overdue += inv.outstanding;
  }
  return { buckets, total, overdue };
}

// Paid / part paid / unpaid label for an invoice.
export function paymentStatus(total, paid) {
  if (paid <= 0) return "UNPAID";
  if (paid >= total) return "PAID";
  return "PART_PAID";
}

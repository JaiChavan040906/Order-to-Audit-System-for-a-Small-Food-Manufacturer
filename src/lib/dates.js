// Business dates are Indian calendar days (IST, UTC+05:30). A date typed as
// "2026-11-27" means the whole of 27 Nov in India, whatever the server's timezone.

const IST = "Asia/Kolkata";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// "2026-11-27" -> the instant 27 Nov 2026 00:00 IST
export function istDayStart(text) {
  if (!DATE_RE.test(text ?? "")) throw new Error(`"${text}" is not a date (YYYY-MM-DD)`);
  const d = new Date(`${text}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) throw new Error(`"${text}" is not a valid date`);
  return d;
}

// The instant the next IST day starts: used as an exclusive upper bound.
export function istDayEnd(text) {
  return new Date(istDayStart(text).getTime() + 24 * 60 * 60 * 1000);
}

// Date -> "2026-11-27" in IST (for <input type="date"> and URLs)
export function toDateInput(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(date);
}

// Date -> "27 Nov 2026"
export function formatDate(date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "2-digit", month: "short", year: "numeric" }).format(date);
}

// First and last day of the current IST month, as "YYYY-MM-DD".
export function currentMonth(now = new Date()) {
  const today = toDateInput(now);
  const [y, m] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(lastDay).padStart(2, "0")}` };
}

// Reads ?from=&to= from a page's searchParams, defaulting to this month.
export function periodFromParams(params = {}) {
  const fallback = currentMonth();
  const from = DATE_RE.test(params.from ?? "") ? params.from : fallback.from;
  const to = DATE_RE.test(params.to ?? "") ? params.to : fallback.to;
  return from <= to ? { from, to } : { from: to, to: from };
}

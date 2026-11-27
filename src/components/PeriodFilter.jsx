// Date-range filter as a plain GET form: the chosen period ends up in the
// URL (?from=...&to=...), so a report can be bookmarked or shared.
export default function PeriodFilter({ from, to, children }) {
  return (
    <form className="mb-5 flex print:hidden flex-wrap items-end gap-3 rounded-xl border border-slate-200/80 bg-white p-3 text-sm shadow-sm">
      <label>
        <span className="block text-slate-600">From</span>
        <input type="date" name="from" defaultValue={from} className="mt-1 rounded-lg border border-slate-300 px-2.5 py-1.5" />
      </label>
      <label>
        <span className="block text-slate-600">To</span>
        <input type="date" name="to" defaultValue={to} className="mt-1 rounded-lg border border-slate-300 px-2.5 py-1.5" />
      </label>
      {children}
      <button className="rounded-lg bg-slate-800 px-4 py-2 font-medium text-white shadow-sm hover:bg-slate-900">Show</button>
    </form>
  );
}

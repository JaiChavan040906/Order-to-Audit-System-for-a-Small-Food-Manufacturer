// Date-range filter as a plain GET form: the chosen period ends up in the
// URL (?from=...&to=...), so a report can be bookmarked or shared.
export default function PeriodFilter({ from, to, children }) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-3 text-sm">
      <label>
        <span className="block text-slate-600">From</span>
        <input type="date" name="from" defaultValue={from} className="rounded-md border border-slate-300 px-2 py-1.5" />
      </label>
      <label>
        <span className="block text-slate-600">To</span>
        <input type="date" name="to" defaultValue={to} className="rounded-md border border-slate-300 px-2 py-1.5" />
      </label>
      {children}
      <button className="rounded-md bg-slate-800 px-3 py-2 font-medium text-white hover:bg-slate-900">Show</button>
    </form>
  );
}

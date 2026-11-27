// Placeholder home for this role. Later modules fill these in.
const upcoming = ["Today's orders", "Stock levels and variance alerts", "Cost per packet and outstanding dues"];

export default function OwnerHome() {
  return (
    <section className="rounded-xl bg-white p-5 shadow-sm">
      <h2 className="mb-3 font-semibold">Coming in the next modules</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
        {upcoming.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

// Placeholder home for this role. Later modules fill these in.
const upcoming = ["Pick a customer and place an order", "My orders and their status", "Customer-wise sales"];

export default function SalesHome() {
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

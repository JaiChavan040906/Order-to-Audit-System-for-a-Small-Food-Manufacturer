import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in | Order-to-Audit" };

const POINTS = [
  "Salesmen send orders from the phone, even offline",
  "GST invoices, dispatch and payments in one place",
  "Recipe-based production with variance alerts",
  "Month-end reports ready for the auditor",
];

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel (desktop only) */}
      <section className="hidden flex-col justify-between bg-gradient-to-br from-emerald-800 via-emerald-900 to-emerald-950 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={40} height={40} className="rounded-xl" />
          <span className="text-lg font-semibold">Snack Factory</span>
        </div>
        <div>
          <h1 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
            From the salesman&apos;s order to the auditor&apos;s report.
          </h1>
          <ul className="mt-8 space-y-3 text-emerald-100">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-emerald-200/70">Every transaction entered once, at its source.</p>
      </section>

      {/* Sign-in form */}
      <section className="flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={40} height={40} className="rounded-xl" />
            <span className="text-lg font-semibold">Snack Factory</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mb-6 mt-1 text-sm text-slate-500">Use the login your factory gave you.</p>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <LoginForm />
          </div>
        </div>
      </section>
    </main>
  );
}

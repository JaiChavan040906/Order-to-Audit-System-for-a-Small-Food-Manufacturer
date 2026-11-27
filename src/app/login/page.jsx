import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in | Order-to-Audit" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow">
        <h1 className="text-xl font-bold">Snack Factory</h1>
        <p className="mb-6 text-sm text-slate-500">Order-to-Audit system. Sign in to continue.</p>
        <LoginForm />
      </div>
    </main>
  );
}

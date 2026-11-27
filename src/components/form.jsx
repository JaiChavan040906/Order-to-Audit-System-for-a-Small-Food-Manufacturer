"use client";

// Form pieces shared by all edit screens. Errors come back from the server
// action as { error, fieldErrors: { fieldName: "message" } }.
import { createContext, startTransition, useContext } from "react";

const PendingContext = createContext(false);

// A <form> that sends its data to a server action WITHOUT React's automatic
// reset afterwards. With <form action={...}>, React clears every field after
// submitting, so a failed save would wipe what the user typed and leave
// controlled dropdowns showing a blank choice. Here nothing is cleared:
// on error the user just fixes the marked field and saves again.
//
//   const [state, formAction, pending] = useActionState(serverAction, null);
//   <ActionForm formAction={formAction} pending={pending}>...</ActionForm>
export function ActionForm({ formAction, pending, className, children }) {
  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }
  return (
    <PendingContext value={pending}>
      <form onSubmit={handleSubmit} className={className}>
        {children}
      </form>
    </PendingContext>
  );
}

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-base shadow-sm disabled:bg-slate-100 disabled:text-slate-500 sm:text-sm";

export function Field({ label, name, hint, error, children }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function TextInput({ label, name, hint, state, ...props }) {
  return (
    <Field label={label} name={name} hint={hint} error={state?.fieldErrors?.[name]}>
      <input id={name} name={name} className={inputClass} {...props} />
    </Field>
  );
}

// options = [{ value, label }]
export function SelectInput({ label, name, hint, state, options, ...props }) {
  return (
    <Field label={label} name={name} hint={hint} error={state?.fieldErrors?.[name]}>
      <select id={name} name={name} className={inputClass} {...props}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function FormError({ state }) {
  if (!state?.error) return null;
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {state.error}
    </p>
  );
}

export function SubmitButton({ children = "Save" }) {
  const pending = useContext(PendingContext);
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60"
    >
      {pending ? "Saving…" : children}
    </button>
  );
}

"use client";

// Form pieces shared by all edit screens. Errors come back from the server
// action as { error, fieldErrors: { fieldName: "message" } }.
import { useFormStatus } from "react-dom";

const inputClass =
  "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-base disabled:bg-slate-100 disabled:text-slate-500";

export function Field({ label, name, hint, error, children }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

// After a failed save, show what the user typed rather than the old value.
function withSubmitted(props, state, name) {
  if (props.value !== undefined || state?.values?.[name] === undefined) return props;
  return { ...props, defaultValue: state.values[name] };
}

export function TextInput({ label, name, hint, state, ...props }) {
  return (
    <Field label={label} name={name} hint={hint} error={state?.fieldErrors?.[name]}>
      <input id={name} name={name} className={inputClass} {...withSubmitted(props, state, name)} />
    </Field>
  );
}

// options = [{ value, label }]
export function SelectInput({ label, name, hint, state, options, ...props }) {
  return (
    <Field label={label} name={name} hint={hint} error={state?.fieldErrors?.[name]}>
      <select id={name} name={name} className={inputClass} {...withSubmitted(props, state, name)}>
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
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {state.error}
    </p>
  );
}

export function SubmitButton({ children = "Save" }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
    >
      {pending ? "Saving…" : children}
    </button>
  );
}

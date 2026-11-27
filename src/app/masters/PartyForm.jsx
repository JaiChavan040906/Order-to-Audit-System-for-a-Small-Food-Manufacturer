"use client";

// One form for customers and suppliers: they share most fields.
// kind = "customer" adds type, credit days, email and salesman.
import { useActionState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";
import { STATES } from "@/lib/gst";

const STATE_OPTIONS = [
  { value: "", label: "Choose a state" },
  ...Object.entries(STATES)
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([code, name]) => ({ value: code, label: `${name} (${code})` })),
];

export default function PartyForm({ kind, action, party = {}, salesmen = [] }) {
  const [state, formAction, pending] = useActionState(action, null);
  const isCustomer = kind === "customer";
  const backHref = isCustomer ? "/masters/customers" : "/masters/suppliers";

  return (
    <Card className="max-w-2xl">
      <ActionForm formAction={formAction} pending={pending} className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Code" name="code" state={state} defaultValue={party.code} required />
        <TextInput label="Name" name="name" state={state} defaultValue={party.name} required />

        {isCustomer && (
          <SelectInput
            label="Type"
            name="type"
            state={state}
            defaultValue={party.type ?? "RETAILER"}
            options={[
              { value: "RETAILER", label: "Retailer" },
              { value: "DISTRIBUTOR", label: "Distributor" },
            ]}
          />
        )}
        <SelectInput
          label="State"
          name="stateCode"
          state={state}
          defaultValue={party.stateCode ?? "33"}
          options={STATE_OPTIONS}
          hint="Decides CGST+SGST (Tamil Nadu) or IGST (other states)."
        />
        <TextInput
          label="GSTIN"
          name="gstin"
          state={state}
          defaultValue={party.gstin ?? ""}
          autoCapitalize="characters"
          hint="Leave empty if unregistered."
        />
        <TextInput label="Phone" name="phone" state={state} defaultValue={party.phone ?? ""} inputMode="tel" />
        {isCustomer && (
          <>
            <TextInput label="Email" name="email" type="email" state={state} defaultValue={party.email ?? ""} />
            <TextInput
              label="Credit days"
              name="creditDays"
              state={state}
              defaultValue={party.creditDays ?? 30}
              inputMode="numeric"
            />
            <SelectInput
              label="Salesman"
              name="salesmanId"
              state={state}
              defaultValue={party.salesmanId ?? ""}
              options={[{ value: "", label: "None" }, ...salesmen.map((s) => ({ value: s.id, label: s.name }))]}
            />
          </>
        )}
        <div className="sm:col-span-2">
          <TextInput label="Address" name="address" state={state} defaultValue={party.address ?? ""} />
        </div>

        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="active" defaultChecked={party.active ?? true} /> Active
        </label>

        <div className="space-y-3 sm:col-span-2">
          <FormError state={state} />
          <div className="flex gap-2">
            <SubmitButton>{party.id ? "Save changes" : "Create"}</SubmitButton>
            <ButtonLink href={backHref} variant="secondary">Cancel</ButtonLink>
          </div>
        </div>
      </ActionForm>
    </Card>
  );
}

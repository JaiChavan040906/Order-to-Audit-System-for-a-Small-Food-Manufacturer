"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";
import { createAdjustment } from "./actions";

// items = [{ id, name, displayUnitCode, units: ["KG", "G"], balance: "120 KG" }]
export default function AdjustmentForm({ items, today }) {
  const [state, formAction, pending] = useActionState(createAdjustment, null);
  const [itemId, setItemId] = useState("");
  const [direction, setDirection] = useState("REMOVE");
  const item = items.find((i) => String(i.id) === String(itemId));

  return (
    <Card className="max-w-2xl">
      <ActionForm formAction={formAction} pending={pending} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SelectInput
            label="Item"
            name="itemId"
            state={state}
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            options={[{ value: "", label: "Choose an item" }, ...items.map((i) => ({ value: i.id, label: i.name }))]}
            hint={item ? `Current stock: ${item.balance}` : undefined}
          />
        </div>
        <TextInput label="Date" name="date" type="date" state={state} defaultValue={today} max={today} required />
        <SelectInput
          label="Change"
          name="direction"
          state={state}
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
          options={[
            { value: "REMOVE", label: "Remove (shortage, damage, expiry)" },
            { value: "ADD", label: "Add (found extra in count)" },
          ]}
        />
        <TextInput label="Quantity" name="qty" state={state} inputMode="decimal" required />
        <SelectInput
          key={item?.id ?? "none"}
          label="Unit"
          name="unit"
          state={state}
          defaultValue={item?.displayUnitCode}
          options={(item?.units ?? []).map((u) => ({ value: u, label: u }))}
        />
        {direction === "ADD" && (
          <div className="sm:col-span-2">
            <TextInput
              label={`Rate (₹ per ${item?.displayUnitCode ?? "unit"}), optional`}
              name="rate"
              state={state}
              inputMode="decimal"
              hint="Leave empty to value the extra stock at the current average rate."
            />
          </div>
        )}
        <div className="sm:col-span-2">
          <TextInput
            label="Reason"
            name="reason"
            state={state}
            required
            placeholder="e.g. Physical count on 30 Nov, 2 cartons damaged by water"
          />
        </div>
        <div className="space-y-3 sm:col-span-2">
          <FormError state={state} />
          <div className="flex gap-2">
            <SubmitButton>Post adjustment</SubmitButton>
            <ButtonLink href="/stock/adjustments" variant="secondary">Cancel</ButtonLink>
          </div>
        </div>
      </ActionForm>
    </Card>
  );
}

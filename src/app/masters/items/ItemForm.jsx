"use client";

import { useActionState, useState } from "react";
import { ActionForm, FormError, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { ButtonLink, Card } from "@/components/ui";

// Display units allowed for each storage (base) unit.
const DISPLAY_UNITS = {
  G: ["KG", "G"],
  ML: ["L", "ML"],
  PCS: ["PCS"],
  PKT: ["PKT"],
};

// `item` holds the current values already formatted as text, or is empty for a new item.
export default function ItemForm({ action, item = {} }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [type, setType] = useState(item.type ?? "RAW");
  const [baseUnit, setBaseUnit] = useState(item.baseUnitCode ?? "G");
  const isEdit = Boolean(item.id);

  return (
    <Card className="max-w-2xl">
      <ActionForm formAction={formAction} pending={pending} className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Code" name="code" state={state} defaultValue={item.code} required placeholder="FLOUR" />
        <TextInput label="Name" name="name" state={state} defaultValue={item.name} required />

        <SelectInput
          label="Type"
          name="type"
          state={state}
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={[
            { value: "RAW", label: "Raw material" },
            { value: "PACKAGING", label: "Packaging" },
            { value: "FINISHED", label: "Finished product" },
          ]}
        />
        <SelectInput
          label="Stored in (base unit)"
          name="baseUnitCode"
          state={state}
          value={baseUnit}
          onChange={(e) => setBaseUnit(e.target.value)}
          disabled={isEdit}
          hint={isEdit ? "Cannot change after creation: all stock is stored in this unit." : "Smallest unit: grams, millilitres, pieces or packets."}
          options={[
            { value: "G", label: "Grams (solids)" },
            { value: "ML", label: "Millilitres (liquids)" },
            { value: "PCS", label: "Pieces" },
            { value: "PKT", label: "Packets" },
          ]}
        />
        <SelectInput
          key={baseUnit}
          label="Show and enter in"
          name="displayUnitCode"
          state={state}
          defaultValue={item.displayUnitCode}
          options={DISPLAY_UNITS[baseUnit].map((u) => ({ value: u, label: u }))}
        />
        <TextInput
          label="Reorder level"
          name="reorderLevel"
          state={state}
          defaultValue={item.reorderLevel}
          inputMode="decimal"
          hint="In the display unit. Used for low-stock alerts."
        />
        <TextInput label="HSN code" name="hsnCode" state={state} defaultValue={item.hsnCode} inputMode="numeric" />
        <TextInput label="GST %" name="gstPercent" state={state} defaultValue={item.gstPercent ?? "0"} inputMode="decimal" />

        {type === "FINISHED" && (
          <>
            <TextInput
              label="Selling price per packet (₹, before tax)"
              name="sellingPrice"
              state={state}
              defaultValue={item.sellingPrice}
              inputMode="decimal"
              required
            />
            <TextInput
              label="Net weight per packet (g)"
              name="packWeightGrams"
              state={state}
              defaultValue={item.packWeightGrams}
              inputMode="numeric"
            />
            <TextInput
              label="Packets per carton"
              name="cartonSize"
              state={state}
              defaultValue={item.cartonSize}
              inputMode="numeric"
              hint="Lets orders and stock be shown in cartons."
            />
          </>
        )}

        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="active" defaultChecked={item.active ?? true} /> Active
        </label>

        <div className="space-y-3 sm:col-span-2">
          <FormError state={state} />
          <div className="flex gap-2">
            <SubmitButton>{isEdit ? "Save changes" : "Create item"}</SubmitButton>
            <ButtonLink href="/masters/items" variant="secondary">Cancel</ButtonLink>
          </div>
        </div>
      </ActionForm>
    </Card>
  );
}

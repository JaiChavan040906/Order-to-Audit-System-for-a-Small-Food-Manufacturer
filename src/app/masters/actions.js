"use server";

// Server actions for the master screens. Each action:
//   1. checks the user's role on the server (never trust the browser),
//   2. reads and validates every field, converting text to base units/paisa,
//   3. returns { error, fieldErrors } on bad input, or saves and redirects.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { rupeesToPaisa, percentToBp } from "@/lib/money";
import { parseScaled } from "@/lib/decimal";
import { toBase, unitsForItem } from "@/lib/units";
import { STATES, gstinProblem } from "@/lib/gst";

// ---------------------------------------------------------------------------
// Small validation helpers
// ---------------------------------------------------------------------------

function reader(formData) {
  return (name) => String(formData.get(name) ?? "").trim();
}

// Runs fn(); if it throws, records the message against the field.
function attempt(errors, field, fn) {
  try {
    return fn();
  } catch (e) {
    errors[field] = e.message;
    return null;
  }
}

// React resets a form after it is submitted, so we send the typed values back
// and the inputs show them again instead of losing the user's work.
function failed(errors, formData) {
  const values = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }
  return { error: "Please fix the highlighted fields.", fieldErrors: errors, values };
}

function isUniqueCodeError(e) {
  return e?.code === "P2002";
}

const CODE_RE = /^[A-Z0-9-]{2,20}$/;
const PHONE_RE = /^[0-9+\- ]{6,15}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkCode(errors, code) {
  if (!CODE_RE.test(code)) errors.code = "2-20 characters: capital letters, digits or -";
}

function wholeNumber(text, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = parseScaled(text, 1); // rejects decimals and negatives
  if (n < min || n > max) throw new Error(`Must be between ${min} and ${max}`);
  return n;
}

// ---------------------------------------------------------------------------
// Items (raw materials, packaging, finished goods)
// ---------------------------------------------------------------------------

const ITEM_TYPES = ["RAW", "PACKAGING", "FINISHED"];
const BASE_UNITS = ["G", "ML", "PCS", "PKT"];

export async function saveItem(itemId, _prevState, formData) {
  await requireRole(EDIT_ROLES.masters);
  const f = reader(formData);
  const errors = {};

  const existing = itemId ? await db.item.findUnique({ where: { id: itemId } }) : null;
  if (itemId && !existing) return { error: "Item not found." };

  const code = f("code").toUpperCase();
  checkCode(errors, code);
  const name = f("name");
  if (!name) errors.name = "Enter a name";

  const type = f("type");
  if (!ITEM_TYPES.includes(type)) errors.type = "Choose a type";

  // The base unit decides how every stock movement of this item is stored,
  // so it cannot be changed once the item exists.
  const baseUnitCode = existing ? existing.baseUnitCode : f("baseUnitCode");
  if (!BASE_UNITS.includes(baseUnitCode)) errors.baseUnitCode = "Choose a storage unit";

  const displayUnitCode = f("displayUnitCode");
  if (!errors.baseUnitCode) {
    const allowed = unitsForItem({ baseUnitCode }).map((u) => u.code);
    if (!allowed.includes(displayUnitCode)) {
      errors.displayUnitCode = `Must be one of ${allowed.join(", ")} for this storage unit`;
    }
  }

  const hsnCode = f("hsnCode") || null;
  if (hsnCode && !/^\d{4,8}$/.test(hsnCode)) errors.hsnCode = "HSN code is 4 to 8 digits";

  const gstRateBp = attempt(errors, "gstPercent", () => {
    const bp = percentToBp(f("gstPercent") || "0");
    if (bp > 2800) throw new Error("GST cannot be above 28%");
    return bp;
  });

  const isFinished = type === "FINISHED";
  let sellingPricePaisa = null;
  let packWeightGrams = null;
  let cartonSize = null;
  if (isFinished) {
    sellingPricePaisa = attempt(errors, "sellingPrice", () => {
      if (!f("sellingPrice")) throw new Error("Enter the selling price for a finished product");
      return rupeesToPaisa(f("sellingPrice"));
    });
    if (f("packWeightGrams")) {
      packWeightGrams = attempt(errors, "packWeightGrams", () => wholeNumber(f("packWeightGrams"), { min: 1 }));
    }
    if (f("cartonSize")) {
      cartonSize = attempt(errors, "cartonSize", () => wholeNumber(f("cartonSize"), { min: 1, max: 10000 }));
    }
  }

  let reorderLevel = null;
  if (f("reorderLevel") && !errors.displayUnitCode && !errors.baseUnitCode) {
    reorderLevel = attempt(errors, "reorderLevel", () =>
      toBase({ baseUnitCode }, f("reorderLevel"), displayUnitCode)
    );
  }

  if (Object.keys(errors).length) return failed(errors, formData);

  const data = {
    code, name, type, baseUnitCode, displayUnitCode, hsnCode, gstRateBp,
    sellingPricePaisa, packWeightGrams, reorderLevel,
    active: formData.get("active") === "on",
  };

  try {
    await db.$transaction(async (tx) => {
      const saved = existing
        ? await tx.item.update({ where: { id: existing.id }, data })
        : await tx.item.create({ data });
      // Carton size for finished goods: 1 CTN = cartonSize packets.
      if (cartonSize) {
        await tx.itemUnit.upsert({
          where: { itemId_unitCode: { itemId: saved.id, unitCode: "CTN" } },
          update: { factor: cartonSize },
          create: { itemId: saved.id, unitCode: "CTN", factor: cartonSize },
        });
      } else {
        await tx.itemUnit.deleteMany({ where: { itemId: saved.id, unitCode: "CTN" } });
      }
    });
  } catch (e) {
    if (isUniqueCodeError(e)) return failed({ code: "This code is already used" }, formData);
    throw e;
  }

  revalidatePath("/masters/items");
  redirect("/masters/items");
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export async function saveCustomer(customerId, _prevState, formData) {
  await requireRole(EDIT_ROLES.masters);
  const f = reader(formData);
  const errors = {};

  const code = f("code").toUpperCase();
  checkCode(errors, code);
  const name = f("name");
  if (!name) errors.name = "Enter a name";

  const type = f("type");
  if (!["RETAILER", "DISTRIBUTOR"].includes(type)) errors.type = "Choose a type";

  const stateCode = f("stateCode");
  if (!STATES[stateCode]) errors.stateCode = "Choose a state";

  const gstin = f("gstin").toUpperCase() || null;
  const gstErr = stateCode && gstinProblem(gstin, stateCode);
  if (gstErr) errors.gstin = gstErr;

  const phone = f("phone") || null;
  if (phone && !PHONE_RE.test(phone)) errors.phone = "Enter a valid phone number";
  const email = f("email") || null;
  if (email && !EMAIL_RE.test(email)) errors.email = "Enter a valid email";

  const creditDays = attempt(errors, "creditDays", () => wholeNumber(f("creditDays") || "0", { max: 365 }));

  let salesmanId = null;
  if (f("salesmanId")) {
    const salesman = await db.user.findFirst({ where: { id: Number(f("salesmanId")), role: "SALESMAN" } });
    if (!salesman) errors.salesmanId = "Choose a salesman";
    else salesmanId = salesman.id;
  }

  if (Object.keys(errors).length) return failed(errors, formData);

  const data = {
    code, name, type, gstin, stateCode, phone, email, creditDays, salesmanId,
    address: f("address") || null,
    active: formData.get("active") === "on",
  };

  try {
    if (customerId) await db.customer.update({ where: { id: customerId }, data });
    else await db.customer.create({ data });
  } catch (e) {
    if (isUniqueCodeError(e)) return failed({ code: "This code is already used" }, formData);
    throw e;
  }

  revalidatePath("/masters/customers");
  redirect("/masters/customers");
}

// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------

export async function saveSupplier(supplierId, _prevState, formData) {
  await requireRole(EDIT_ROLES.masters);
  const f = reader(formData);
  const errors = {};

  const code = f("code").toUpperCase();
  checkCode(errors, code);
  const name = f("name");
  if (!name) errors.name = "Enter a name";

  const stateCode = f("stateCode");
  if (!STATES[stateCode]) errors.stateCode = "Choose a state";

  const gstin = f("gstin").toUpperCase() || null;
  const gstErr = stateCode && gstinProblem(gstin, stateCode);
  if (gstErr) errors.gstin = gstErr;

  const phone = f("phone") || null;
  if (phone && !PHONE_RE.test(phone)) errors.phone = "Enter a valid phone number";

  if (Object.keys(errors).length) return failed(errors, formData);

  const data = {
    code, name, gstin, stateCode, phone,
    address: f("address") || null,
    active: formData.get("active") === "on",
  };

  try {
    if (supplierId) await db.supplier.update({ where: { id: supplierId }, data });
    else await db.supplier.create({ data });
  } catch (e) {
    if (isUniqueCodeError(e)) return failed({ code: "This code is already used" }, formData);
    throw e;
  }

  revalidatePath("/masters/suppliers");
  redirect("/masters/suppliers");
}

// ---------------------------------------------------------------------------
// Bill of Materials
// ---------------------------------------------------------------------------
//
// Note: production runs (module 5) will copy the planned quantities from the
// BOM at the time of the run, so editing a BOM later never changes the
// variance of runs already recorded.

export async function saveBom(bomId, _prevState, formData) {
  await requireRole(EDIT_ROLES.bom);
  const f = reader(formData);
  const errors = {};

  const name = f("name");
  if (!name) errors.name = "Enter a name";

  const output = await db.item.findFirst({
    where: { id: Number(f("outputItemId")) || 0, type: "FINISHED" },
  });
  if (!output) errors.outputItemId = "Choose a finished product";

  const batchOutputQty = attempt(errors, "batchOutputQty", () =>
    wholeNumber(f("batchOutputQty"), { min: 1 })
  );
  const toleranceBp = attempt(errors, "tolerancePercent", () => {
    const bp = percentToBp(f("tolerancePercent") || "0");
    if (bp > 5000) throw new Error("Tolerance cannot be above 50%");
    return bp;
  });

  // Lines arrive as parallel lists: materialId[], lineQty[], lineUnit[].
  const materialIds = formData.getAll("materialId").map(String);
  const qtys = formData.getAll("lineQty").map((v) => String(v).trim());
  const lineUnits = formData.getAll("lineUnit").map(String);

  const materials = await db.item.findMany({
    where: { type: { in: ["RAW", "PACKAGING"] } },
    include: { extraUnits: true },
  });
  const byId = Object.fromEntries(materials.map((m) => [String(m.id), m]));

  const lines = [];
  const seen = new Set();
  materialIds.forEach((materialId, i) => {
    if (!materialId && !qtys[i]) return; // blank row, ignore
    const key = `line${i}`;
    const material = byId[materialId];
    if (!material) return void (errors[key] = "Choose a material");
    if (seen.has(materialId)) return void (errors[key] = `${material.name} is listed twice`);
    seen.add(materialId);
    const qty = attempt(errors, key, () => toBase(material, qtys[i], lineUnits[i]));
    if (qty === 0) errors[key] = "Quantity must be more than zero";
    if (qty) lines.push({ materialItemId: material.id, qtyPerBatch: qty });
  });
  if (!lines.length && !Object.keys(errors).some((k) => k.startsWith("line"))) {
    errors.lines = "Add at least one material";
  }

  if (Object.keys(errors).length) return failed(errors, formData);

  const data = {
    name, batchOutputQty, toleranceBp,
    outputItemId: output.id,
    notes: f("notes") || null,
    active: formData.get("active") === "on",
  };

  await db.$transaction(async (tx) => {
    const saved = bomId
      ? await tx.bom.update({ where: { id: bomId }, data })
      : await tx.bom.create({ data });
    await tx.bomLine.deleteMany({ where: { bomId: saved.id } });
    await tx.bomLine.createMany({ data: lines.map((l) => ({ ...l, bomId: saved.id })) });
  });

  revalidatePath("/masters/boms");
  redirect("/masters/boms");
}

"use server";

// Overheads: booked to a single run, or to a whole month and shared by output.
// Overheads are not stock, so they can be removed if entered wrongly; every
// add and remove is in the audit log.
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { writeAudit } from "@/lib/audit";
import { rupeesToPaisa } from "@/lib/money";

const KINDS = ["LABOUR", "POWER_FUEL", "PACKING", "OTHER"];
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function readAmount(formData, errors) {
  try {
    const paisa = rupeesToPaisa(String(formData.get("amount") ?? "").trim());
    if (paisa === 0) throw new Error("Amount must be more than zero");
    return paisa;
  } catch (e) {
    errors.amount = e.message;
    return null;
  }
}

function refresh(runId) {
  revalidatePath("/costing");
  revalidatePath("/owner");
  if (runId) revalidatePath(`/production/runs/${runId}`);
}

export async function addRunOverhead(runId, _prev, formData) {
  const session = await requireRole(EDIT_ROLES.costing);
  const errors = {};
  const kind = String(formData.get("kind") ?? "");
  if (!KINDS.includes(kind)) errors.kind = "Choose a type";
  const amountPaisa = readAmount(formData, errors);
  if (Object.keys(errors).length) return { error: "Please fix the highlighted fields.", fieldErrors: errors };

  const run = await db.productionRun.findUnique({ where: { id: runId } });
  if (!run) return { error: "Run not found." };
  if (run.status === "CANCELLED") return { error: "This run is cancelled." };

  await db.$transaction(async (tx) => {
    const o = await tx.runOverhead.create({
      data: { runId, kind, amountPaisa, description: String(formData.get("description") ?? "").trim() || null, createdById: session.userId },
    });
    await writeAudit(tx, { userId: session.userId, action: "CREATE", entityType: "RunOverhead", entityId: o.id, details: { run: run.number, kind, amountPaisa } });
  });
  refresh(runId);
  return { ok: true };
}

export async function deleteRunOverhead(overheadId) {
  const session = await requireRole(EDIT_ROLES.costing);
  const o = await db.runOverhead.findUnique({ where: { id: overheadId }, include: { run: { select: { number: true } } } });
  if (!o) return;
  await db.$transaction(async (tx) => {
    await tx.runOverhead.delete({ where: { id: overheadId } });
    await writeAudit(tx, { userId: session.userId, action: "DELETE", entityType: "RunOverhead", entityId: overheadId, details: { run: o.run.number, kind: o.kind, amountPaisa: o.amountPaisa } });
  });
  refresh(o.runId);
}

export async function addMonthlyOverhead(_prev, formData) {
  const session = await requireRole(EDIT_ROLES.monthlyOverheads);
  const errors = {};
  const month = String(formData.get("month") ?? "");
  if (!MONTH_RE.test(month)) errors.month = "Choose a month";
  const kind = String(formData.get("kind") ?? "");
  if (!KINDS.includes(kind)) errors.kind = "Choose a type";
  const description = String(formData.get("description") ?? "").trim();
  if (description.length < 2) errors.description = "Say what it is, e.g. Factory rent";
  const amountPaisa = readAmount(formData, errors);
  if (Object.keys(errors).length) return { error: "Please fix the highlighted fields.", fieldErrors: errors };

  await db.$transaction(async (tx) => {
    const o = await tx.monthlyOverhead.create({ data: { month, kind, description, amountPaisa, createdById: session.userId } });
    await writeAudit(tx, { userId: session.userId, action: "CREATE", entityType: "MonthlyOverhead", entityId: o.id, details: { month, kind, description, amountPaisa } });
  });
  refresh();
  return { ok: true };
}

export async function deleteMonthlyOverhead(overheadId) {
  const session = await requireRole(EDIT_ROLES.monthlyOverheads);
  const o = await db.monthlyOverhead.findUnique({ where: { id: overheadId } });
  if (!o) return;
  await db.$transaction(async (tx) => {
    await tx.monthlyOverhead.delete({ where: { id: overheadId } });
    await writeAudit(tx, { userId: session.userId, action: "DELETE", entityType: "MonthlyOverhead", entityId: overheadId, details: { month: o.month, description: o.description, amountPaisa: o.amountPaisa } });
  });
  refresh();
}

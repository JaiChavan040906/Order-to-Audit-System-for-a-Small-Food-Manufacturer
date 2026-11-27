"use server";

// Production runs. Every stock change goes through postMovement() inside one
// transaction with the run itself and its audit row.
//
//   startRun     -> run IN_PROGRESS, raw materials issued (PRODUCTION_ISSUE)
//   completeRun  -> packaging issued, good packets received (PRODUCTION_OUTPUT)
//   cancelRun    -> everything reversed exactly, run kept as CANCELLED
//
// Finished goods are valued at the material cost of the run (raw + packaging,
// at weighted average). Labour and fuel are added in the costing report, so
// the stock ledger never has to be revalued after the event.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { postMovement, StockError } from "@/lib/stock";
import { writeAudit } from "@/lib/audit";
import { nextDocNumber } from "@/lib/numbering";
import { toBase } from "@/lib/units";
import { parseScaled } from "@/lib/decimal";
import { expectedOutput } from "@/lib/production";
import { onHandFor, reservedFor } from "@/lib/salesDesk";
import { istDayStart, toDateInput } from "@/lib/dates";

function failed(errors) {
  return { error: "Please fix the highlighted fields.", fieldErrors: errors };
}

function readDate(errors, field, text, notBefore) {
  try {
    if (text > toDateInput()) throw new Error("Date cannot be in the future");
    const d = istDayStart(text);
    if (notBefore && d < notBefore) throw new Error("Cannot be before the run started");
    return d;
  } catch (e) {
    errors[field] = e.message;
    return null;
  }
}

function refresh(runId) {
  revalidatePath("/production");
  if (runId) revalidatePath(`/production/runs/${runId}`);
  revalidatePath("/stock");
}

// ---------------------------------------------------------------------------
// Step 1: start a run and issue raw materials
// ---------------------------------------------------------------------------

export async function startRun(_prevState, formData) {
  const session = await requireRole(EDIT_ROLES.production);
  const f = (name) => String(formData.get(name) ?? "").trim();
  const errors = {};

  const bom = await db.bom.findFirst({
    where: { id: Number(f("bomId")) || 0, active: true },
    include: { outputItem: true, lines: { include: { material: { include: { extraUnits: true } } } } },
  });
  if (!bom) errors.bomId = "Choose a recipe (BOM)";

  const date = readDate(errors, "date", f("date"));

  let batchesMilli = null;
  try {
    batchesMilli = parseScaled(f("batches"), 1000);
    if (batchesMilli === 0) throw new Error("Batches must be more than zero");
  } catch (e) {
    errors.batches = e.message;
  }

  // Actual raw material issued, typed per material: qty_<itemId>, unit_<itemId>
  const issues = [];
  for (const line of bom?.lines ?? []) {
    if (line.material.type !== "RAW") continue;
    const key = `qty_${line.materialItemId}`;
    try {
      const qty = toBase(line.material, f(key), f(`unit_${line.materialItemId}`));
      issues.push({ line, qty });
    } catch (e) {
      errors[key] = e.message;
    }
  }

  if (Object.keys(errors).length) return failed(errors);

  let runId;
  try {
    runId = await db.$transaction(async (tx) => {
      const number = await nextDocNumber(tx, "PRD", date);
      const run = await tx.productionRun.create({
        data: {
          number, date, bomId: bom.id, outputItemId: bom.outputItemId, batchesMilli,
          bomBatchOutputQty: bom.batchOutputQty, toleranceBp: bom.toleranceBp,
          expectedOutput: expectedOutput(bom.batchOutputQty, batchesMilli),
          notes: f("notes") || null, createdById: session.userId,
          // Copy every BOM line so the plan is frozen for this run.
          lines: { create: bom.lines.map((l) => ({ materialItemId: l.materialItemId, qtyPerBatch: l.qtyPerBatch })) },
        },
      });

      let cost = 0;
      for (const { line, qty } of issues) {
        let valuePaisa = 0;
        if (qty > 0) {
          const m = await postMovement(tx, {
            itemId: line.materialItemId, date, qty: -qty, sourceType: "PRODUCTION_ISSUE",
            sourceId: run.id, sourceRef: number, note: `Issued for ${bom.outputItem.name}`, userId: session.userId,
          });
          valuePaisa = -m.valuePaisa;
        }
        cost += valuePaisa;
        await tx.productionRunLine.update({
          where: { runId_materialItemId: { runId: run.id, materialItemId: line.materialItemId } },
          data: { actualQty: qty, valuePaisa },
        });
      }
      await tx.productionRun.update({ where: { id: run.id }, data: { materialCostPaisa: cost } });
      await writeAudit(tx, {
        userId: session.userId, action: "CREATE", entityType: "ProductionRun", entityId: run.id,
        details: { number, bom: bom.name, batchesMilli, issued: issues.map((i) => ({ itemId: i.line.materialItemId, qty: i.qty })) },
      });
      return run.id;
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }

  refresh(runId);
  redirect(`/production/runs/${runId}`);
}

// ---------------------------------------------------------------------------
// Step 2: complete a run: good output, packaging used, damaged pieces
// ---------------------------------------------------------------------------

export async function completeRun(runId, _prevState, formData) {
  const session = await requireRole(EDIT_ROLES.production);
  const f = (name) => String(formData.get(name) ?? "").trim();
  const errors = {};

  const run = await db.productionRun.findUnique({
    where: { id: runId },
    include: {
      outputItem: { include: { extraUnits: true } },
      lines: { include: { material: { include: { extraUnits: true } } } },
    },
  });
  if (!run) return { error: "Run not found." };
  if (run.status !== "IN_PROGRESS") return { error: "This run is not in progress." };

  const completedDate = readDate(errors, "completedDate", f("completedDate"), run.date);

  let actualOutput = null;
  try {
    actualOutput = toBase(run.outputItem, f("actualOutput"), f("outputUnit"));
  } catch (e) {
    errors.actualOutput = e.message;
  }

  const packaging = [];
  for (const line of run.lines) {
    if (line.material.type !== "PACKAGING") continue;
    const id = line.materialItemId;
    try {
      const qty = toBase(line.material, f(`qty_${id}`), line.material.displayUnitCode);
      const wastage = f(`waste_${id}`) ? toBase(line.material, f(`waste_${id}`), line.material.displayUnitCode) : 0;
      if (wastage > qty) throw new Error("Damaged cannot be more than the total used");
      packaging.push({ line, qty, wastage });
    } catch (e) {
      errors[`qty_${id}`] = e.message;
    }
  }

  if (Object.keys(errors).length) return failed(errors);

  try {
    await db.$transaction(async (tx) => {
      // Re-check inside the transaction so two people cannot complete it twice.
      const fresh = await tx.productionRun.findUnique({ where: { id: runId } });
      if (fresh.status !== "IN_PROGRESS") throw new StockError("This run was already completed or cancelled.");

      let cost = fresh.materialCostPaisa;
      for (const { line, qty, wastage } of packaging) {
        let valuePaisa = 0;
        if (qty > 0) {
          const m = await postMovement(tx, {
            itemId: line.materialItemId, date: completedDate, qty: -qty, sourceType: "PRODUCTION_ISSUE",
            sourceId: run.id, sourceRef: run.number,
            note: wastage ? `Packing ${run.outputItem.name}; ${wastage} damaged` : `Packing ${run.outputItem.name}`,
            userId: session.userId,
          });
          valuePaisa = -m.valuePaisa;
        }
        cost += valuePaisa;
        await tx.productionRunLine.update({
          where: { id: line.id },
          data: { actualQty: qty, wastageQty: wastage, valuePaisa },
        });
      }

      // Good packets into finished stock, carrying the full material cost.
      if (actualOutput > 0) {
        await postMovement(tx, {
          itemId: run.outputItemId, date: completedDate, qty: actualOutput, valuePaisa: cost,
          sourceType: "PRODUCTION_OUTPUT", sourceId: run.id, sourceRef: run.number,
          note: `Good output of ${run.number}`, userId: session.userId,
        });
      }

      await tx.productionRun.update({
        where: { id: run.id },
        data: {
          status: "COMPLETED", completedDate, actualOutput, materialCostPaisa: cost,
          scrapNote: f("scrapNote") || null, completedById: session.userId,
        },
      });
      await writeAudit(tx, {
        userId: session.userId, action: "COMPLETE", entityType: "ProductionRun", entityId: run.id,
        details: {
          number: run.number, actualOutput, materialCostPaisa: cost,
          packaging: packaging.map((p) => ({ itemId: p.line.materialItemId, qty: p.qty, wastage: p.wastage })),
        },
      });
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }

  refresh(runId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Cancel: reverse every movement of the run exactly. The run is kept.
// ---------------------------------------------------------------------------

export async function cancelRun(runId, _prevState, formData) {
  const session = await requireRole(EDIT_ROLES.productionCancel);
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a reason for cancelling." };

  try {
    await db.$transaction(async (tx) => {
      const run = await tx.productionRun.findUnique({ where: { id: runId }, include: { lines: true } });
      if (!run) throw new StockError("Run not found.");
      if (run.status === "CANCELLED") throw new StockError("This run is already cancelled.");

      const today = istDayStart(toDateInput());
      const ref = `${run.number} (cancelled)`;
      // Take the finished packets back out first. Refused if they were sold,
      // or if they are promised to approved orders that are not dispatched yet.
      if (run.status === "COMPLETED" && run.actualOutput > 0) {
        await tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${run.outputItemId} FOR UPDATE`;
        const onHand = (await onHandFor(tx, [run.outputItemId]))[run.outputItemId] ?? 0;
        const reserved = (await reservedFor(tx, [run.outputItemId]))[run.outputItemId] ?? 0;
        if (onHand - reserved < run.actualOutput) {
          throw new StockError(
            `only ${Math.max(0, onHand - reserved)} of its ${run.actualOutput} packets are free (${onHand} in stock, ${reserved} promised to approved orders)`
          );
        }
        await postMovement(tx, {
          itemId: run.outputItemId, date: today, qty: -run.actualOutput, valuePaisa: -run.materialCostPaisa,
          reversal: true, sourceType: "PRODUCTION_OUTPUT", sourceId: run.id, sourceRef: ref,
          note: `Cancelled: ${reason}`, userId: session.userId,
        });
      }
      // Return every issued material at the value it went out at.
      for (const line of run.lines) {
        if (!line.actualQty) continue;
        await postMovement(tx, {
          itemId: line.materialItemId, date: today, qty: line.actualQty, valuePaisa: line.valuePaisa,
          sourceType: "PRODUCTION_ISSUE", sourceId: run.id, sourceRef: ref,
          note: `Returned: ${reason}`, userId: session.userId,
        });
      }
      await tx.productionRun.update({
        where: { id: run.id },
        data: { status: "CANCELLED", cancelReason: reason, cancelledAt: new Date(), cancelledById: session.userId },
      });
      await writeAudit(tx, {
        userId: session.userId, action: "CANCEL", entityType: "ProductionRun", entityId: run.id,
        details: { number: run.number, previousStatus: run.status, reason },
      });
    });
  } catch (e) {
    if (e instanceof StockError) return { error: `Cannot cancel: ${e.message}` };
    throw e;
  }

  refresh(runId);
  return { ok: true };
}

// Audit trail: one row per business change, written in the same database
// transaction as the change itself, so a change can never happen unlogged.
import "server-only";

export async function writeAudit(tx, { userId, action, entityType, entityId, details }) {
  await tx.auditLog.create({
    data: { userId: userId ?? null, action, entityType, entityId, details: details ?? undefined },
  });
}

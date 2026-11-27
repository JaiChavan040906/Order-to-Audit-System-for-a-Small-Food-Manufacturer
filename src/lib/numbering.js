// Next document number for a financial year, e.g. PUR/2026-27/0001.
// Call inside the transaction that creates the document: the counter row is
// incremented atomically and rolled back if the document is not saved, so
// numbers are sequential with no gaps or repeats.
import "server-only";
import { fyLabel, formatDocNumber } from "@/lib/gst";
import { toDateInput } from "@/lib/dates";

export async function nextDocNumber(tx, docType, date) {
  const fy = fyLabel(toDateInput(date));
  const seq = await tx.documentSequence.upsert({
    where: { docType_fy: { docType, fy } },
    create: { docType, fy, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return formatDocNumber(docType, fy, seq.lastNumber);
}

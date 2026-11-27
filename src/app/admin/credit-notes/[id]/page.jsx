import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";

// A credit note is shown on the invoice it cancels.
export default async function CreditNotePage({ params }) {
  const { id } = await params;
  const note = await db.creditNote.findUnique({ where: { id: Number(id) || 0 }, select: { invoiceId: true } });
  if (!note) notFound();
  redirect(`/admin/invoices/${note.invoiceId}#credit-note`);
}

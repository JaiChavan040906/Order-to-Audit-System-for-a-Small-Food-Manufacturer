import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { EDIT_ROLES } from "@/lib/roles";
import { toDateInput } from "@/lib/dates";
import { openInvoices } from "@/lib/receivablesDb";
import { PageHeader } from "@/components/ui";
import PaymentForm from "./PaymentForm";

export const metadata = { title: "Record payment | Sales" };

export default async function NewPaymentPage({ searchParams }) {
  await requireRole(EDIT_ROLES.sales);
  const params = await searchParams;
  const customers = await db.customer.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  // Unpaid invoices of every customer, for the live "this will pay" preview.
  const open = Object.fromEntries(
    await Promise.all(
      customers.map(async (c) => [
        c.id,
        (await openInvoices(db, c.id)).map((i) => ({ id: i.id, number: i.number, date: toDateInput(i.date), outstanding: i.outstanding })),
      ])
    )
  );

  return (
    <>
      <PageHeader title="Record a payment" subtitle="Money received from a customer. It is set against their oldest unpaid invoices first." />
      <PaymentForm
        customers={customers.map((c) => ({ id: c.id, name: c.name }))}
        open={open}
        today={toDateInput()}
        initialCustomerId={params.customerId ?? ""}
      />
    </>
  );
}

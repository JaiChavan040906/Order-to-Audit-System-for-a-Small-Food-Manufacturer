// GET /admin/receivables/export -> outstanding by customer with ageing (CSV).
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { paisaToRupees } from "@/lib/money";
import { AGE_BUCKETS } from "@/lib/receivables";
import { customerBalances } from "@/lib/receivablesDb";
import { toDateInput } from "@/lib/dates";
import { csvResponse } from "@/lib/csv";

export async function GET() {
  await requireRole(SECTION_ROLES["/admin"]);
  const rows = await customerBalances();
  const today = toDateInput();
  const headers = [
    "Customer", "Code", "GSTIN", "Credit days", "Invoiced (Rs)", "Credit notes (Rs)", "Received (Rs)",
    ...AGE_BUCKETS.map((b) => `${b.label} (Rs)`), "Outstanding (Rs)", "Overdue (Rs)", "Advance held (Rs)",
  ];
  const data = rows.map((r) => [
    r.customer.name, r.customer.code, r.customer.gstin ?? "", r.customer.creditDays,
    paisaToRupees(r.invoiced), paisaToRupees(r.credited), paisaToRupees(r.received),
    ...AGE_BUCKETS.map((b) => paisaToRupees(r.buckets[b.key])),
    paisaToRupees(r.total), paisaToRupees(r.overdue), paisaToRupees(Math.max(0, -r.balance)),
  ]);
  return csvResponse(`outstanding-ageing_${today}.csv`, headers, data);
}

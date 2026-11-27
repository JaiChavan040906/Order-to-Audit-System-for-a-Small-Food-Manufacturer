import "server-only";
import { db } from "@/lib/db";

export const INVOICE_INCLUDE = {
  order: { select: { id: true, number: true } },
  customer: { select: { phone: true, email: true } },
  createdBy: { select: { name: true } },
  dispatchedBy: { select: { name: true } },
  lines: { orderBy: { id: "asc" } },
  allocations: {
    where: { payment: { status: "POSTED" } },
    include: { payment: { select: { id: true, number: true, date: true, mode: true } } },
    orderBy: { id: "asc" },
  },
  creditNote: { include: { createdBy: { select: { name: true } } } },
};

export function loadInvoice(where) {
  return db.invoice.findUnique({ where, include: INVOICE_INCLUDE });
}

export function loadCompany() {
  return db.company.findUniqueOrThrow({ where: { id: 1 } });
}

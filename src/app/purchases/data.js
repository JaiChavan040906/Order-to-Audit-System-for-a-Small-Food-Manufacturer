// Purchase register query, shared by the page and the CSV export.
import "server-only";
import { db } from "@/lib/db";
import { istDayEnd, istDayStart } from "@/lib/dates";

export async function purchaseRegister({ from, to, supplierId }) {
  return db.purchase.findMany({
    where: {
      date: { gte: istDayStart(from), lt: istDayEnd(to) },
      ...(supplierId ? { supplierId } : {}),
    },
    include: {
      supplier: true,
      lines: { include: { item: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
    },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
}

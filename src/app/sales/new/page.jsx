import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { stateName } from "@/lib/gst";
import OrderForm from "./OrderForm";

export const metadata = { title: "New order | Salesman" };

// Everything the order screen needs is sent with the page, so once it has
// loaded the salesman can take an order with no network at all.
export default async function NewOrderPage() {
  const session = await requireRole(["SALESMAN"]);
  const [customers, products, company] = await Promise.all([
    db.customer.findMany({ where: { salesmanId: session.userId, active: true }, orderBy: { name: "asc" } }),
    db.item.findMany({
      where: { type: "FINISHED", active: true, sellingPricePaisa: { not: null } },
      include: { extraUnits: true },
      orderBy: { name: "asc" },
    }),
    db.company.findUniqueOrThrow({ where: { id: 1 } }),
  ]);

  return (
    <OrderForm
      userId={session.userId}
      companyState={company.stateCode}
      customers={customers.map((c) => ({
        id: c.id, name: c.name, type: c.type, stateCode: c.stateCode, place: stateName(c.stateCode),
      }))}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        ratePaisa: p.sellingPricePaisa,
        gstRateBp: p.gstRateBp,
        cartonSize: p.extraUnits.find((u) => u.unitCode === "CTN")?.factor ?? null,
      }))}
    />
  );
}

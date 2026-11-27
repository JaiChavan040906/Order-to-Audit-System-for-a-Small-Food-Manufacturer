// Headline numbers for the home and dashboard screens. Every figure comes
// from the same tables and helpers as the detailed screens, so they agree.
import "server-only";
import { db } from "@/lib/db";
import { analyseRun } from "@/lib/production";
import { customerBalances } from "@/lib/receivablesDb";
import { currentMonth, istDayEnd, istDayStart, toDateInput } from "@/lib/dates";

// Items whose current stock is below their reorder level.
export async function lowStockItems() {
  const [items, balances] = await Promise.all([
    db.item.findMany({ where: { active: true, reorderLevel: { not: null } }, include: { extraUnits: true } }),
    db.stockMovement.groupBy({ by: ["itemId"], _sum: { qty: true } }),
  ]);
  const qty = Object.fromEntries(balances.map((b) => [b.itemId, b._sum.qty ?? 0]));
  return items
    .map((i) => ({ item: i, qty: qty[i.id] ?? 0 }))
    .filter((r) => r.qty < r.item.reorderLevel);
}

// Current balance and value of everything, and of finished goods.
export async function stockTotals() {
  const rows = await db.stockMovement.groupBy({ by: ["itemId"], _sum: { qty: true, valuePaisa: true } });
  const items = await db.item.findMany({ where: { id: { in: rows.map((r) => r.itemId) } }, include: { extraUnits: true } });
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  let value = 0;
  const finished = [];
  for (const r of rows) {
    value += r._sum.valuePaisa ?? 0;
    const item = byId[r.itemId];
    if (item?.type === "FINISHED") finished.push({ item, qty: r._sum.qty ?? 0, valuePaisa: r._sum.valuePaisa ?? 0 });
  }
  return { valuePaisa: value, finished };
}

// Orders by status, and today's orders.
export async function orderTotals() {
  const today = toDateInput();
  const [byStatus, todays] = await Promise.all([
    db.salesOrder.groupBy({ by: ["status"], _count: true, _sum: { totalPaisa: true } }),
    db.salesOrder.aggregate({
      where: { orderedAt: { gte: istDayStart(today), lt: istDayEnd(today) }, status: { notIn: ["REJECTED", "CANCELLED"] } },
      _count: true,
      _sum: { totalPaisa: true },
    }),
  ]);
  const status = Object.fromEntries(byStatus.map((s) => [s.status, { count: s._count, totalPaisa: s._sum.totalPaisa ?? 0 }]));
  return { status, todayCount: todays._count, todayPaisa: todays._sum.totalPaisa ?? 0 };
}

export async function pendingOrders(limit = 10) {
  return db.salesOrder.findMany({
    where: { status: "SUBMITTED" },
    include: { customer: true, salesman: { select: { name: true } } },
    orderBy: { orderedAt: "asc" },
    take: limit,
  });
}

// Production this month: runs in progress, and variance alerts on completed runs.
export async function productionThisMonth() {
  const { from, to } = currentMonth();
  const runs = await db.productionRun.findMany({
    where: { date: { gte: istDayStart(from), lt: istDayEnd(to) }, status: { not: "CANCELLED" } },
    include: { outputItem: true, lines: { include: { material: true } } },
    orderBy: { date: "desc" },
  });
  const analysed = runs.map((r) => ({
    run: r,
    analysis: analyseRun(r, r.lines.map((l) => ({ ...l, materialType: l.material.type }))),
  }));
  return {
    inProgress: analysed.filter((a) => a.run.status === "IN_PROGRESS"),
    completed: analysed.filter((a) => a.run.status === "COMPLETED"),
    alerts: analysed.filter((a) => a.run.status === "COMPLETED" && a.analysis.flagCount > 0),
  };
}

// Orders per day for the last `days` days (IST), for the trend chart.
// Refused and cancelled orders are left out.
export async function ordersByDay(days = 14) {
  const end = toDateInput();
  const start = new Date(istDayStart(end).getTime() - (days - 1) * 86400000);
  const orders = await db.salesOrder.findMany({
    where: { orderedAt: { gte: start, lt: istDayEnd(end) }, status: { notIn: ["REJECTED", "CANCELLED"] } },
    select: { orderedAt: true, totalPaisa: true },
  });
  const buckets = [];
  for (let i = 0; i < days; i++) {
    const day = toDateInput(new Date(start.getTime() + i * 86400000));
    buckets.push({ day, count: 0, totalPaisa: 0 });
  }
  const byDay = Object.fromEntries(buckets.map((b) => [b.day, b]));
  for (const o of orders) {
    const b = byDay[toDateInput(o.orderedAt)];
    if (b) {
      b.count += 1;
      b.totalPaisa += o.totalPaisa;
    }
  }
  return buckets;
}

// Stock health of every raw and packaging material against its reorder level.
//   LOW   below the reorder level        (reorder now)
//   WATCH within 1.5x the reorder level  (reorder soon)
//   OK    otherwise
export async function stockHealth() {
  const [items, balances] = await Promise.all([
    db.item.findMany({
      where: { active: true, type: { in: ["RAW", "PACKAGING"] } },
      include: { extraUnits: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    }),
    db.stockMovement.groupBy({ by: ["itemId"], _sum: { qty: true } }),
  ]);
  const qty = Object.fromEntries(balances.map((b) => [b.itemId, b._sum.qty ?? 0]));
  return items.map((item) => {
    const q = qty[item.id] ?? 0;
    const level = item.reorderLevel;
    const status = level == null ? "OK" : q < level ? "LOW" : q * 2 < level * 3 ? "WATCH" : "OK";
    return { item, qty: q, reorderLevel: level, status };
  });
}

// What the bell in the top bar shows, per role. Each alert links to the
// screen where it can be dealt with.
export async function alertsFor(role) {
  const alerts = [];
  const wants = (roles) => roles.includes(role);

  if (wants(["ADMIN", "OWNER"])) {
    const waiting = await db.salesOrder.count({ where: { status: "SUBMITTED" } });
    if (waiting) alerts.push({ tone: "amber", text: `${waiting} order${waiting > 1 ? "s" : ""} waiting for approval`, href: "/admin" });
  }
  if (wants(["ADMIN", "PRODUCTION", "OWNER"])) {
    const low = await lowStockItems();
    for (const l of low) alerts.push({ tone: "red", text: `${l.item.name} is below its reorder level`, href: `/stock/ledger/${l.item.id}` });
    const prod = await productionThisMonth();
    for (const a of prod.alerts) alerts.push({ tone: "red", text: `${a.run.number}: ${a.analysis.flagCount} variance${a.analysis.flagCount > 1 ? "s" : ""} beyond tolerance`, href: `/production/runs/${a.run.id}` });
    for (const a of prod.inProgress) alerts.push({ tone: "blue", text: `${a.run.number} is in progress (not yet packed)`, href: `/production/runs/${a.run.id}` });
  }
  if (wants(["ADMIN", "ACCOUNTANT", "OWNER"])) {
    for (const r of await customerBalances()) {
      if (r.overdue > 0) alerts.push({ tone: "amber", text: `${r.customer.name} has overdue dues`, href: `/admin/receivables/${r.customer.id}` });
    }
  }
  return alerts;
}

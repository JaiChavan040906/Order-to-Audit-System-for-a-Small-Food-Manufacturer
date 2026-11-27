// GET /stock/export/ledger/:itemId?from=&to= -> CSV of every movement
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { itemLedger } from "@/lib/stock";
import { MOVEMENT_LABEL } from "@/lib/valuation";
import { qtyInUnit } from "@/lib/units";
import { paisaToRupees } from "@/lib/money";
import { istDayEnd, istDayStart, periodFromParams, toDateInput } from "@/lib/dates";
import { csvResponse } from "@/lib/csv";

export async function GET(request, { params }) {
  await requireRole(SECTION_ROLES["/stock"]);
  const { itemId } = await params;
  const { from, to } = periodFromParams(Object.fromEntries(request.nextUrl.searchParams));
  const ledger = await itemLedger(Number(itemId) || 0, {
    fromDate: istDayStart(from),
    toDateExclusive: istDayEnd(to),
  });
  if (!ledger) return new Response("Item not found", { status: 404 });

  const { item, openingQty, openingValue, rows } = ledger;
  const unit = item.displayUnitCode;
  const q = (n) => qtyInUnit(item, n, unit);

  const headers = ["Date", "Movement", "Source document", `In (${unit})`, `Out (${unit})`,
    `Balance (${unit})`, "Value moved (Rs)", "Balance value (Rs)", "By", "Note"];
  const data = [
    [from, "Balance brought forward", "", "", "", q(openingQty), "", paisaToRupees(openingValue), "", ""],
    ...rows.map((m) => [
      toDateInput(m.date),
      MOVEMENT_LABEL[m.sourceType],
      m.sourceRef,
      m.qty > 0 ? q(m.qty) : "",
      m.qty < 0 ? q(-m.qty) : "",
      q(m.balanceQty),
      paisaToRupees(m.valuePaisa),
      paisaToRupees(m.balanceValue),
      m.createdBy?.name ?? "",
      m.note ?? "",
    ]),
  ];

  return csvResponse(`stock-ledger_${item.code}_${from}_to_${to}.csv`, headers, data);
}

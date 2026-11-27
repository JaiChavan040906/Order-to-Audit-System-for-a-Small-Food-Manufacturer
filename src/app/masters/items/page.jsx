import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatINR, bpToPercent } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Items | Masters" };

const TYPE_LABEL = { RAW: "Raw materials", PACKAGING: "Packaging", FINISHED: "Finished goods" };

export default async function ItemsPage() {
  const session = await getSession();
  const editable = canEdit(session.role, "masters");
  const items = await db.item.findMany({
    include: { extraUnits: true },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });

  const columns = [
    { key: "code", label: "Code", render: (i) => <span className="font-mono text-xs">{i.code}</span> },
    {
      key: "name",
      label: "Name",
      render: (i) => (
        <>
          {editable ? <Link className="text-emerald-800 underline" href={`/masters/items/${i.id}`}>{i.name}</Link> : i.name}
          {!i.active && <> <Badge>inactive</Badge></>}
        </>
      ),
    },
    {
      key: "unit",
      label: "Unit",
      render: (i) =>
        `${i.displayUnitCode} (stored in ${i.baseUnitCode})` +
        i.extraUnits.map((u) => `, 1 ${u.unitCode} = ${u.factor} ${i.baseUnitCode}`).join(""),
    },
    { key: "hsnCode", label: "HSN" },
    { key: "gst", label: "GST", align: "right", render: (i) => `${bpToPercent(i.gstRateBp)}%` },
    {
      key: "price",
      label: "Selling price",
      align: "right",
      render: (i) => (i.sellingPricePaisa != null ? formatINR(i.sellingPricePaisa) : "—"),
    },
    {
      key: "reorder",
      label: "Reorder level",
      align: "right",
      render: (i) => (i.reorderLevel != null ? formatQty(i, i.reorderLevel) : "—"),
    },
  ];

  return (
    <>
      <PageHeader title="Items">
        {editable && <ButtonLink href="/masters/items/new">New item</ButtonLink>}
      </PageHeader>
      <div className="space-y-4">
        {Object.entries(TYPE_LABEL).map(([type, label]) => (
          <Card key={type}>
            <h2 className="mb-2 font-semibold">{label}</h2>
            <Table columns={columns} rows={items.filter((i) => i.type === type)} />
          </Card>
        ))}
      </div>
    </>
  );
}

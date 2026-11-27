import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { bpToPercent } from "@/lib/money";
import { factorFor, formatQty } from "@/lib/units";
import { formatScaled } from "@/lib/decimal";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "BOM | Masters" };

// Standard quantity per packet, shown with 3 decimals of the display unit
// (e.g. 40 kg / 200 packets = 0.2 kg). Display only, never stored.
function perPacket(material, qtyPerBatch, batchOutputQty) {
  const factor = factorFor(material, material.displayUnitCode);
  const scaled = Math.round((qtyPerBatch * 1000) / batchOutputQty / factor); // in 1/1000 display unit
  return `${formatScaled(scaled, 1000)} ${material.displayUnitCode}`;
}

export default async function BomsPage() {
  const session = await getSession();
  const editable = canEdit(session.role, "bom");
  const boms = await db.bom.findMany({
    include: {
      outputItem: { include: { extraUnits: true } },
      lines: { include: { material: { include: { extraUnits: true } } }, orderBy: { id: "asc" } },
    },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader title="Bill of Materials (recipes)">
        {editable && <ButtonLink href="/masters/boms/new">New BOM</ButtonLink>}
      </PageHeader>
      {!boms.length && <Card><p className="text-sm text-slate-500">No BOM yet.</p></Card>}
      <div className="space-y-4">
        {boms.map((bom) => (
          <Card key={bom.id}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">
                  {bom.name} {!bom.active && <Badge>inactive</Badge>}
                </h2>
                <p className="text-sm text-slate-600">
                  Makes <strong>{bom.outputItem.name}</strong>. One batch is expected to give{" "}
                  <strong>{formatQty(bom.outputItem, bom.batchOutputQty)}</strong>
                  {bom.outputItem.extraUnits.length > 0 &&
                    ` (${formatQty(bom.outputItem, bom.batchOutputQty, bom.outputItem.extraUnits[0].unitCode)})`}
                  . Variance is flagged beyond <strong>{bpToPercent(bom.toleranceBp)}%</strong>.
                </p>
                {bom.notes && <p className="mt-1 text-xs text-slate-500">{bom.notes}</p>}
              </div>
              {editable && <ButtonLink href={`/masters/boms/${bom.id}`} variant="secondary">Edit</ButtonLink>}
            </div>
            <Table
              columns={[
                { key: "material", label: "Material", render: (l) => l.material.name },
                {
                  key: "type",
                  label: "Kind",
                  render: (l) => (l.material.type === "RAW" ? "Raw material" : "Packaging"),
                },
                { key: "qty", label: "Per batch", align: "right", render: (l) => formatQty(l.material, l.qtyPerBatch) },
                {
                  key: "perPacket",
                  label: "Per packet",
                  align: "right",
                  render: (l) => perPacket(l.material, l.qtyPerBatch, bom.batchOutputQty),
                },
              ]}
              rows={bom.lines}
            />
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Need help? <Link className="underline" href="/masters/items">Items</Link> lists every material and its unit.
      </p>
    </>
  );
}

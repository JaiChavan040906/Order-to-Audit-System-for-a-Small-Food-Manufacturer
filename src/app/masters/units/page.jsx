import { db } from "@/lib/db";
import { stateName } from "@/lib/gst";
import { Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Units & company | Masters" };

const DIMENSION_BASE = { MASS: "G", VOLUME: "ML", COUNT: "PCS / PKT" };

export default async function UnitsPage() {
  const [units, itemUnits, company] = await Promise.all([
    db.unit.findMany({ orderBy: [{ dimension: "asc" }, { factorToBase: "asc" }] }),
    db.itemUnit.findMany({ include: { item: true } }),
    db.company.findUnique({ where: { id: 1 } }),
  ]);

  return (
    <>
      <PageHeader title="Units & company" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-semibold">Units of measure</h2>
          <p className="mb-3 text-sm text-slate-600">
            Stock is always stored in the base unit as a whole number (grams, millilitres, pieces or
            packets), so quantities never drift through rounding.
          </p>
          <Table
            columns={[
              { key: "code", label: "Code" },
              { key: "name", label: "Name" },
              {
                key: "conv",
                label: "Conversion",
                render: (u) =>
                  u.factorToBase > 0
                    ? `1 ${u.code} = ${u.factorToBase} ${DIMENSION_BASE[u.dimension]}`
                    : "Set per item (below)",
              },
            ]}
            rows={units.map((u) => ({ ...u, id: u.code }))}
          />
          <h3 className="mb-2 mt-4 text-sm font-semibold">Item-specific pack units</h3>
          <Table
            columns={[
              { key: "item", label: "Item", render: (r) => r.item.name },
              { key: "conv", label: "Conversion", render: (r) => `1 ${r.unitCode} = ${r.factor} ${r.item.baseUnitCode}` },
            ]}
            rows={itemUnits.map((r) => ({ ...r, id: `${r.itemId}-${r.unitCode}` }))}
          />
        </Card>

        <Card>
          <h2 className="mb-2 font-semibold">Company (appears on invoices)</h2>
          {company ? (
            <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
              <dt className="text-slate-500">Name</dt><dd>{company.name}</dd>
              <dt className="text-slate-500">GSTIN</dt><dd className="font-mono">{company.gstin}</dd>
              <dt className="text-slate-500">State</dt><dd>{stateName(company.stateCode)} ({company.stateCode})</dd>
              <dt className="text-slate-500">Address</dt><dd>{company.address}</dd>
              <dt className="text-slate-500">Phone</dt><dd>{company.phone ?? "—"}</dd>
              <dt className="text-slate-500">Email</dt><dd>{company.email ?? "—"}</dd>
            </dl>
          ) : (
            <p className="text-sm text-slate-500">Run the seed script to load company details.</p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Customers in the same state get CGST + SGST; customers in other states get IGST.
          </p>
        </Card>
      </div>
    </>
  );
}

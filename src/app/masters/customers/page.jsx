import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { stateName } from "@/lib/gst";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Customers | Masters" };

export default async function CustomersPage() {
  const session = await getSession();
  const editable = canEdit(session.role, "masters");
  const customers = await db.customer.findMany({
    include: { salesman: true },
    orderBy: { name: "asc" },
  });
  // Same state as the factory -> intra-state supply -> CGST + SGST; else IGST.
  const company = await db.company.findUnique({ where: { id: 1 } });
  const isLocal = (c) => c.stateCode === company?.stateCode;

  const columns = [
    { key: "code", label: "Code", render: (c) => <span className="font-mono text-xs">{c.code}</span> },
    {
      key: "name",
      label: "Name",
      render: (c) => (
        <>
          {editable ? <Link className="text-emerald-800 underline" href={`/masters/customers/${c.id}`}>{c.name}</Link> : c.name}
          {!c.active && <> <Badge>inactive</Badge></>}
        </>
      ),
    },
    { key: "type", label: "Type", render: (c) => (c.type === "RETAILER" ? "Retailer" : "Distributor") },
    { key: "gstin", label: "GSTIN", render: (c) => c.gstin ?? <Badge tone="amber">unregistered</Badge> },
    {
      key: "state",
      label: "State (place of supply)",
      render: (c) => (
        <>
          {stateName(c.stateCode)}{" "}
          <Badge tone={isLocal(c) ? "green" : "blue"}>{isLocal(c) ? "CGST+SGST" : "IGST"}</Badge>
        </>
      ),
    },
    { key: "creditDays", label: "Credit days", align: "right" },
    { key: "salesman", label: "Salesman", render: (c) => c.salesman?.name ?? "—" },
  ];

  return (
    <>
      <PageHeader title="Customers">
        {editable && <ButtonLink href="/masters/customers/new">New customer</ButtonLink>}
      </PageHeader>
      <Card>
        <Table columns={columns} rows={customers} />
      </Card>
    </>
  );
}

import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { stateName } from "@/lib/gst";
import { Badge, ButtonLink, Card, PageHeader, Table } from "@/components/ui";

export const metadata = { title: "Suppliers | Masters" };

export default async function SuppliersPage() {
  const session = await getSession();
  const editable = canEdit(session.role, "masters");
  const suppliers = await db.supplier.findMany({ orderBy: { name: "asc" } });

  const columns = [
    { key: "code", label: "Code", render: (s) => <span className="font-mono text-xs">{s.code}</span> },
    {
      key: "name",
      label: "Name",
      render: (s) => (
        <>
          {editable ? <Link className="text-emerald-800 underline" href={`/masters/suppliers/${s.id}`}>{s.name}</Link> : s.name}
          {!s.active && <> <Badge>inactive</Badge></>}
        </>
      ),
    },
    { key: "gstin", label: "GSTIN", render: (s) => s.gstin ?? <Badge tone="amber">unregistered</Badge> },
    { key: "state", label: "State", render: (s) => stateName(s.stateCode) },
    { key: "phone", label: "Phone", render: (s) => s.phone ?? "—" },
  ];

  return (
    <>
      <PageHeader title="Suppliers">
        {editable && <ButtonLink href="/masters/suppliers/new">New supplier</ButtonLink>}
      </PageHeader>
      <Card>
        <Table columns={columns} rows={suppliers} />
      </Card>
    </>
  );
}

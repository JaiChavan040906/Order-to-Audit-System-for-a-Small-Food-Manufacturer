// GET /admin/invoices/:id/pdf -> the GST invoice as a PDF (signed-in staff).
import { requireRole } from "@/lib/auth";
import { SECTION_ROLES } from "@/lib/roles";
import { invoicePdf } from "@/lib/invoicePdf";
import { loadCompany, loadInvoice } from "../../data";

export async function GET(request, { params }) {
  await requireRole(SECTION_ROLES["/admin"]);
  const { id } = await params;
  const invoice = await loadInvoice({ id: Number(id) || 0 });
  if (!invoice) return new Response("Invoice not found", { status: 404 });

  const pdf = await invoicePdf({ invoice, company: await loadCompany() });
  const filename = `${invoice.number.replaceAll("/", "-")}.pdf`;
  const download = request.nextUrl.searchParams.get("download") === "1";
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
    },
  });
}

// GET /i/:token -> the customer's copy of an invoice as a PDF, no sign-in.
// The token is 18 random bytes made when the invoice was raised, so a link
// cannot be guessed; it only ever shows that one invoice.
import { invoicePdf } from "@/lib/invoicePdf";
import { loadCompany, loadInvoice } from "@/app/admin/invoices/data";

const TOKEN_RE = /^[A-Za-z0-9_-]{20,40}$/;

export async function GET(_request, { params }) {
  const { token } = await params;
  if (!TOKEN_RE.test(token)) return new Response("Not found", { status: 404 });
  const invoice = await loadInvoice({ shareToken: token });
  if (!invoice) return new Response("Not found", { status: 404 });

  const pdf = await invoicePdf({ invoice, company: await loadCompany() });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoice.number.replaceAll("/", "-")}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

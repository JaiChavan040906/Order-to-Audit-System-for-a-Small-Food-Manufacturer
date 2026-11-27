import { currentMonth } from "@/lib/dates";
import { Card, LinkTile, PageHeader } from "@/components/ui";

export const metadata = { title: "Reports | Accounts" };

// Every report opens for the current month; each one has a date filter and
// a CSV download for Excel.
export default function AccountsHome() {
  const { from, to } = currentMonth();
  const q = `?from=${from}&to=${to}`;

  const ready = [
    { href: `/accounts/sales${q}`, icon: "reports", title: "Sales register", text: "Invoices and credit notes, customer-wise and product-wise" },
    { href: `/accounts/gst${q}`, icon: "invoice", title: "GST summary", text: "GSTR-3B totals and GSTR-1 tables (B2B, B2C, credit notes, HSN)" },
    { href: `/stock${q}`, icon: "boxes", title: "Stock summary", text: "Opening, receipts, issues, adjustments and closing, with value" },
    { href: `/stock${q}`, icon: "rows", title: "Stock ledger", text: "Every movement of an item and its source document (open an item from the summary)" },
    { href: `/purchases${q}`, icon: "truck", title: "Purchase register", text: "Supplier bills with taxable value and GST" },
    { href: `/production${q}`, icon: "factory", title: "Production report", text: "Planned vs actual consumption, yield and wastage" },
    { href: `/costing${q}`, icon: "calculator", title: "Cost per packet", text: "Materials plus overheads per run and product, with margin" },
    { href: `/admin/receivables`, icon: "clock", title: "Outstanding and ageing", text: "What each customer owes, by age, with statements" },
    { href: `/admin/payments${q}`, icon: "wallet", title: "Collections", text: "Payments received, by mode" },
    { href: `/admin/invoices${q}`, icon: "invoice", title: "Invoices", text: "GST tax invoices raised, with PDF" },
  ];


  return (
    <>
      <PageHeader title="Reports" subtitle="Monthly figures for the accountant and auditor. Every report can be downloaded as CSV for Excel." />
      <div className="grid gap-4 sm:grid-cols-2">
        {ready.map((r) => <LinkTile key={r.title} {...r} />)}
      </div>
      <Card className="mt-6" title="Downloads and PDFs">
        <p className="text-sm text-slate-600">
          Every report opens for this month with a date filter. Use <strong>Download CSV</strong> for Excel, or{" "}
          <strong>Save as PDF</strong> on the report to print it (menus and filters are left out of the PDF).
        </p>
      </Card>
    </>
  );
}

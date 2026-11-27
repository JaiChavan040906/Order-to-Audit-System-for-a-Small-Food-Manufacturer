import "./globals.css";

export const metadata = {
  title: "Order-to-Audit | Snack Factory",
  description: "Orders, production, stock, GST billing and audit reports for a small food manufacturer",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}

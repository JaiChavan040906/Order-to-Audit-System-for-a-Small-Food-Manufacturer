import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// One friendly, very readable typeface for the whole app. next/font
// self-hosts it, so phones never fetch anything from Google.
const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-brand",
  display: "swap",
});

export const metadata = {
  title: "Order-to-Audit | Snack Factory",
  description: "Orders, production, stock, GST billing and audit reports for a small food manufacturer",
  icons: { icon: "/icon.svg" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#064e3b",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-screen bg-canvas text-slate-900 antialiased">{children}</body>
    </html>
  );
}

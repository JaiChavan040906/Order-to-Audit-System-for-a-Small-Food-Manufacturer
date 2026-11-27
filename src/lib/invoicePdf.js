// GST tax invoice as a PDF (A4), drawn with pdfkit.
//
// Fonts: Noto Sans. Its "latin" file has the letters but not the rupee sign,
// and its "latin-ext" file has the rupee sign, so amounts are drawn as two
// pieces: "₹" in latin-ext, the number in latin.
import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { formatINR, bpToPercent } from "@/lib/money";
import { stateName } from "@/lib/gst";
import { formatDate } from "@/lib/dates";
import { amountInWords } from "@/lib/words";

const FONT_DIR = path.join(process.cwd(), "node_modules", "@fontsource", "noto-sans", "files");
const FONTS = {
  reg: path.join(FONT_DIR, "noto-sans-latin-400-normal.woff"),
  bold: path.join(FONT_DIR, "noto-sans-latin-700-normal.woff"),
  rupee: path.join(FONT_DIR, "noto-sans-latin-ext-400-normal.woff"),
  rupeeBold: path.join(FONT_DIR, "noto-sans-latin-ext-700-normal.woff"),
};

const INK = "#0f172a";
const MUTED = "#64748b";
const LINE = "#e2e8f0";
const BRAND = "#065f46";

// "₹7,875.00" drawn right-aligned so it ends at x + width.
function money(doc, paisa, x, y, width, { bold = false, size = 9 } = {}) {
  const text = formatINR(paisa);
  const sign = text.startsWith("-") ? "-" : "";
  const number = text.replace(/^-?₹/, "");
  doc.fontSize(size);
  doc.font(bold ? "rupeeBold" : "rupee");
  const wSign = doc.widthOfString(`${sign}₹`);
  doc.font(bold ? "bold" : "reg");
  const wNum = doc.widthOfString(number);
  const start = x + width - wSign - wNum;
  doc.font(bold ? "rupeeBold" : "rupee").text(`${sign}₹`, start, y, { lineBreak: false });
  doc.font(bold ? "bold" : "reg").text(number, start + wSign, y, { lineBreak: false });
}

function label(doc, text, x, y, opts = {}) {
  doc.font(opts.bold ? "bold" : "reg").fontSize(opts.size ?? 9).fillColor(opts.color ?? INK).text(text, x, y, { lineBreak: false, ...opts });
}

export function invoicePdf({ invoice, company }) {
  const doc = new PDFDocument({ size: "A4", margin: 40, info: { Title: `Tax invoice ${invoice.number}`, Author: company.name } });
  for (const [name, file] of Object.entries(FONTS)) doc.registerFont(name, file);

  const chunks = [];
  doc.on("data", (c) => chunks.push(c));
  const done = new Promise((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const L = 40;
  const R = doc.page.width - 40;
  const W = R - L;

  // ---- Header -------------------------------------------------------------
  doc.rect(0, 0, doc.page.width, 6).fill(BRAND);
  label(doc, company.name, L, 34, { bold: true, size: 16, color: BRAND });
  doc.font("reg").fontSize(9).fillColor(MUTED).text(company.address, L, 56, { width: 300 });
  label(doc, `GSTIN ${company.gstin}  ·  State ${stateName(company.stateCode)} (${company.stateCode})`, L, doc.y + 2, { color: MUTED });
  if (company.phone || company.email) {
    label(doc, [company.phone, company.email].filter(Boolean).join("  ·  "), L, doc.y + 13, { color: MUTED });
  }

  label(doc, "TAX INVOICE", R - 200, 34, { bold: true, size: 15, width: 200, align: "right" });
  const meta = [
    ["Invoice no.", invoice.number],
    ["Invoice date", formatDate(invoice.date)],
    ["Order", invoice.order.number],
    ["Place of supply", `${stateName(invoice.customerStateCode)} (${invoice.customerStateCode})`],
  ];
  meta.forEach(([k, v], i) => {
    label(doc, k, R - 200, 58 + i * 13, { color: MUTED, width: 90 });
    label(doc, v, R - 110, 58 + i * 13, { bold: true, width: 110, align: "right" });
  });

  // ---- Bill to ------------------------------------------------------------
  let y = 125;
  doc.roundedRect(L, y, W, 62, 6).fill("#f8fafc");
  label(doc, "BILL TO", L + 12, y + 9, { bold: true, size: 7.5, color: MUTED });
  label(doc, invoice.customerName, L + 12, y + 21, { bold: true, size: 11 });
  doc.font("reg").fontSize(9).fillColor(MUTED).text(invoice.customerAddress ?? "", L + 12, y + 37, { width: 300, height: 12, ellipsis: true });
  label(doc, `GSTIN ${invoice.customerGstin ?? "Unregistered"}`, R - 212, y + 21, { width: 200, align: "right" });
  label(doc, invoice.interState ? "Inter-state supply: IGST" : "Intra-state supply: CGST + SGST", R - 212, y + 35, { color: MUTED, width: 200, align: "right" });

  // ---- Lines --------------------------------------------------------------
  y += 80;
  const cols = invoice.interState
    ? [["#", 18], ["Description", 142], ["HSN", 55], ["Qty", 48], ["Rate", 55], ["Taxable", 70], ["GST", 32], ["IGST", 45], ["Total", 50]]
    : [["#", 18], ["Description", 112], ["HSN", 52], ["Qty", 46], ["Rate", 52], ["Taxable", 66], ["GST", 30], ["CGST", 45], ["SGST", 45], ["Total", 49]];
  const scale = W / cols.reduce((s, c) => s + c[1], 0);
  const xs = [];
  let cx = L;
  for (const [, w] of cols) {
    xs.push([cx, w * scale]);
    cx += w * scale;
  }
  const rightCols = new Set(["Qty", "Rate", "Taxable", "GST", "CGST", "SGST", "IGST", "Total"]);

  doc.rect(L, y, W, 20).fill(BRAND);
  cols.forEach(([name], i) => {
    const [x, w] = xs[i];
    label(doc, name.toUpperCase(), x + 4, y + 6.5, { bold: true, size: 7, color: "#ffffff", width: w - 8, align: rightCols.has(name) ? "right" : "left" });
  });
  y += 20;

  invoice.lines.forEach((l, idx) => {
    const cells = {
      "#": String(idx + 1),
      Description: l.description,
      HSN: l.hsnCode ?? "",
      Qty: `${l.qty} PKT`,
      GST: `${bpToPercent(l.gstRateBp)}%`,
    };
    const amounts = { Rate: l.ratePaisa, Taxable: l.taxablePaisa, CGST: l.cgstPaisa, SGST: l.sgstPaisa, IGST: l.igstPaisa, Total: l.taxablePaisa + l.cgstPaisa + l.sgstPaisa + l.igstPaisa };
    cols.forEach(([name], i) => {
      const [x, w] = xs[i];
      if (name in amounts) money(doc, amounts[name], x + 4, y + 7, w - 8);
      else label(doc, cells[name], x + 4, y + 7, { width: w - 8, align: rightCols.has(name) ? "right" : "left" });
    });
    y += 24;
    doc.moveTo(L, y).lineTo(R, y).lineWidth(0.5).strokeColor(LINE).stroke();
  });

  // ---- Totals -------------------------------------------------------------
  y += 14;
  const tx = R - 210;
  const rows = [["Taxable value", invoice.taxablePaisa]];
  if (invoice.interState) rows.push([`IGST`, invoice.igstPaisa]);
  else rows.push(["CGST", invoice.cgstPaisa], ["SGST", invoice.sgstPaisa]);
  rows.forEach(([k, v]) => {
    label(doc, k, tx, y, { color: MUTED });
    money(doc, v, tx + 90, y, 120);
    y += 15;
  });
  doc.moveTo(tx, y).lineTo(R, y).lineWidth(0.8).strokeColor(INK).stroke();
  y += 7;
  label(doc, "Invoice total", tx, y + 1, { bold: true, size: 11 });
  money(doc, invoice.totalPaisa, tx + 90, y, 120, { bold: true, size: 12 });

  const wordsY = y - 30;
  label(doc, "Amount in words", L, wordsY, { bold: true, size: 7.5, color: MUTED });
  doc.font("bold").fontSize(9.5).fillColor(INK).text(amountInWords(invoice.totalPaisa), L, wordsY + 11, { width: 290 });

  // ---- Dispatch and footer ------------------------------------------------
  y += 45;
  if (invoice.dispatchDate) {
    label(doc, "DISPATCH", L, y, { bold: true, size: 7.5, color: MUTED });
    label(doc, `Dispatched on ${formatDate(invoice.dispatchDate)}${invoice.vehicleNo ? `  ·  Vehicle ${invoice.vehicleNo}` : ""}`, L, y + 11);
    y += 34;
  }
  if (invoice.status === "CANCELLED") {
    doc.save().rotate(-30, { origin: [300, 420] }).font("bold").fontSize(70).fillColor("#dc2626").opacity(0.15).text("CANCELLED", 90, 380).restore();
  }

  label(doc, `For ${company.name}`, R - 220, y + 10, { bold: true, width: 220, align: "right" });
  label(doc, "Authorised signatory", R - 220, y + 50, { color: MUTED, width: 220, align: "right" });
  doc.moveTo(R - 150, y + 46).lineTo(R, y + 46).lineWidth(0.5).strokeColor(MUTED).stroke();

  // The footer sits inside the bottom margin; lift the margin so pdfkit does
  // not start a new page for it.
  doc.page.margins.bottom = 0;
  label(doc, "This is a computer-generated invoice. Prices are per packet, before tax. Subject to the factory's terms of sale.",
    L, doc.page.height - 50, { color: MUTED, size: 7.5, width: W, align: "center" });

  doc.end();
  return done;
}

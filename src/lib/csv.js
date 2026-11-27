// CSV export that opens cleanly in Excel: UTF-8 with a byte-order mark (so the
// ₹ sign and Tamil names survive), CRLF line endings, and quoted fields.

function cell(value) {
  if (value == null) return "";
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((r) => r.map(cell).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}

// Response for a route handler: the browser downloads it as `filename`.
export function csvResponse(filename, headers, rows) {
  return new Response(toCsv(headers, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

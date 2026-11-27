"use client";

// Share the invoice: WhatsApp (wa.me link with a ready message), email
// (opens the mail app), or copy the link. Nothing is sent automatically:
// the admin's own WhatsApp or mail app sends it.
import { useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";

// Indian mobile numbers for wa.me: digits only, with the 91 country code.
function waNumber(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return "";
}

export default function ShareButtons({ shareUrl, phone, email, number, customer, company, total }) {
  const [copied, setCopied] = useState(false);
  const message = `Dear ${customer}, please find invoice ${number} for ${total} from ${company}: ${shareUrl}`;
  const wa = `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(message)}`;
  const mail = `mailto:${email ?? ""}?subject=${encodeURIComponent(`Invoice ${number} from ${company}`)}&body=${encodeURIComponent(message)}`;

  async function copy() {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const btn = "flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm";
  return (
    <div className="space-y-2">
      <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#128c4b] text-white hover:bg-[#0f7a41]`}>
        <MessageCircle size={17} aria-hidden /> Share on WhatsApp
      </a>
      <a href={mail} className={`${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
        <Mail size={17} aria-hidden /> Send by email
      </a>
      <button type="button" onClick={copy} className={`${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
        {copied ? <Check size={17} className="text-good" aria-hidden /> : <Copy size={17} aria-hidden />}
        {copied ? "Link copied" : "Copy link"}
      </button>
      {!waNumber(phone) && <p className="text-xs text-slate-500">No mobile number on file: WhatsApp will ask who to send it to.</p>}
    </div>
  );
}

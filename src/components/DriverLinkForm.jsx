"use client";

import { useState } from "react";
import { Check, Copy, Loader2, MessageCircle } from "lucide-react";

const field = "w-full text-base sm:text-sm px-3 py-2.5 bg-white border border-[#E8DDD0] rounded-lg text-[#1C1C1A]";

/** Creates a one-shipment driver link that expires in 48 hours. */
export default function DriverLinkForm({ orderId }) {
  const [form, setForm] = useState({ driverName: "", driverPhone: "", vehicleNumber: "" });
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/driver/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, ...form }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setLink(d.driverUrl);
    } catch (err) {
      setError(err.message || "Could not create the link.");
    } finally {
      setBusy(false);
    }
  };

  if (link) {
    const digits = form.driverPhone.replace(/\D/g, "");
    const wa = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(`KrisluxECO shipment link for ${form.driverName}. Open it to confirm pickup and share your location: ${link}`)}`;
    return (
      <div className="space-y-3 text-sm text-[#1C1C1A]">
        <p>Send this link only to {form.driverName}. It works for this shipment for 48 hours.</p>
        <p className="font-mono text-xs break-all p-3 bg-white border border-[#E8DDD0] rounded-lg">{link}</p>
        <div className="flex flex-wrap gap-2">
          <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f7a43] text-white font-semibold"><MessageCircle size={15} /> Send on WhatsApp</a>
          <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#E8DDD0] font-semibold">
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={create} className="space-y-3 text-sm text-[#1C1C1A]">
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="space-y-1"><span>Driver name</span><input required value={form.driverName} onChange={set("driverName")} className={field} /></label>
        <label className="space-y-1"><span>Driver phone</span><input required type="tel" value={form.driverPhone} onChange={set("driverPhone")} className={field} /></label>
        <label className="space-y-1"><span>Vehicle number</span><input value={form.vehicleNumber} onChange={set("vehicleNumber")} className={field} /></label>
      </div>
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      <button disabled={busy} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4A6741] text-white font-semibold disabled:opacity-60">{busy && <Loader2 size={14} className="animate-spin" />} Create driver link</button>
    </form>
  );
}

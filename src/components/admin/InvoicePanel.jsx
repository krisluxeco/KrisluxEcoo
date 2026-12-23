"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileCheck2, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { STATES, computeInvoice, invoiceProblems, stateOf } from "@/lib/invoice";
import { stageIndex } from "@/lib/trackingStages";

const money = (n) => `₹${(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const field = "w-full text-sm px-3 py-2 bg-white border border-[#E8DDD0] rounded-lg";
const dark = "inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#4A6741] text-white text-sm font-semibold rounded-lg disabled:opacity-50";
const light = "inline-flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#E8DDD0] text-sm font-medium rounded-lg hover:bg-[#FAF7F2] disabled:opacity-50";

/** Buyer invoice: enter prices, download the proforma, then issue one numbered tax invoice. */
export default function InvoicePanel({ order, onChanged }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const id = order._id;

  const accept = (d) => {
    setData(d);
    setForm(d.draft);
    // Open the form only when something still has to be filled in.
    setOpen(invoiceProblems(d.draft, d.company).some((p) => !p.includes("My profile")));
    setDirty(false);
  };
  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/invoice?orderId=${id}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      accept(d);
    } catch (err) {
      setMessage({ bad: true, text: err.message || "Could not load the invoice." });
    }
  }, [id]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, order.totalOrderValue, order.gstRatePct]);

  const act = async (action, extra = {}) => {
    setBusy(action);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/invoice", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: id, action, ...extra }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save. Please try again.");
      accept(d);
      setReason("");
      setMessage({ text: d.message });
      onChanged?.();
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setBusy("");
    }
  };

  if (!form) return message ? <p role="alert" className="text-sm text-rose-700">{message.text}</p> : <Loader2 className="animate-spin text-[#4A6741]" size={20} />;

  const live = data.invoices.find((i) => i.status === "ISSUED");
  const cancelled = data.invoices.filter((i) => i.status === "CANCELLED");
  const pdf = `/api/orders/${id}/documents?type=buyer_invoice`;
  const note = message && <p role={message.bad ? "alert" : "status"} className={`text-sm p-3 rounded-lg border ${message.bad ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>{message.text}</p>;
  const old = cancelled.length > 0 && <p className="text-xs text-[#6B6560]">Cancelled: {cancelled.map((i) => `${i.number} (${i.cancelReason})`).join(", ")}</p>;

  if (live) {
    return (
      <section className="space-y-3">
        <h4 className="text-sm font-semibold">Buyer invoice</h4>
        {note}
        <div className="p-4 border border-emerald-300 bg-emerald-50 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2.5"><FileCheck2 size={20} className="text-emerald-700 shrink-0 mt-0.5" /><div><p className="font-semibold">Tax invoice {live.number}</p><p className="text-sm text-[#6B6560]">Issued {new Date(live.issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} for {money(order.totalOrderValue)}</p></div></div>
          <a href={pdf} className={dark}><FileText size={15} /> Download</a>
        </div>
        <details className="text-sm">
          <summary className="font-medium text-rose-700 cursor-pointer">Mistake in this invoice?</summary>
          <div className="pt-2 space-y-2">
            <p className="text-[#6B6560]">An issued invoice cannot be edited. Cancel it, correct the details and issue a new one. If it is already in your GST return, ask your accountant about a credit note instead.</p>
            <div className="flex gap-2"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What is wrong?" aria-label="What is wrong?" className={field} /><button disabled={!!busy || !reason.trim()} onClick={() => act("cancel", { reason })} className={`${light} text-rose-700 shrink-0`}>Cancel invoice</button></div>
          </div>
        </details>
        {old}
      </section>
    );
  }

  const seller = data.company;
  const t = computeInvoice({ lines: form.lines, sellerState: seller.stateCode, buyerState: form.buyer.stateCode });
  const problems = invoiceProblems(form, seller);
  const packed = stageIndex(order.currentStage || "order_received") >= stageIndex("packed");
  const change = (next) => { setForm(next); setDirty(true); setMessage(null); };
  const buyer = (k) => (e) => {
    const v = k === "gstin" ? e.target.value.toUpperCase() : e.target.value;
    change({ ...form, buyer: { ...form.buyer, [k]: v, ...(k === "gstin" && stateOf(v) ? { stateCode: stateOf(v) } : {}) } });
  };
  const setLine = (n, k) => (e) => change({ ...form, lines: form.lines.map((l, i) => (i === n ? { ...l, [k]: e.target.value } : l)) });
  const cell = (n, k, label, props = {}) => (
    <label className="space-y-1 min-w-0"><span className="block text-xs text-[#6B6560]">{label}</span><input value={form.lines[n][k] ?? ""} onChange={setLine(n, k)} className={field} {...props} /></label>
  );

  return (
    <section className="space-y-3">
      <h4 className="text-sm font-semibold">Buyer invoice</h4>
      {note}
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="border border-[#E8DDD0] rounded-xl">
        <summary className="p-4 cursor-pointer text-sm font-medium">Prices, GST and buyer details{t.complete && <span className="font-semibold"> · {money(t.total)}</span>}</summary>
        <div className="px-4 pb-4 space-y-4 text-sm">
          {form.lines.map((l, n) => (
            <div key={n} className="p-3 bg-[#FAF7F2] rounded-lg space-y-2">
              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">{cell(n, "description", `${n + 1}. Description`, { maxLength: 200 })}</div>
                {n >= order.items.length && <button type="button" onClick={() => change({ ...form, lines: form.lines.filter((_, i) => i !== n) })} className={light} aria-label={`Remove line ${n + 1}`}><Trash2 size={15} /></button>}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                {cell(n, "quantity", "Quantity", { type: "number", min: 0, step: "any" })}
                {cell(n, "unit", "Unit", { maxLength: 8 })}
                {cell(n, "rate", "Price before GST", { type: "number", min: 0, step: "any" })}
                {cell(n, "gstRate", "GST %", { type: "number", min: 0, max: 40, step: "any" })}
                {cell(n, "hsn", "HSN code", { inputMode: "numeric", maxLength: 8 })}
              </div>
            </div>
          ))}
          <button type="button" onClick={() => change({ ...form, lines: [...form.lines, { description: "Shipping", hsn: "", quantity: 1, unit: "", rate: null, gstRate: form.lines[0]?.gstRate ?? null }] })} className={light}><Plus size={15} /> Add shipping or another charge</button>

          <div className="grid sm:grid-cols-2 gap-3">
            {[["name", "Buyer name"], ["contact", "Contact person and phone"], ["gstin", "Buyer GSTIN (if any)"]].map(([k, label]) => (
              <label key={k} className="space-y-1"><span>{label}</span><input value={form.buyer[k]} onChange={buyer(k)} className={field} /></label>
            ))}
            <label className="space-y-1"><span>Buyer state</span>
              <select value={form.buyer.stateCode} onChange={buyer("stateCode")} className={field}>
                <option value="">Choose state</option>
                {Object.entries(STATES).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
            <label className="space-y-1"><span>Billing address with PIN code</span><textarea rows={2} value={form.buyer.address} onChange={buyer("address")} className={field} /></label>
            <label className="space-y-1"><span>Delivery address (if different)</span><textarea rows={2} value={form.buyer.shipTo} onChange={buyer("shipTo")} className={field} /></label>
          </div>

          {t.complete && (
            <dl className="ml-auto max-w-xs space-y-1">
              {[["Before GST", t.taxable], ...(seller.stateCode && form.buyer.stateCode ? (t.intra ? [["CGST", t.cgst], [t.half2, t.sgst]] : [["IGST", t.igst]]) : [["GST", t.igst]]), ...(t.roundOff ? [["Round off", t.roundOff]] : [])].map(([k, v]) => <div key={k} className="flex justify-between text-[#6B6560]"><dt>{k}</dt><dd className="tabular-nums">{money(v)}</dd></div>)}
              <div className="flex justify-between font-semibold text-base border-t border-[#E8DDD0] pt-1"><dt>Buyer pays</dt><dd className="tabular-nums">{money(t.total)}</dd></div>
            </dl>
          )}
          <button disabled={!!busy || !dirty} onClick={() => act("save", form)} className={dark}>{busy === "save" && <Loader2 size={15} className="animate-spin" />} Save invoice details</button>
        </div>
      </details>

      <div className="flex flex-wrap gap-2">
        {order.totalOrderValue > 0 && !dirty && <a href={pdf} className={light}><FileText size={15} /> Proforma invoice</a>}
        <button disabled={!!busy || !packed || problems.length > 0} onClick={() => window.confirm(`Issue the tax invoice for ${money(t.total)}? It cannot be edited after this.`) && act("issue", form)} className={dark}>{busy === "issue" ? <Loader2 size={15} className="animate-spin" /> : <FileCheck2 size={15} />} Issue tax invoice</button>
      </div>
      {!packed ? (
        <p className="text-sm text-[#6B6560]">You can issue the tax invoice once the goods are packed.</p>
      ) : problems.length > 0 && (
        <div className="text-sm p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
          <p className="font-semibold">Before you can issue the tax invoice:</p>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">{problems.map((x) => <li key={x}>{x.includes("My profile") ? <Link href="/admin/profile" className="underline">{x}</Link> : x}</li>)}</ul>
        </div>
      )}
      {old}
    </section>
  );
}

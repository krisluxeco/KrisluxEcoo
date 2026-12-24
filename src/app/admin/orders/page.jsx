"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Download, ExternalLink, Eye, Factory, IndianRupee, Loader2, MessageCircle, Printer, RotateCcw, Trash2, X } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, downloadCsv, fmtDay, hasText, inPeriod, input, pageOf, td, useToast, useUrlFilters, whatsappUrl } from "@/components/admin/ui";
import { printSummary } from "@/lib/printSummary";
import { PRODUCTION_STATUSES, SALES_STATUSES } from "@/lib/trackingStages";

const STATUS = {
  Pending: ["New request", "bg-amber-100 text-amber-900"],
  Quoted: ["Price sent", "bg-blue-100 text-blue-900"],
  "Sample Sent": ["Sample sent", "bg-purple-100 text-purple-900"],
  Approved: ["Approved", "bg-emerald-100 text-emerald-900"],
  "In Production": ["Being made", "bg-indigo-100 text-indigo-900"],
  Shipped: ["On the way", "bg-sky-100 text-sky-900"],
  Delivered: ["Delivered", "bg-green-100 text-green-900"],
  Rejected: ["Rejected", "bg-rose-100 text-rose-900"],
};
const FILTERS = { status: "", q: "", type: "", price: "", period: "", from: "", to: "", sort: "newest", page: "1", customer: "" };
const inr = (n) => `₹${(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const estimateOf = (q) => q.items.reduce((sum, i) => sum + (i.targetBudget || i.productId?.discountPrice || i.productId?.price || 0) * i.quantity, 0);
const valueOf = (q) => q.totalOrderValue || estimateOf(q);
const buyerOf = (q) => q.customerDetails?.companyName || q.customerDetails?.contactPerson || "-";
const itemsText = (q) => q.items.map((i) => `${i.quantity} × ${i.productName}`).join(", ");
const started = (q) => !!q.poAcceptedAt || (q.currentStage && q.currentStage !== "order_received") || ["In Production", "Shipped", "Delivered"].includes(q.status);
const canDelete = (q) => !started(q) && !q.invoiceNumber;
const runningHref = (q) => `/admin/production?view=all&order=${q._id}`;
const Badge = ({ status }) => <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${STATUS[status]?.[1] || ""}`}>{STATUS[status]?.[0] || status}</span>;

const chat = (q) => {
  const hello = `Hello ${q.customerDetails?.contactPerson || ""}, this is KrisluxECO about your request for ${itemsText(q)}`;
  const price = q.status === "Quoted" && q.totalOrderValue > 0 ? `. Your price is ${inr(q.totalOrderValue)} including GST.${q.adminNotes ? ` ${q.adminNotes}` : ""} Please reply to confirm the order.` : ".";
  return whatsappUrl(q.customerDetails?.phone, hello + price);
};

export default function AdminQuotesPage() {
  const [f, set] = useUrlFilters(FILTERS);
  const [quotes, setQuotes] = useState(null);
  const [error, setError] = useState("");
  const [viewId, setViewId] = useState("");
  const [priceFor, setPriceFor] = useState(null);
  const [busy, setBusy] = useState("");
  const [toast, say] = useToast();

  useEffect(() => {
    let ignore = false;
    api("/api/admin/orders").then((d) => !ignore && setQuotes(d.quotes)).catch((e) => !ignore && setError(e.message));
    return () => { ignore = true; };
  }, []);

  const patch = async (q, body) => {
    setBusy(q._id);
    try {
      const d = await api("/api/admin/orders", "PATCH", { id: q._id, ...body });
      setQuotes((prev) => prev.map((x) => (x._id === q._id ? d.quote : x)));
      return d;
    } finally {
      setBusy("");
    }
  };
  const move = async (q, status, ask, done) => {
    if (ask && !window.confirm(ask)) return;
    try {
      await patch(q, { status });
      say(done);
    } catch (e) {
      say(e.message, true);
    }
  };

  const remove = async (q) => {
    if (!window.confirm(`Delete order ${q.trackingCode || ""} from ${buyerOf(q)}? This cannot be undone. The buyer will no longer see it.`)) return;
    setBusy(q._id);
    try {
      await api(`/api/admin/orders?id=${q._id}`, "DELETE");
      setViewId("");
      setQuotes((prev) => prev.filter((x) => x._id !== q._id));
      say("Order deleted");
    } catch (e) {
      say(e.message, true);
    } finally {
      setBusy("");
    }
  };

  const all = (quotes || []).filter((q) => {
    const c = q.customerDetails || {};
    return hasText(f.q || f.customer, c.companyName, c.contactPerson, c.email, c.phone, q.trackingCode, q.buyerOrderCode, q.invoiceNumber, itemsText(q)) &&
      (!f.type || (q.source || "quote") === f.type) &&
      (!f.price || (f.price === "yes") === q.totalOrderValue > 0) &&
      inPeriod(q.createdAt, f);
  });
  const count = (s) => all.filter((q) => (!s || q.status === s)).length;
  const rows = all.filter((q) => (!f.status || q.status === f.status));
  if (f.sort === "oldest") rows.reverse();
  if (f.sort === "value") rows.sort((a, b) => valueOf(b) - valueOf(a));
  const p = pageOf(rows, f);
  const open = quotes?.find((q) => q._id === viewId);

  const exportRows = () =>
    downloadCsv("krisluxeco-orders.csv", ["Date", "Tracking ID", "Order no.", "Company", "Contact", "Phone", "Email", "Items", "Status", "Price with GST", "Invoice no."],
      rows.map((q) => [fmtDay(q.createdAt), q.trackingCode, q.buyerOrderCode, q.customerDetails?.companyName, q.customerDetails?.contactPerson, q.customerDetails?.phone, q.customerDetails?.email, itemsText(q), STATUS[q.status]?.[0], q.totalOrderValue || "", q.invoiceNumber]));

  /** The one thing to do next, then the smaller choices. */
  const actions = (q, inPopup) => {
    const off = busy === q._id;
    const approve = <button key="ok" disabled={off} onClick={() => move(q, "Approved", `Approve the order from ${buyerOf(q)}?${q.totalOrderValue > 0 ? "" : " No price is set yet."} It moves to Running Orders.`, "Approved. Now give it to a manufacturer in Running Orders.")} className={q.status === "Pending" ? btn.small : btn.act}><Check size={14} /> Approve</button>;
    const price = <button key="price" disabled={off} onClick={() => { setViewId(""); setPriceFor(q); }} className={q.status === "Pending" ? btn.act : btn.small}><IndianRupee size={14} /> {q.totalOrderValue > 0 ? "Change price" : "Send price"}</button>;
    const reject = <button key="no" disabled={off} onClick={() => move(q, "Rejected", `Reject the order from ${buyerOf(q)}?`, "Order rejected. You can open it again from the Rejected list.")} className={btn.danger}><X size={14} /> Reject</button>;
    if (q.status === "Rejected") return [<button key="re" disabled={off} onClick={() => move(q, "Pending", "", "Order opened again")} className={btn.small}><RotateCcw size={14} /> Open again</button>];
    if (PRODUCTION_STATUSES.includes(q.status)) return [<Link key="run" href={runningHref(q)} className={btn.act}><Factory size={14} /> {started(q) ? "Open order" : "Assign manufacturer"}</Link>, ...(inPopup && !started(q) ? [reject] : [])];
    return q.status === "Pending" ? [price, approve, reject] : [approve, price, reject];
  };

  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Orders & Quotes" text="Send a price, then approve the order. Approved orders move to Running Orders.">
        <button onClick={exportRows} disabled={!rows.length} className={btn.ghost}><Download size={15} /> Excel</button>
        <Link href="/admin/production" className={btn.primary}><Factory size={15} /> Running Orders</Link>
      </PageHead>
      {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", count("")], ...Object.entries(STATUS).map(([k, [label]]) => [k, label, count(k), k === "Pending"])]} />
      <FilterBar f={f.q ? f : { ...f, q: f.customer }} set={(patchF) => set("q" in patchF ? { ...patchF, customer: "" } : patchF)} dates total={rows.length} search="Name, phone, email, order ID or product"
        selects={[["type", "Order type", [["", "All types"], ["quote", "Bulk order"], ["custom_design", "Custom design"]]], ["price", "Price", [["", "Any price"], ["no", "No price yet"], ["yes", "Price set"]]]]}
        sort={[["newest", "Newest first"], ["oldest", "Oldest first"], ["value", "Highest value"]]} />

      <DataTable cols={[["Order"], ["Buyer"], ["Items"], ["Price"], ["Status"], ["Actions", "right"]]} loading={!quotes && !error} minWidth={980} empty="No orders match these filters." footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((q) => (
          <tr key={q._id} className={`hover:bg-[#FCFAF7] ${busy === q._id ? "opacity-60" : ""}`}>
            <td className={td}>
              <button onClick={() => setViewId(q._id)} className="font-mono font-semibold text-[#4A6741] hover:underline whitespace-nowrap">{q.trackingCode || "View"}</button>
              <p className="text-xs text-[#6B6560] whitespace-nowrap">{fmtDay(q.createdAt)}{q.source === "custom_design" && " · Custom"}</p>
            </td>
            <td className={td}><p className="font-medium">{buyerOf(q)}</p><p className="text-xs text-[#6B6560] sm:whitespace-nowrap">{[q.customerDetails?.companyName && q.customerDetails?.contactPerson, q.customerDetails?.phone].filter(Boolean).join(" · ")}</p></td>
            <td className={`${td} max-w-[240px]`}><p className="line-clamp-2" title={itemsText(q)}>{itemsText(q)}</p></td>
            <td className={`${td} whitespace-nowrap tabular-nums`}>{q.totalOrderValue > 0 ? <strong>{inr(q.totalOrderValue)}</strong> : estimateOf(q) > 0 ? <span className="text-[#6B6560]">About {inr(estimateOf(q))}</span> : <span className="text-[#6B6560]">Not set</span>}</td>
            <td className={td}><Badge status={q.status} /></td>
            <td className={td}>
              <div className="flex justify-end gap-1.5">
                {actions(q)}
                <a href={chat(q)} target="_blank" rel="noopener noreferrer" className={btn.small} aria-label={`WhatsApp ${buyerOf(q)}`} title="WhatsApp"><MessageCircle size={14} className="text-[#1f7a43]" /></a>
                <button onClick={() => setViewId(q._id)} className={btn.small} aria-label={`View ${q.trackingCode || "order"}`} title="View"><Eye size={14} /></button>
                {canDelete(q) && <button disabled={busy === q._id} onClick={() => remove(q)} className={btn.danger} aria-label={`Delete ${q.trackingCode || "order"}`} title="Delete"><Trash2 size={14} /></button>}
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      {open && <Request q={open} actions={actions(open, true)} onDelete={canDelete(open) ? () => remove(open) : null} onClose={() => setViewId("")} onStatus={(s) => move(open, s, s === "Approved" ? "Approve this order? It moves to Running Orders." : "", "Status changed")} />}
      {priceFor && <PriceForm q={priceFor} onClose={() => setPriceFor(null)} onSend={(body) => patch(priceFor, { status: "Quoted", ...body })} />}
    </div>
  );
}

function Request({ q, actions, onDelete, onClose, onStatus }) {
  const c = q.customerDetails || {};
  const estimate = estimateOf(q);
  return (
    <Modal wide title={`Order request ${q.trackingCode || ""}`} onClose={onClose}>
      <div className="p-5 space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><Badge status={q.status} /><span className="text-[#6B6560]">{fmtDay(q.createdAt)}{q.buyerOrderCode && ` · ${q.buyerOrderCode}`}{q.invoiceNumber && ` · Invoice ${q.invoiceNumber}`}</span></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><p className="font-semibold">{buyerOf(q)}</p>{c.companyName && <p>{c.contactPerson}</p>}<p><a href={`tel:${c.phone}`} className="text-[#4A6741] font-medium hover:underline">{c.phone}</a></p><p className="break-all"><a href={`mailto:${c.email}`} className="text-[#4A6741] font-medium hover:underline">{c.email}</a></p></div>
          <div className="text-[#4A4540]">{c.address && <p>{c.address}</p>}{c.gstNumber && <p>GSTIN {c.gstNumber}</p>}{q.customizationFileUrl && <a href={q.customizationFileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#4A6741] hover:underline">Buyer&apos;s design file <ExternalLink size={13} /></a>}</div>
        </div>
        <ul className="border border-[#E8DDD0] rounded-xl divide-y divide-[#F0E9DF]">
          {q.items.map((i, n) => {
            const each = i.targetBudget || i.productId?.discountPrice || i.productId?.price || 0;
            return (
              <li key={n} className="flex items-center gap-3 p-2.5">
                {i.productId?.images?.[0]?.url && <Image width={96} height={96} src={i.productId.images[0].url} alt="" className="w-11 h-11 rounded-lg object-cover" />}
                <span className="flex-1 min-w-0"><span className="block font-medium">{i.productName}</span><span className="block text-xs text-[#6B6560]">{[i.material, i.dimensions, i.targetBudget && "Buyer's target price"].filter(Boolean).join(" · ")}</span></span>
                <span className="text-right tabular-nums whitespace-nowrap">{i.quantity} pcs{each > 0 && <span className="block text-xs text-[#6B6560]">{inr(each)} each</span>}</span>
              </li>
            );
          })}
          <li className="flex justify-between p-2.5 font-semibold bg-[#FAF7F2]"><span>{q.totalOrderValue > 0 ? "Price with GST" : "Estimate, before GST"}</span><span className="tabular-nums">{inr(valueOf(q))}</span></li>
        </ul>
        {q.additionalInfo && <p className="p-3 rounded-lg bg-[#FAF7F2] whitespace-pre-line"><strong>Buyer&apos;s note:</strong> {q.additionalInfo}</p>}
        {q.adminNotes && <p className="p-3 rounded-lg bg-[#FAF7F2] whitespace-pre-line"><strong>Your message:</strong> {q.adminNotes}</p>}
        <p className="text-xs text-[#6B6560]">This is the buyer&apos;s request, not an invoice.</p>
      </div>
      <div className="sticky bottom-0 bg-white border-t border-[#F0E9DF] px-5 py-3 flex flex-wrap items-center gap-2">
        {actions}
        <a href={chat(q)} target="_blank" rel="noopener noreferrer" className={btn.small}><MessageCircle size={14} className="text-[#1f7a43]" /> WhatsApp</a>
        <button onClick={() => printSummary(q, { name: buyerOf(q), email: c.email, phone: c.phone }, estimate, STATUS[q.status]?.[0])} className={btn.small}><Printer size={14} /> Print</button>
        {onDelete && <button onClick={onDelete} className={btn.danger}><Trash2 size={14} /> Delete</button>}
        {!started(q) && (
          <label className="ml-auto flex items-center gap-2 text-xs text-[#6B6560]">Status
            <select value={q.status} onChange={(e) => onStatus(e.target.value)} className={`${input} h-8`}>{SALES_STATUSES.map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}</select>
          </label>
        )}
      </div>
    </Modal>
  );
}

function PriceForm({ q, onClose, onSend }) {
  const [v, setV] = useState({ price: q.totalOrderValue || "", gstRatePct: q.gstRatePct ?? "", adminNotes: q.adminNotes || "" });
  const [state, setState] = useState({ busy: false, error: "", done: null });
  const estimate = estimateOf(q);
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: "", done: null });
    try {
      setState({ busy: false, error: "", done: await onSend(v) });
    } catch (err) {
      setState({ busy: false, error: err.message, done: null });
    }
  };
  const field = `${input} w-full mt-1 font-normal`;
  if (state.done) {
    return (
      <Modal title="Price saved" onClose={onClose}>
        <div className="p-5 space-y-4 text-sm">
          <p>{state.done.emailed ? "The buyer has been emailed." : "The email could not be sent, so please send the price on WhatsApp."} The price also shows in their account.</p>
          <div className="flex flex-wrap gap-2"><a href={chat(state.done.quote)} target="_blank" rel="noopener noreferrer" className={btn.primary}><MessageCircle size={15} /> Send on WhatsApp</a><button onClick={onClose} className={btn.ghost}>Done</button></div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={`Send price to ${buyerOf(q)}`} onClose={onClose}>
      <form onSubmit={submit} className="p-5 space-y-3 text-sm">
        <p className="text-[#4A4540]">{itemsText(q)}{estimate > 0 && <span className="block text-[#6B6560]">Estimate before GST: {inr(estimate)}</span>}</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="font-medium">Total price with GST (₹)<input autoFocus required type="number" min="1" step="0.01" value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} className={field} /></label>
          <label className="font-medium">GST rate (%)<input type="number" min="0" max="40" step="0.01" value={v.gstRatePct} onChange={(e) => setV({ ...v, gstRatePct: e.target.value })} placeholder="If you know it" className={field} /></label>
        </div>
        <label className="block font-medium">Message to the buyer (optional)<textarea rows={3} maxLength={2000} value={v.adminNotes} onChange={(e) => setV({ ...v, adminNotes: e.target.value })} placeholder="Delivery time, payment terms, what is included" className={`${field} h-auto py-2`} /></label>
        {state.error && <p role="alert" className="text-rose-700">{state.error}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button><button disabled={state.busy} className={btn.primary}>{state.busy && <Loader2 size={15} className="animate-spin" />} Save and email price</button></div>
      </form>
    </Modal>
  );
}

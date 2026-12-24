"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Clock, ExternalLink, Loader2, MessageCircle, ShieldAlert } from "lucide-react";
import InvoicePanel from "@/components/admin/InvoicePanel";
import DriverLinkForm from "@/components/DriverLinkForm";
import { DELIVERY_PROOF, briefPending, deliveryUnproved } from "@/lib/orderRules";
import { historyTitle, stageIndex } from "@/lib/trackingStages";

const inr = (n) => `₹${(n || 0).toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n || 0) ? 0 : 2, maximumFractionDigits: 2 })}`;
const fmt = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const field = "w-full text-sm px-3 py-2 bg-white border border-[#E8DDD0] rounded-lg";
const dark = "inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#4A6741] text-white text-sm font-semibold rounded-lg disabled:opacity-50";
const light = "inline-flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#E8DDD0] text-sm font-medium rounded-lg hover:bg-[#FAF7F2] disabled:opacity-50";
const red = "inline-flex items-center justify-center gap-2 px-3 py-2 bg-white border border-rose-200 text-rose-700 text-sm font-medium rounded-lg hover:bg-rose-50 disabled:opacity-50";

const STATUS = {
  LOCKED: ["Not due", "text-[#6B6560]"],
  ELIGIBLE: ["Due now", "text-amber-800"],
  RELEASED: ["Paid", "text-emerald-800"],
  FROZEN_DISPUTE: ["On hold", "text-rose-700"],
};
const CHECKPOINT = { PRE_DISPATCH_QC: "Origin QC", "3PL_HANDOVER": "Pickup by driver", DELIVERY_PROOF: "Delivery to customer", BUYER_UNBOXING: "Buyer unboxing" };

/** Orders with an accepted PO need approved QC before dispatch. Older orders do not. */
export const canDispatch = (o) => (o.poAcceptedAt ? o.currentStage === "packed" && o.qcReview?.status === "APPROVED" && !o.disputeFrozen : stageIndex(o.currentStage || "order_received") > 0);

/** Tells the admin, in one sentence, who has to act next and on what. */
export const adminNextStep = (o) => {
  const i = stageIndex(o.currentStage || "order_received");
  const legacy = !o.poAcceptedAt && i > 0;
  if (o.disputeOutcome === "VENDOR_FAULT") return "Dispute closed. The remaining manufacturer payments are cancelled.";
  if (o.disputeFrozen) return "Solve the problem. Payments are on hold until you do.";
  if (o.currentStage === "dispatched" && o.deliveryIssue?.status) return "The courier reported a delivery problem. Call the courier and the buyer.";
  if (briefPending(o)) return "Check the buyer's notes and remove any name or logo before the manufacturer sees them.";
  if (!o.assignedManufacturer) return "Set the payment terms, then assign a manufacturer.";
  if (!legacy && !(o.vendorOrderValue > 0)) return "Set the payment terms so the manufacturer can accept.";
  if (!legacy && !o.poAcceptedAt) return "Waiting for the manufacturer to accept the purchase order.";
  if (i < stageIndex("dispatched") && o.qcReview?.status === "PENDING") return "Check the photo, weight and seal, then approve.";
  if (i < stageIndex("packed")) return "The manufacturer is working on it.";
  if (o.currentStage === "packed") return "Ready. Dispatch by courier, assign a logistics partner, or send a driver link.";
  if (o.currentStage === "dispatched") return "On the way. After it arrives, the buyer checks the seal and weight.";
  if (legacy) return "Delivered.";
  if (deliveryUnproved(o)) return "Marked as delivered, but there is no proof. Ask the buyer to check it, or record the proof in the Delivery tab.";
  return o.buyerVerifiedAt ? "Successful. The buyer verified the delivery. Pay any amount that is due." : "Delivered. Ask the buyer to check the seal and weight.";
};

// In the order the work happens.
const TABS = [["overview", "Order details"], ["quality", "Making & quality"], ["shipping", "Delivery"], ["payments", "Payments"], ["history", "Documents & history"]];

/** Carrier has not proved the pickup, so the pickup payment is still locked. */
const pickupUnproved = (o, tranches) =>
  !!o.poAcceptedAt && !o.disputeFrozen && !o.pickupProofAt && stageIndex(o.currentStage) >= stageIndex("dispatched") &&
  tranches.some((t) => t.trancheNumber === 2 && t.percentage > 0 && t.releaseStatus === "LOCKED");

/** Tabs where the admin has something to do, most urgent first. */
const tabsToDo = (o, tranches) => {
  const i = stageIndex(o.currentStage || "order_received");
  const legacy = !o.poAcceptedAt && i > 0;
  const due = tranches ? tranches.some((t) => t.releaseStatus === "ELIGIBLE" && t.amount > 0) : o.payoutDue;
  return [
    o.disputeFrozen && o.disputeOutcome !== "VENDOR_FAULT" && "quality",
    briefPending(o) && "overview",
    !legacy && !o.poAcceptedAt && !(o.vendorOrderValue > 0) && "payments",
    !o.assignedManufacturer && i < stageIndex("dispatched") && "overview",
    o.qcReview?.status === "PENDING" && i < stageIndex("dispatched") && "quality",
    ((o.currentStage === "packed" && canDispatch(o)) || (o.currentStage === "dispatched" && o.deliveryIssue?.status)) && "shipping",
    !o.disputeFrozen && (due || pickupUnproved(o, tranches || [])) && "payments",
    o.poAcceptedAt && !o.invoiceNumber && i >= stageIndex("packed") && "payments",
    o.poAcceptedAt && deliveryUnproved(o) && !o.disputeFrozen && "shipping",
    o.poAcceptedAt && o.currentStage === "delivered" && !o.buyerVerifiedAt && !o.disputeFrozen && "overview",
  ].filter(Boolean);
};

/** One order, split into tabs. Hidden tabs stay mounted so half-filled forms are kept. */
export default function OrderControls({ order, carriers, onPatch, onChanged, onDelivered, overview, route, shipping, history }) {
  // Opens where the work is, then stays where the admin puts it.
  const [tab, setTab] = useState(() => tabsToDo(order)[0] || "overview");
  const uid = useId();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const id = order._id;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/escrow?orderId=${id}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || d.message);
      setData(d);
    } catch (err) {
      setError(err.message || "Could not load payments.");
    }
  }, [id]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, order.updatedAt]);

  const act = async (url, payload) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: id, ...payload }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || d.message);
      setNotice(d.message);
      await load();
      onChanged();
      return true;
    } catch (err) {
      setError(err.message || "Could not save. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const escrow = (payload) => act("/api/admin/escrow", payload);
  const frozen = order.disputeFrozen && order.disputeOutcome !== "VENDOR_FAULT";
  const todo = tabsToDo(order, data?.tranches);
  const loading = !data && !error && <Loader2 className="animate-spin text-[#4A6741]" size={20} />;
  const panel = (key, className = "space-y-5") => ({ role: "tabpanel", id: `${uid}-${key}`, "aria-labelledby": `${uid}-tab-${key}`, hidden: tab !== key, className: tab === key ? className : "" });
  const onKey = (e) => {
    const at = TABS.findIndex(([k]) => k === tab);
    const to = { ArrowRight: (at + 1) % TABS.length, ArrowLeft: (at + TABS.length - 1) % TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    e.currentTarget.children[to].focus();
  };

  return (
    <div className="space-y-5 mt-4">
      {notice && <p role="status" className="text-sm p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
      {order.currentStage === "dispatched" && order.deliveryIssue?.status && !order.disputeFrozen && (
        <section className="p-4 rounded-xl border border-rose-300 bg-rose-50 space-y-3 text-sm">
          <p className="font-semibold text-rose-900 flex gap-2"><AlertTriangle size={18} className="shrink-0" /> Courier reported: {order.deliveryIssue.status}</p>
          <p>{order.deliveryIssue.place} · {fmt(order.deliveryIssue.at)}. If the goods are coming back, use “Report a problem and hold payments” at the bottom of this page.</p>
          <button type="button" onClick={() => onPatch(order._id, { clearDeliveryIssue: true }, "Delivery problem closed")} className={light}>Solved, delivery continues</button>
        </section>
      )}
      {frozen && <Dispute order={order} busy={busy} onResolve={(p) => escrow({ action: "resolve", ...p })} />}

      <div role="tablist" aria-label="Order sections" onKeyDown={onKey} className="flex overflow-x-auto border-b border-[#E8DDD0]">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${uid}-tab-${key}`}
            aria-controls={`${uid}-${key}`}
            aria-selected={tab === key}
            tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 min-h-11 text-sm font-semibold whitespace-nowrap border-b-2 ${tab === key ? "border-[#4A6741] text-[#4A6741]" : "border-transparent text-[#6B6560] hover:text-[#1C1C1A]"}`}
          >
            {label}
            {todo.includes(key) && <span className="w-2 h-2 rounded-full bg-[#B4531A]"><span className="sr-only">needs action</span></span>}
          </button>
        ))}
      </div>

      <div {...panel("overview", "grid grid-cols-1 lg:grid-cols-2 gap-5 items-start")}>
        <div className="space-y-5 min-w-0">{overview}</div>
        <div className="space-y-5 min-w-0">
          {loading}
          {data && <OrderResult order={order} tranches={data.tranches} />}
          {(order.additionalInfo || order.customizationFileUrl) && stageIndex(order.currentStage || "order_received") < stageIndex("packed") && <Brief key={order.vendorBrief?.reviewedAt || "new"} order={order} onPatch={onPatch} />}
        </div>
      </div>
      <div {...panel("quality")}>
        <ProgressPhotos history={order.stageHistory} />
        {loading}
        {data && <Evidence key={order.qcReview?.status} order={order} evidence={data.evidence.filter((m) => m.checkpointStage === "PRE_DISPATCH_QC")} busy={busy} onDecide={(p) => act("/api/admin/qc", p)} />}
      </div>
      <div {...panel("shipping", "grid grid-cols-1 lg:grid-cols-2 gap-5 items-start")}>
        <div className="space-y-5 min-w-0">
          {loading}
          {data && <DeliveryCheck order={order} evidence={data.evidence} onDelivered={onDelivered} />}
          {stageIndex(order.currentStage || "order_received") < stageIndex("dispatched") && <p className="text-sm text-[#6B6560]">Choose <strong className="text-[#1C1C1A]">one</strong> way to send this order.</p>}
          {shipping}
          <Logistics order={order} carriers={carriers} onPatch={onPatch} />
        </div>
        <div className="min-w-0">{route}</div>
      </div>
      <div {...panel("payments", "grid grid-cols-1 lg:grid-cols-2 gap-5 items-start")}>
        <div className="min-w-0">
          {loading}
          {data && <Payments key={`${order.totalOrderValue}-${order.gstRatePct}`} order={order} tranches={data.tranches} busy={busy} escrow={escrow} />}
        </div>
        <div className="min-w-0"><InvoicePanel key={order._id} order={order} onChanged={onChanged} /></div>
      </div>
      <div {...panel("history")}>
        <Documents order={order} />
        {history}
      </div>

      {!order.disputeFrozen && <Freeze busy={busy} onFreeze={(reason) => escrow({ action: "freeze", reason })} />}
    </div>
  );
}

/** Answers one question for the admin: did this order succeed? */
function OrderResult({ order: o, tranches }) {
  if (!o.poAcceptedAt) return null;
  const due = tranches.filter((t) => t.percentage > 0);
  const paid = due.length > 0 && due.every((t) => t.releaseStatus === "RELEASED");
  const sent = stageIndex(o.currentStage) >= stageIndex("dispatched");
  const delivered = o.currentStage === "delivered";
  const verified = !!o.buyerVerifiedAt;
  const byAdmin = verified && !!o.unboxingWaivedReason;
  const steps = [
    ["Quality check approved", o.qcReview?.status === "APPROVED", ""],
    ["Sent to the customer", sent, fmt(o.pickedUpAt)],
    ["Delivered", delivered, delivered ? fmt(o.deliveredAt) : ""],
    [byAdmin ? "Delivery accepted by admin" : "Buyer checked the seal and weight", verified, byAdmin ? o.unboxingWaivedReason : fmt(o.buyerVerifiedAt)],
    ["Manufacturer fully paid", paid, ""],
  ];
  const [tone, title] = o.disputeFrozen
    ? ["bg-rose-50 border-rose-300 text-rose-900", "Problem with this order"]
    : verified && paid
      ? ["bg-emerald-50 border-emerald-300 text-emerald-900", "Order successful"]
      : verified
        ? ["bg-emerald-50 border-emerald-300 text-emerald-900", "Delivery successful, payment left"]
        : ["bg-[#FAF7F2] border-[#E8DDD0] text-[#1C1C1A]", "Not complete yet"];
  const digits = (o.customerDetails?.phone || "").replace(/\D/g, "");
  const ask = () => {
    const url = `${window.location.origin}/user/orders/${o._id}/verify`;
    const text = `Hello ${o.customerDetails?.contactPerson || ""}, your KrisluxECO order ${o.trackingCode} is arriving. Before opening the carton, please open this link and record a short video of the seal: ${url}`;
    window.open(`https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  return (
    <section className={`p-4 rounded-xl border space-y-3 ${tone}`}>
      <h4 className="font-semibold">{title}</h4>
      <ul className="space-y-1.5 text-sm">
        {steps.map(([label, done, detail]) => (
          <li key={label} className="flex items-start gap-2">
            {done ? <CheckCircle2 size={17} className="shrink-0 mt-0.5 text-emerald-700" /> : <Circle size={17} className="shrink-0 mt-0.5 text-[#9E9088]" />}
            <span>{label}{done && detail ? <span className="text-[#6B6560]"> · {detail}</span> : null}{!done && <span className="sr-only"> (not done)</span>}</span>
          </li>
        ))}
      </ul>
      {sent && !verified && !o.disputeFrozen && o.userId && o.userId.kycStatus !== "APPROVED" && (
        <p className="text-sm p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">This buyer cannot verify yet because their business KYC is not approved. Ask them to fill in the KYC form, then approve it in <a href="/admin/kyc" className="font-semibold underline">KYC Approvals</a>.</p>
      )}
      {sent && !verified && !o.disputeFrozen && (
        o.userId ? (
          <button type="button" onClick={ask} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f7a43] text-white text-sm font-semibold"><MessageCircle size={15} /> Ask buyer to verify on WhatsApp</button>
        ) : (
          <p className="text-sm">This buyer ordered without an account, so they cannot verify online. Call them, then use “Buyer is not verifying?” in the Payments tab after delivery.</p>
        )
      )}
    </section>
  );
}

const Title = ({ children }) => <h4 className="text-sm font-semibold">{children}</h4>;

function Dispute({ order, busy, onResolve }) {
  const [outcome, setOutcome] = useState("");
  const [reason, setReason] = useState("");
  const sent = stageIndex(order.currentStage) >= stageIndex("dispatched");
  const options = [
    ["RESUMED", "False alarm: continue the order", order.buyerVerifiedAt || !sent ? "Payments resume." : "Payments resume and the buyer can verify again."],
    ...(sent ? [["ACCEPTED", "Accept the delivery", "Goods are fine. The final payment becomes due."]] : []),
    ["VENDOR_FAULT", "Manufacturer at fault", "Remaining payments are cancelled for good and the trust score drops by 10."],
  ];
  return (
    <section className="p-4 rounded-xl border border-rose-300 bg-rose-50 space-y-3 text-sm">
      <p className="font-semibold text-rose-900 flex gap-2"><ShieldAlert size={18} /> {order.disputeReason}</p>
      <p>Weight at origin <strong>{order.declaredWeightKg ?? "-"} kg</strong>, at delivery <strong>{order.verifiedWeightKg ?? "-"} kg</strong>. Seal issued <strong className="font-mono">{order.sealCode}</strong>. Compare with the photos and videos in the Making &amp; quality and Delivery tabs.</p>
      {options.map(([v, label, hint]) => (
        <label key={v} className="flex gap-2.5 cursor-pointer">
          <input type="radio" name="outcome" checked={outcome === v} onChange={() => setOutcome(v)} className="mt-1 accent-[#4A6741]" />
          <span><span className="font-medium">{label}</span><span className="block text-[#6B6560]">{hint}</span></span>
        </label>
      ))}
      <label className="block space-y-1"><span className="font-medium">Explanation for the record</span><input value={reason} onChange={(e) => setReason(e.target.value)} className={field} /></label>
      <button disabled={busy || !outcome || !reason.trim()} onClick={() => onResolve({ outcome, reason })} className={dark}>Resolve dispute</button>
    </section>
  );
}

/** The admin's copy of the buyer's requirements, without anything that names the buyer. */
function Brief({ order, onPatch }) {
  const done = !!order.vendorBrief?.reviewedAt;
  const [note, setNote] = useState((done ? order.vendorBrief.note : order.additionalInfo) || "");
  const [fileUrl, setFileUrl] = useState((done ? order.vendorBrief.fileUrl : order.customizationFileUrl) || "");
  return (
    <details open={briefPending(order)} className="p-4 bg-[#FAF7F2] border border-[#E8DDD0] rounded-xl text-sm">
      <summary className="font-semibold cursor-pointer">Requirements the manufacturer sees{done ? " (checked)" : ""}</summary>
      <form onSubmit={(e) => { e.preventDefault(); onPatch(order._id, { vendorBrief: { note, fileUrl } }, "Requirements saved"); }} className="space-y-3 pt-3">
        <p className="text-[#6B6560]">Remove the buyer&apos;s name, company, phone, email and address. Open the design file and check it for a name or logo.</p>
        <label className="block space-y-1"><span>Notes</span><textarea rows={4} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} className={field} /></label>
        <label className="block space-y-1"><span>Design file link (clear it to hide the file)</span><input type="url" maxLength={500} value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} className={field} /></label>
        <button className={dark}>{done ? "Save changes" : "Checked, share with manufacturer"}</button>
      </form>
    </details>
  );
}

function Evidence({ order, evidence, busy, onDecide }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const pending = order.qcReview?.status === "PENDING" && stageIndex(order.currentStage) < stageIndex("dispatched");
  if (!evidence.length) return <p className="text-sm text-[#6B6560]">No quality check photos or videos yet. They appear here when the manufacturer records them.</p>;
  return (
    <section className="space-y-3">
      <Title>Quality check photos and videos</Title>
      <ul className="space-y-2">
        {evidence.map((m) => (
          <li key={m._id} className="flex gap-3 p-2.5 border border-[#E8DDD0] rounded-lg text-sm">
            <a href={m.storageUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 w-28 h-20 rounded-md bg-black flex items-center justify-center overflow-hidden text-white text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {m.mediaType === "PHOTO" ? <img src={m.storageUrl} alt={`${CHECKPOINT[m.checkpointStage]} photo`} className="w-full h-full object-cover" /> : <span className="inline-flex items-center gap-1">Play video <ExternalLink size={11} /></span>}
            </a>
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium">{CHECKPOINT[m.checkpointStage]} · {fmt(m.serverTimestamp)}</p>
              <p className="text-[#6B6560]">
                {m.recordedWeightKg ? `${m.recordedWeightKg} kg` : ""}{" "}
                {m.scannedSealCode && <span className={m.scannedSealCode === order.sealCode ? "text-emerald-800" : "text-rose-700 font-semibold"}>{m.scannedSealCode === order.sealCode ? "Seal matches" : `Wrong seal: ${m.scannedSealCode}`}</span>}
              </p>
              <a className="text-[#4A6741] hover:underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${m.gpsLat},${m.gpsLng}`}>Open location on map</a>
              {m.notes && <p>{m.notes}</p>}
              <p className="text-[10px] font-mono text-[#6B6560] truncate" title={m.sha256Checksum}>SHA-256 {m.sha256Checksum}</p>
            </div>
          </li>
        ))}
      </ul>
      {pending && (rejecting ? (
        <div className="space-y-2">
          <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should the manufacturer fix?" aria-label="What should the manufacturer fix?" className={field} />
          <div className="flex gap-2"><button onClick={() => setRejecting(false)} className={light}>Cancel</button><button disabled={busy || !note.trim()} onClick={() => onDecide({ decision: "REJECTED", note })} className={red}>Send back</button></div>
        </div>
      ) : (
        <div className="flex gap-2"><button disabled={busy} onClick={() => onDecide({ decision: "APPROVED" })} className={dark}>Approve quality check</button><button onClick={() => setRejecting(true)} className={red}>Send back</button></div>
      ))}
    </section>
  );
}

function Payments({ order, tranches, busy, escrow }) {
  const locked = !!order.poAcceptedAt;
  const started = !locked && stageIndex(order.currentStage) >= stageIndex("dispatched");
  const [f, setF] = useState({
    vendorOrderValue: order.vendorOrderValue || "",
    totalOrderValue: order.totalOrderValue || "",
    gstRatePct: order.gstRatePct ?? "",
    slaDays: order.slaDays || 14,
    escrowTier: order.escrowTier || "SMALL_50_50",
    customSplits: order.customSplits?.length === 3 ? order.customSplits : [50, 25, 25],
  });
  const [refs, setRefs] = useState({});
  const [waive, setWaive] = useState("");
  const [receipt, setReceipt] = useState("");
  const needsPickup = pickupUnproved(order, tranches);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const margin = f.totalOrderValue && f.vendorOrderValue ? f.totalOrderValue - f.vendorOrderValue : null;

  return (
    <section className="space-y-3">
      <Title>Payment terms and manufacturer payments</Title>
      {!locked && !started && (
        <form onSubmit={(e) => { e.preventDefault(); escrow({ action: "configure", ...f }); }} className="p-4 bg-[#FAF7F2] border border-[#E8DDD0] rounded-xl space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1"><span>Pay to manufacturer (₹)</span><input required type="number" min="1" step="0.01" value={f.vendorOrderValue} onChange={set("vendorOrderValue")} className={field} /></label>
            <label className="space-y-1"><span>Buyer pays (₹, with GST)</span><input required type="number" min="1" step="0.01" value={f.totalOrderValue} onChange={set("totalOrderValue")} className={field} /></label>
            <label className="space-y-1"><span>GST rate (%)</span><input type="number" min="0" max="40" step="0.01" value={f.gstRatePct} onChange={set("gstRatePct")} placeholder="Ask your accountant" className={field} /></label>
            <label className="space-y-1"><span>Days to dispatch</span><input required type="number" min="1" max="365" value={f.slaDays} onChange={set("slaDays")} className={field} /></label>
          </div>
          {margin !== null && margin < 0 && <p className="text-amber-800 flex gap-2"><AlertTriangle size={16} className="shrink-0" /> The manufacturer would be paid more than the buyer pays.</p>}
          <label className="block space-y-1"><span>Payment plan</span>
            <select value={f.escrowTier} onChange={set("escrowTier")} className={field}>
              <option value="SMALL_50_50">Small order: 50% on acceptance, 50% after buyer verifies</option>
              <option value="BIG_50_25_25">Big order: 50% on acceptance, 25% on pickup, 25% after buyer verifies</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </label>
          {f.escrowTier === "CUSTOM" && (
            <div className="grid grid-cols-3 gap-2">
              {["Acceptance %", "Pickup %", "Buyer verified %"].map((label, i) => (
                <label key={label} className="space-y-1"><span className="text-xs">{label}</span>
                  <input type="number" min="0" max="100" value={f.customSplits[i]} onChange={(e) => setF({ ...f, customSplits: f.customSplits.map((v, n) => (n === i ? Number(e.target.value) : v)) })} className={field} />
                </label>
              ))}
            </div>
          )}
          <p className="text-xs text-[#6B6560]">The manufacturer never sees what the buyer pays. Terms lock when the manufacturer accepts.</p>
          <button disabled={busy} className={dark}>Save terms</button>
        </form>
      )}
      {locked && <p className="text-sm text-[#6B6560]">Manufacturer gets <strong className="text-[#1C1C1A]">{inr(order.vendorOrderValue)}</strong>. Buyer pays <strong className="text-[#1C1C1A]">{inr(order.totalOrderValue)}</strong>.</p>}

      {order.vendorOrderValue > 0 && (
        <ul className="border border-[#E8DDD0] rounded-xl divide-y divide-[#F0E9DF] text-sm">
          {tranches.filter((t) => t.percentage > 0).map((t) => (
            <li key={t.trancheNumber} className="p-3 space-y-2">
              <div className="flex justify-between gap-3">
                <span><strong>{inr(t.amount)}</strong> ({t.percentage}%)<span className="block text-xs text-[#6B6560]">{t.label}</span></span>
                <span className={`text-right font-medium ${STATUS[t.releaseStatus][1]}`}>{STATUS[t.releaseStatus][0]}{t.payoutRef && <span className="block text-xs font-mono">{t.payoutRef} · {fmt(t.releasedAt)}</span>}</span>
              </div>
              {t.releaseStatus === "ELIGIBLE" && (
                <form onSubmit={(e) => { e.preventDefault(); escrow({ action: "release", trancheNumber: t.trancheNumber, payoutRef: refs[t.trancheNumber] }); }} className="flex gap-2">
                  <input required minLength={6} value={refs[t.trancheNumber] || ""} onChange={(e) => setRefs({ ...refs, [t.trancheNumber]: e.target.value })} placeholder="Bank reference (UTR)" aria-label="Bank reference (UTR)" className={field} />
                  <button disabled={busy} className={`${dark} shrink-0`}>Mark paid</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {tranches.some((t) => t.releaseStatus === "ELIGIBLE") && <p className="text-xs text-[#6B6560]">Pay the manufacturer from your bank first, then record the reference here. This page does not transfer money.</p>}

      {needsPickup && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm space-y-2">
          <p className="text-amber-900">The pickup payment is not due yet because nobody has proved the pickup. A courier scan or handover photo does this automatically. If you have a receipt, record it here.</p>
          <input value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="Courier receipt number, or who collected the goods" aria-label="Pickup proof" className={field} />
          <button disabled={busy || receipt.trim().length < 4} onClick={() => escrow({ action: "confirm_pickup", reason: receipt })} className={light}>Confirm pickup</button>
        </div>
      )}

      {locked && order.currentStage === "delivered" && !order.buyerVerifiedAt && !order.disputeFrozen && (
        <details className="text-sm">
          <summary className="font-medium cursor-pointer">Buyer is not verifying?</summary>
          <div className="pt-2 space-y-2">
            <p className="text-[#6B6560]">Accept the delivery yourself to make the final payment due. This is recorded in the evidence pack.</p>
            <input value={waive} onChange={(e) => setWaive(e.target.value)} placeholder="Reason, e.g. buyer confirmed by phone" aria-label="Reason" className={field} />
            <button disabled={busy || !waive.trim()} onClick={() => escrow({ action: "accept_delivery", reason: waive })} className={light}>Accept delivery</button>
          </div>
        </details>
      )}
    </section>
  );
}

function Logistics({ order, carriers, onPatch }) {
  if (!["quality_inspection", "packed", "dispatched"].includes(order.currentStage)) return null;
  return (
    <section className="p-4 rounded-xl border border-[#E8DDD0] space-y-3 text-sm">
      <div><Title>Your logistics partner or driver</Title><p className="text-[#6B6560]">They confirm the pickup, share their location and take a photo at the customer.</p></div>
      <label className="block space-y-1"><span>Logistics partner</span>
        <select value={order.logisticsOrgId?._id || ""} onChange={(e) => onPatch(order._id, { logisticsOrgId: e.target.value || null }, "Logistics partner updated")} className={field}>
          <option value="">None</option>
          {carriers.map((c) => <option key={c._id} value={c._id}>{c.companyName || `${c.firstName} ${c.lastName}`} ({c.maskedCode})</option>)}
        </select>
      </label>
      {["packed", "dispatched"].includes(order.currentStage) && (
        <details><summary className="font-medium cursor-pointer">Or send a link to a driver</summary><div className="pt-3"><DriverLinkForm orderId={order._id} /></div></details>
      )}
    </section>
  );
}

/** Photos the manufacturer added at each step, oldest first. */
function ProgressPhotos({ history = [] }) {
  const photos = history.filter((h) => h.photoUrl);
  if (!photos.length) return null;
  return (
    <section className="space-y-3">
      <Title>Photos from the manufacturer</Title>
      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {photos.map((h, i) => (
          <li key={i} className="text-sm">
            <a href={h.photoUrl} target="_blank" rel="noopener noreferrer" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={h.photoUrl} alt={historyTitle(h.title)} loading="lazy" className="w-full h-32 object-cover rounded-lg border border-[#E8DDD0] bg-[#FAF7F2]" />
            </a>
            <p className="font-medium mt-1.5">{historyTitle(h.title)}</p>
            <p className="text-xs text-[#6B6560]">{fmt(h.updatedAt)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Did it really arrive? Every proof we hold, with the photos beside it. */
function DeliveryCheck({ order: o, evidence, onDelivered }) {
  if (stageIndex(o.currentStage || "order_received") < stageIndex("packed")) return null;
  const media = (stage) => evidence.filter((m) => m.checkpointStage === stage);
  const delivered = o.currentStage === "delivered";
  const proof = o.deliveryProof?.method ? o.deliveryProof : null;
  const checked = !!o.buyerVerifiedAt && !o.unboxingWaivedReason;
  const steps = [
    ["Picked up", !!o.pickupProofAt, o.pickupProofAt ? fmt(o.pickedUpAt || o.pickupProofAt) : "No proof yet", media("3PL_HANDOVER")],
    ["Delivered to the customer", delivered && (!!proof || !!o.buyerVerifiedAt),
      proof ? [DELIVERY_PROOF[proof.method], proof.receivedBy && `received by ${proof.receivedBy}`, proof.note, fmt(proof.at)].filter(Boolean).join(" · ") : delivered && !o.buyerVerifiedAt ? "Marked as delivered, but there is no proof" : delivered ? fmt(o.deliveredAt) : "Not yet",
      media("DELIVERY_PROOF")],
    ["Buyer checked the seal and weight", checked, checked ? fmt(o.buyerVerifiedAt) : o.unboxingWaivedReason ? `Accepted by admin: ${o.unboxingWaivedReason}` : "Not yet. This is the strongest proof", media("BUYER_UNBOXING")],
  ];
  return (
    <section className="p-4 rounded-xl border border-[#E8DDD0] bg-[#FAF7F2] space-y-3">
      <Title>Has it reached the customer?</Title>
      <ol className="space-y-3 text-sm">
        {steps.map(([label, done, detail, files]) => (
          <li key={label} className="flex items-start gap-2">
            {done ? <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-700" /> : <Circle size={18} className="shrink-0 mt-0.5 text-[#9E9088]" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{label}{!done && <span className="sr-only"> (not done)</span>}</p>
              <p className={`break-words ${!done && detail.includes("no proof") ? "text-rose-700" : "text-[#6B6560]"}`}>{detail}</p>
              {files.length > 0 && (
                <ul className="flex flex-wrap gap-3 mt-2">
                  {files.map((m) => (
                    <li key={m._id} className="text-xs">
                      <a href={m.storageUrl} target="_blank" rel="noopener noreferrer" className="w-32 h-24 rounded-lg bg-black flex items-center justify-center overflow-hidden text-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {m.mediaType === "PHOTO" ? <img src={m.storageUrl} alt={`${CHECKPOINT[m.checkpointStage]} photo`} className="w-full h-full object-cover" /> : <span className="inline-flex items-center gap-1">Play video <ExternalLink size={11} /></span>}
                      </a>
                      <span className="block mt-1">{fmt(m.serverTimestamp)}</span>
                      <a className="text-[#4A6741] font-medium hover:underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${m.gpsLat},${m.gpsLng}`}>See place on map</a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
      {onDelivered && !o.disputeFrozen && (o.currentStage === "dispatched" || deliveryUnproved(o)) && (
        <button type="button" onClick={() => onDelivered(o)} className={dark}><CheckCircle2 size={15} /> {delivered ? "Record proof of delivery" : "Mark as delivered"}</button>
      )}
    </section>
  );
}

function Documents({ order }) {
  const priced = order.totalOrderValue > 0;
  const docs = [
    ["vendor_po", "Purchase order"],
    ["seal_label", "Seal label"],
    order.vendorOrderValue > 0 && ["vendor_invoice", "Manufacturer payments"],
    priced && ["buyer_invoice", order.invoiceNumber ? "Tax invoice" : "Proforma invoice"],
    ["packing_list", "Packing list"],
    priced && ["eway_bill", "E-way bill data"],
    ["dispute_pdf", "Evidence pack"],
    order.dppActivated && ["dpp_label", "Passport QR"],
  ].filter(Boolean);
  return (
    <details open className="rounded-lg border border-[#F0E9DF] px-3 py-2">
      <summary className="text-sm font-semibold cursor-pointer select-none">Documents to download</summary>
      <div className="flex flex-wrap gap-2 py-3">
        {docs.map(([type, label]) => <a key={type} href={`/api/orders/${order._id}/documents?type=${type}`} target={type === "eway_bill" ? "_blank" : undefined} rel="noopener noreferrer" className={light}>{label}</a>)}
      </div>
    </details>
  );
}

function Freeze({ busy, onFreeze }) {
  const [reason, setReason] = useState("");
  return (
    <details className="text-sm">
      <summary className="font-medium text-rose-700 cursor-pointer">Report a problem and hold payments</summary>
      <div className="pt-2 flex gap-2">
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What is wrong?" aria-label="What is wrong?" className={field} />
        <button disabled={busy || !reason.trim()} onClick={() => onFreeze(reason)} className={`${red} shrink-0`}>Hold payments</button>
      </div>
    </details>
  );
}

export function NextStepBanner({ order }) {
  return (
    <p className={`flex gap-2.5 text-sm font-medium p-3.5 rounded-xl border ${order.disputeFrozen ? "bg-rose-50 border-rose-200 text-rose-900" : "bg-[#4A6741]/5 border-[#4A6741]/30"}`}>
      {order.disputeFrozen ? <ShieldAlert size={18} className="shrink-0" /> : order.buyerVerifiedAt ? <CheckCircle2 size={18} className="shrink-0 text-[#4A6741]" /> : <Clock size={18} className="shrink-0 text-[#4A6741]" />} {adminNextStep(order)}
    </p>
  );
}

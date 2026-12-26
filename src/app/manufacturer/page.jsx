"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Camera, CheckCircle2, ChevronDown, Clock, Factory, FileText, Loader2, Pencil, Printer, RefreshCw, Search, ShieldAlert, Truck } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import BottomNav, { navSpace, useTab } from "@/components/BottomNav";
import { Payments } from "@/components/account/PartnerProfile";
import ApprovedWelcome from "@/components/ApprovedWelcome";
import LiveCameraCapture from "@/components/LiveCameraCapture";
import DriverLinkForm from "@/components/DriverLinkForm";
import SlaCountdown from "@/components/SlaCountdown";
import ProgressPhotos from "@/components/ProgressPhotos";
import ProgressPhotoPicker, { uploadPhotos } from "@/components/ProgressPhotoPicker";
import { portalNav } from "@/lib/roles";
import { usePolling } from "@/lib/useServerClock";
import { MANUFACTURER_LAST_STAGE, STAGE_INFO, STAGE_ORDER, nextStage, stageIndex } from "@/lib/trackingStages";

const inr = (n) => `₹${(n || 0).toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n || 0) ? 0 : 2, maximumFractionDigits: 2 })}`;
const fmt = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const LAST = stageIndex(MANUFACTURER_LAST_STAGE);

const PAYOUT = {
  LOCKED: ["Not due yet", "text-[#6B6560]"],
  ELIGIBLE: ["Due. KrisluxECO will pay", "text-amber-800"],
  RELEASED: ["Paid", "text-emerald-800"],
  FROZEN_DISPUTE: ["On hold", "text-rose-700"],
};
const ADVANCE = { stem_curing: "Start preparing material", weaving: "Material ready, start making", quality_inspection: "Making done, start finishing", packed: "Mark as packed" };

/** The single thing the workshop should do next on an order. */
const nextStep = (o) => {
  if (o.disputeFrozen) return { kind: "wait", tone: "bad", title: "On hold", text: "KrisluxECO is reviewing a problem with this order. You do not need to do anything now." };
  if (!o.poAcceptedAt && !o.isLegacy) {
    if (o.requirementsPending) return { kind: "wait", title: "Waiting for requirements", text: "KrisluxECO is preparing the details of this order. You can accept it after that." };
    return o.termsReady
      ? { kind: "accept", title: "Accept this order", text: `You will be paid ${inr(o.payoutTotal)}. You have ${o.slaDays} days to dispatch after accepting.` }
      : { kind: "wait", title: "Waiting for payment terms", text: "KrisluxECO is finalising the payment. You can accept the order after that." };
  }
  const qc = o.qcReview.status;
  if (o.currentStage === "quality_inspection" && !o.isLegacy && ["NONE", "REJECTED"].includes(qc)) {
    return { kind: "qc", title: qc === "REJECTED" ? "Record live QC again" : "Record live QC", text: qc === "REJECTED" ? `KrisluxECO asked for changes: ${o.qcReview.note}` : "Print the seal label, stick it on the packed carton, weigh the carton, then take a live photo." };
  }
  if (stageIndex(o.currentStage) < LAST) {
    const to = nextStage(o.currentStage);
    return { kind: "advance", to, title: ADVANCE[to], text: `Now: ${STAGE_INFO[o.currentStage].label}. Add photos of the work to go to the next step.` };
  }
  if (o.currentStage === "packed") {
    return o.isLegacy || qc === "APPROVED"
      ? { kind: "handover", title: "Ready for pickup", text: "Hand the cartons to the KrisluxECO courier. If you use your own driver, they take the cartons to the KrisluxECO hub, not to the customer." }
      : { kind: "wait", title: "Waiting for QC approval", text: "KrisluxECO is checking your photo, weight and seal. Do not hand over the cartons yet." };
  }
  return { kind: "wait", tone: "good", title: o.currentStage === "delivered" ? "Delivered" : "Dispatched", text: o.currentStage === "delivered" ? "The order has reached the customer." : "The order is on its way." };
};

const needsAction = (o) => ["accept", "qc", "advance", "handover"].includes(nextStep(o).kind);
const TABS = [
  ["todo", "To do", needsAction],
  ["waiting", "Waiting", (o) => !needsAction(o) && stageIndex(o.currentStage) <= LAST],
  ["done", "Sent out", (o) => stageIndex(o.currentStage) > LAST],
];
const TAB_KEYS = [...TABS.map((t) => t[0]), "payments"];

const primary = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-bold disabled:opacity-60";
const secondary = "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#E8DDD0] hover:bg-[#FAF7F2] text-sm font-semibold";

export default function ManufacturerPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useTab(TAB_KEYS);
  const [q, setQ] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/manufacturer/orders", { cache: "no-store" });
      const d = await res.json();
      if (d.code === "KYC_REQUIRED") return window.location.assign("/onboarding/kyc");
      if (!res.ok) throw new Error(d.message);
      setData(d);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load your orders. Check your connection.");
    }
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);
  usePolling(load, 60000);

  const orders = data?.orders || [];
  const paying = tab === "payments";
  const filter = TABS.find((t) => t[0] === tab)?.[2] || (() => false);
  const text = q.trim().toLowerCase();
  const list = orders.filter((o) => filter(o) && (!text || o.poCode?.toLowerCase().includes(text) || o.items.some((i) => i.productName.toLowerCase().includes(text))));
  const due = orders.flatMap((o) => o.payouts).filter((p) => p.releaseStatus === "ELIGIBLE").reduce((n, p) => n + p.amount, 0);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title={data?.workshop?.workshopName || "Workshop portal"} name={data?.supervisor} code={data?.code} home="/manufacturer" nav={portalNav("/manufacturer")} />
      <main className={`max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5 ${navSpace}`}>
        {data?.isAdminPreview && <p className="text-sm p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">Admin preview of every workshop&apos;s orders. Read-only.</p>}
        {data && !data.isAdminPreview && <ApprovedWelcome code={data.code}>New orders will appear on this page. We will also email you when one comes in.</ApprovedWelcome>}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-serif font-bold">{paying ? "Payments" : <><span className="md:hidden">{TABS.find((t) => t[0] === tab)[1]}</span><span className="hidden md:inline">Your orders</span></>}</h1>
            {data && <p className="text-sm text-[#6B6560] mt-1">Payment due to you: <strong className="text-[#1C1C1A]">{inr(due)}</strong>{!data.isAdminPreview && <> · Trust score: <strong className="text-[#1C1C1A]">{data.trustScore} of 100</strong></>}</p>}
          </div>
          <button onClick={load} aria-label="Refresh" className={`${secondary} min-h-11 shrink-0`}><RefreshCw size={15} /> <span className="hidden sm:inline">Refresh</span></button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="hidden md:flex gap-2">
            {TABS.map(([key, label, f]) => (
              <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)} className={`px-4 py-2 rounded-full text-sm font-medium border ${tab === key ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white border-[#E8DDD0]"}`}>
                {label} {orders.filter(f).length}
              </button>
            ))}
            <button aria-pressed={paying} onClick={() => setTab("payments")} className={`px-4 py-2 rounded-full text-sm font-medium border ${paying ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white border-[#E8DDD0]"}`}>Payments</button>
          </div>
          <div className={`relative sm:w-64 ${paying ? "hidden" : ""}`}>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6560]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search PO or product" aria-label="Search orders" className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm bg-white border border-[#E8DDD0] rounded-lg" />
          </div>
        </div>

        {notice && <p role="status" className="text-sm p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
        {!data && !error && <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>}
        {data && paying && <Payments orders={orders} full />}
        {data && !paying && list.length === 0 && (
          <div className="bg-white border border-[#E8DDD0] rounded-2xl px-6 py-14 text-center text-sm text-[#6B6560]">
            <Factory size={30} className="mx-auto mb-2 opacity-40" />
            {q ? "No orders match your search." : { todo: "Nothing to do right now. New orders will appear here.", waiting: "No orders are waiting on KrisluxECO.", done: "No orders sent out yet." }[tab]}
          </div>
        )}
        {list.map((o) => (
          <OrderCard key={o._id} order={o} readOnly={data.isAdminPreview} onChanged={(msg) => { setNotice(msg || ""); load(); }} />
        ))}
      </main>
      <BottomNav home="/manufacturer" active={tab} onSelect={setTab} badges={{ todo: orders.filter(needsAction).length }} />
    </div>
  );
}

function OrderCard({ order: o, readOnly, onChanged }) {
  const step = nextStep(o);
  const idx = stageIndex(o.currentStage);
  const doc = (type) => `/api/orders/${o._id}/documents?type=${type}`;
  const tone = step.tone === "bad" ? "bg-rose-50 border-rose-200" : step.kind === "wait" ? "bg-[#FAF7F2] border-[#E8DDD0]" : "bg-[#4A6741]/5 border-[#4A6741]/40";
  const Icon = step.tone === "bad" ? ShieldAlert : step.tone === "good" ? CheckCircle2 : step.kind === "wait" ? Clock : step.kind === "qc" ? Camera : step.kind === "handover" ? Truck : ArrowRight;

  return (
    <article className="bg-white border border-[#E8DDD0] rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-mono font-bold">{o.poCode}</h2>
          <p className="text-sm text-[#6B6560]">{o.items.map((i) => `${i.quantity} × ${i.productName}`).join(", ")}</p>
        </div>
        <SlaCountdown deadline={o.slaDispatchDeadline} completed={idx > LAST} />
      </header>

      <p className="sm:hidden !mb-2 text-sm"><strong>{STAGE_INFO[o.currentStage].label}</strong> <span className="text-[#6B6560]">Step {idx + 1} of {STAGE_ORDER.length}</span></p>
      <ol className="grid gap-1 max-sm:!mt-0" style={{ gridTemplateColumns: `repeat(${STAGE_ORDER.length}, 1fr)` }} aria-label={`Progress: ${STAGE_INFO[o.currentStage].label}`}>
        {STAGE_ORDER.map((s, i) => (
          <li key={s} aria-current={i === idx ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full ${i <= idx ? "bg-[#4A6741]" : "bg-[#E8DDD0]"}`} />
            <span className={`hidden sm:block text-xs mt-1.5 ${i === idx ? "font-semibold" : "text-[#6B6560]"}`}>{STAGE_INFO[s].label}</span>
          </li>
        ))}
      </ol>

      <section className={`border rounded-xl p-4 sm:p-5 space-y-4 ${tone}`}>
        <div className="flex gap-3">
          <Icon size={20} className={`shrink-0 mt-0.5 ${step.tone === "bad" ? "text-rose-700" : "text-[#4A6741]"}`} />
          <div><h3 className="font-semibold">{step.title}</h3><p className="text-sm text-[#6B6560] mt-0.5">{step.text}</p></div>
        </div>
        {!readOnly && <StepAction key={`${o.currentStage}-${step.kind}`} order={o} step={step} doc={doc} onChanged={onChanged} />}
      </section>

      <SentPhotos order={o} readOnly={readOnly} onChanged={onChanged} />

      <details className="group border-t border-[#F0E9DF] pt-4">
        <summary className="flex items-center gap-1.5 min-h-11 -my-2 text-sm font-semibold cursor-pointer list-none"><ChevronDown size={16} className="transition-transform group-open:rotate-180" /> Details, payments and history</summary>
        <div className="grid md:grid-cols-2 gap-6 pt-4 text-sm">
          <div className="space-y-4">
            <div>
              <h4 className="font-semibold mb-2">What to make</h4>
              <ul className="space-y-1.5">
                {o.items.map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.productName}{(i.material || i.dimensions) && <span className="block text-xs text-[#6B6560]">{[i.material, i.dimensions].filter(Boolean).join(" · ")}</span>}</span><strong>{i.quantity} pcs</strong></li>)}
              </ul>
              {o.additionalInfo && <p className="mt-3 p-3 bg-[#FAF7F2] rounded-lg whitespace-pre-line">{o.additionalInfo}</p>}
              {o.customizationFileUrl && <a href={o.customizationFileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 mt-3 font-semibold text-[#4A6741] hover:underline"><FileText size={14} /> Design file</a>}
            </div>
            {o.payouts.length > 0 && (
              <div>
                <h4 className="font-semibold mb-2">Your payments</h4>
                <ul className="divide-y divide-[#F0E9DF] border border-[#F0E9DF] rounded-lg">
                  {o.payouts.filter((p) => p.percentage > 0).map((p) => (
                    <li key={p.trancheNumber} className="p-3 flex justify-between gap-3">
                      <span>{inr(p.amount)} <span className="text-[#6B6560]">({p.percentage}%)</span><span className="block text-xs text-[#6B6560]">{p.label}</span></span>
                      <span className={`text-right font-medium ${PAYOUT[p.releaseStatus][1]}`}>{PAYOUT[p.releaseStatus][0]}{p.payoutRef && <span className="block text-xs font-mono">{p.payoutRef}</span>}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <a href={doc("vendor_po")} className={secondary}><FileText size={14} /> Purchase order</a>
              {o.payouts.length > 0 && <a href={doc("vendor_invoice")} className={secondary}><FileText size={14} /> Payment statement</a>}
            </div>
          </div>
          <div>
            <h4 className="font-semibold mb-2">History</h4>
            <ol className="space-y-3 border-l border-[#E8DDD0] pl-4">
              {[...o.stageHistory].reverse().map((h, i) => (
                <li key={i}>
                  <p className="font-medium">{h.title}</p>
                  <p className="text-xs text-[#6B6560]">{fmt(h.updatedAt)}</p>
                  {h.note && <p className="text-[#6B6560]">{h.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </details>
    </article>
  );
}

/** Photos already sent. The workshop can correct them until the order is dispatched. */
function SentPhotos({ order: o, readOnly, onChanged }) {
  const sent = o.stageHistory.filter((h) => h.photos.length).reverse();
  if (!sent.length) return null;
  const open = !readOnly && !o.disputeFrozen && stageIndex(o.currentStage) <= LAST;
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Photos you sent</h3>
        {open && <p className="text-sm text-[#6B6560]">Added a wrong photo? You can change it until the order is dispatched.</p>}
      </div>
      {sent.map((h) => <SentStep key={h.id} order={o} entry={h} open={open && h.own} onChanged={onChanged} />)}
    </section>
  );
}

function SentStep({ order: o, entry, open, onChanged }) {
  const [photos, setPhotos] = useState(null); // null = not editing
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const list = await uploadPhotos(o._id, photos);
      const res = await fetch("/api/manufacturer/photos", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quoteId: o._id, entryId: entry.id, photos: list }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "Could not save. Please try again.");
      setPhotos(null);
      onChanged(d.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border border-[#F0E9DF] rounded-xl p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{entry.title}<span className="block text-xs font-normal text-[#6B6560]">{fmt(entry.updatedAt)}</span></p>
        {open && !photos && <button type="button" onClick={() => { setPhotos(entry.photos); setError(""); }} className={`${secondary} min-h-11 shrink-0`}><Pencil size={14} /> Edit photos</button>}
      </div>
      {open && photos ? (
        <div className="mt-3 space-y-3">
          <ProgressPhotoPicker items={o.items} photos={photos} onChange={setPhotos} disabled={busy} />
          {!photos.length && <p className="text-sm text-[#6B6560]">Keep at least one photo.</p>}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !photos.length} onClick={save} className={primary}>{busy && <Loader2 size={15} className="animate-spin" />} Save photos</button>
            <button type="button" disabled={busy} onClick={() => setPhotos(null)} className={secondary}>Cancel</button>
          </div>
        </div>
      ) : (
        <ProgressPhotos entry={entry} />
      )}
    </div>
  );
}

function StepAction({ order: o, step, doc, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);

  const send = async (url, options) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, options);
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "Could not save. Please try again.");
      onChanged(d.message || "Order updated.");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const accept = () => {
    if (window.confirm(`Accept ${o.poCode} for ${inr(o.payoutTotal)}? You must dispatch within ${o.slaDays} days.`))
      send("/api/manufacturer/po-accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: o._id }) });
  };
  const advance = async () => {
    setBusy(true);
    setError("");
    let list;
    try {
      list = await uploadPhotos(o._id, photos);
    } catch (err) {
      setError(err.message);
      return setBusy(false);
    }
    await send("/api/manufacturer/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quoteId: o._id, stage: step.to, note, photos: list }) });
  };
  const problem = error && <p role="alert" className="text-sm text-rose-700">{error}</p>;
  const spin = busy && <Loader2 size={15} className="animate-spin" />;

  if (step.kind === "accept") {
    return (
      <div className="space-y-3">
        {o.payouts.length > 0 && (
          <ul className="text-sm space-y-1">
            {o.payouts.filter((p) => p.percentage > 0).map((p) => <li key={p.trancheNumber}><strong>{inr(p.amount)}</strong> when: {p.label}</li>)}
          </ul>
        )}
        {problem}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} onClick={accept} className={`${primary} w-full sm:w-auto`}>{spin} Accept order</button>
          <a href={doc("vendor_po")} className={`${secondary} w-full sm:w-auto`}><FileText size={14} /> Read purchase order</a>
        </div>
      </div>
    );
  }
  if (step.kind === "qc") {
    return (
      <div className="space-y-4">
        <a href={doc("seal_label")} className={`${secondary} w-full sm:w-auto`}><Printer size={15} /> Print seal label</a>
        <LiveCameraCapture orderId={o._id} checkpointStage="PRE_DISPATCH_QC" requireWeight requireSeal submitLabel="Send for approval" onSuccess={(d) => onChanged(d.message)} />
      </div>
    );
  }
  if (step.kind === "advance") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[#6B6560]">Add up to 4 photos of each product. At least one photo is required. The customer will see them.</p>
        <ProgressPhotoPicker items={o.items} photos={photos} onChange={setPhotos} disabled={busy} />
        <label className="block text-sm font-medium space-y-1.5"><span>Note for the customer (optional)</span>
          <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="w-full text-base sm:text-sm px-3 py-2.5 bg-white border border-[#E8DDD0] rounded-lg font-normal" />
        </label>
        {problem}
        <button disabled={busy || !photos.length} onClick={advance} className={`${primary} w-full sm:w-auto`}>{spin} {step.title} <ArrowRight size={15} /></button>
      </div>
    );
  }
  if (step.kind === "handover") {
    return (
      <details><summary className="py-3 px-4 rounded-lg bg-white border border-[#E8DDD0] text-sm font-semibold cursor-pointer">Use my own driver</summary><div className="pt-3"><DriverLinkForm orderId={o._id} /></div></details>
    );
  }
  return null;
}

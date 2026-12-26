"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Factory,
  Plus,
  Truck,
  CheckCircle2,
  RefreshCw,
  Eye,
  Copy,
  Check,
  Mail,
  Ban,
  Unlock,
  Send,
  AlertTriangle,
  MessageCircle,
  Users,
  Package,
  ArrowLeft,
  Map as MapIcon,
  ChevronLeft,
  ChevronRight,
  FileText,
  Settings2,
  Loader2,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { ADMIN_PROOFS, DELIVERY_PROOF, briefPending, deliveryUnproved, dispatchLate } from "@/lib/orderRules";
import { STAGE_ORDER, STAGE_INFO, historyTitle, stageIndex } from "@/lib/trackingStages";
import { COURIERS, findCourier, buildTrackingUrl } from "@/lib/couriers";
import ProgressPhotos from "@/components/ProgressPhotos";
import MasterClockBadge from "@/components/MasterClockBadge";
import SlaCountdown from "@/components/SlaCountdown";
import OrderControls, { NextStepBanner, adminNextStep, canDispatch } from "@/components/admin/OrderControls";
import ShipmentMap from "@/components/admin/ShipmentMap";
import RegionalTrackingMap from "@/components/RegionalTrackingMap";
import { usePolling } from "@/lib/useServerClock";
import { Chips, FilterBar, Modal, PageHead, periodDates, whatsappUrl } from "@/components/admin/ui";

/* ----------------------------- constants ----------------------------- */

// Lists that need the admin, in the order the work happens.
const NEEDS = [["disputes", "Problems"], ["delivery_issue", "Delivery failed"], ["overdue", "Late"], ["brief", "Check buyer notes"], ["unassigned", "No manufacturer"], ["terms", "Set payment terms"], ["waiting_accept", "Not accepted yet"], ["qc_review", "Approve quality"], ["invoice_due", "Issue invoice"], ["payout_due", "Pay manufacturer"], ["verify_pending", "Buyer not checked"]];
const STEPS = [["open", "All running"], ["received", "Approved"], ["in_production", "Being made"], ["ready", "Packed"], ["shipped", "On the way"], ["delivered", "Delivered"], ["success", "Successful"], ["all", "All orders"]];
const VIEWS = [...NEEDS, ...STEPS].map(([key]) => key).concat("custom_designs");
const FILTERS = { q: "", maker: "", type: "", period: "", from: "", to: "", sort: "updated" };

const STAGE_TONE = {
  order_received: "bg-slate-100 text-slate-700",
  stem_curing: "bg-amber-100 text-amber-800",
  weaving: "bg-violet-100 text-violet-800",
  quality_inspection: "bg-sky-100 text-sky-800",
  packed: "bg-indigo-100 text-indigo-800",
  dispatched: "bg-blue-100 text-blue-800",
  delivered: "bg-emerald-100 text-emerald-800",
};

const ACCOUNT_BADGE = {
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  invited: { label: "Invite sent", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  invite_expired: { label: "Invite expired", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  blocked: { label: "Blocked", cls: "bg-gray-100 text-gray-600 border-gray-200" },
};

const EMPTY_MFR = {
  firstName: "",
  lastName: "",
  email: "",
  mobile: "",
  workshopName: "",
  artisanCluster: "Begusarai, Bihar",
  specialization: "Water Hyacinth Twill Weaving",
};

const input =
  "w-full bg-white border border-[#E8DDD0] rounded-lg px-3 py-2 text-sm text-[#1C1C1A] placeholder:text-[#B5ABA0] focus:outline-none focus:ring-2 focus:ring-[#4A6741]/25 focus:border-[#4A6741]";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 bg-[#4A6741] hover:bg-[#3d5636] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50";
const btnGhost =
  "inline-flex items-center justify-center gap-2 bg-white hover:bg-[#FAF7F2] text-[#1C1C1A] border border-[#E8DDD0] px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50";
const btnSmall =
  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50";

const toDateInput = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const fmtDateTime = (d) =>
  new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const isOverdue = (o) =>
  dispatchLate(o) ||
  (o.targetCompletionDate &&
    stageIndex(o.currentStage || "order_received") < stageIndex("packed") &&
    new Date(o.targetCompletionDate).setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0));
// Self-registered partners have a company name, invited ones a manufacturer name.
const vendorName = (m) => m.companyName || m.workshopDetails?.workshopName || `${m.firstName} ${m.lastName}`;
const isNew = (m) => m.kyc === "approved" && m.approvedAt && Date.now() - new Date(m.approvedAt) < 7 * 86400000;
const workshopLabel = (m) =>
  `${vendorName(m)}${
    m.isBlocked ? " (blocked)" : m.kyc !== "approved" ? " (KYC not approved)" : m.accountState !== "active" ? " (not activated)" : ""
  }`;

/* ----------------------------- small UI ------------------------------ */

function StageBar({ stage }) {
  const idx = stageIndex(stage);
  return (
    <div className="flex gap-0.5 mt-1.5" aria-hidden="true">
      {STAGE_ORDER.map((s, i) => (
        <span key={s} className={`h-1 flex-1 rounded-full ${i <= idx ? "bg-[#4A6741]" : "bg-[#E8DDD0]"}`} />
      ))}
    </div>
  );
}

/** Named steps with dates, so the admin can see where the order is. */
function StageSteps({ order }) {
  const idx = stageIndex(order.currentStage || "order_received");
  const when = (s) => (order.stageHistory || []).findLast((h) => h.stage === s && historyTitle(h.title) === STAGE_INFO[s].title)?.updatedAt;
  return (
    <>
      <p className="lg:hidden text-sm"><strong>{STAGE_INFO[STAGE_ORDER[idx]].label}</strong> <span className="text-[#6B6560]">Step {idx + 1} of {STAGE_ORDER.length}</span></p>
      <div className="lg:hidden"><StageBar stage={STAGE_ORDER[idx]} /></div>
      <ol className="hidden lg:grid grid-cols-7" aria-label="Order steps">
        {STAGE_ORDER.map((s, i) => {
          const done = i < idx || s === "delivered" && i === idx;
          const now = i === idx && !done;
          return (
            <li key={s} aria-current={i === idx ? "step" : undefined} className="relative px-1 text-center">
              {i > 0 && <span className={`absolute top-3 right-1/2 w-full h-0.5 ${i <= idx ? "bg-[#4A6741]" : "bg-[#E8DDD0]"}`} />}
              <span className={`relative z-10 mx-auto w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2 ${done ? "bg-[#4A6741] border-[#4A6741] text-white" : now ? "bg-white border-[#4A6741] text-[#4A6741]" : "bg-white border-[#E8DDD0] text-[#6B6560]"}`}>{done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
              <span className={`block mt-1.5 text-xs leading-tight ${i === idx ? "font-bold text-[#1C1C1A]" : "text-[#6B6560]"}`}>{STAGE_INFO[s].label}</span>
              {i <= idx && when(s) && <span className="block text-xs text-[#6B6560]">{new Date(when(s)).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Section({ title, id, children }) {
  return (
    <section id={id} className="space-y-3 scroll-mt-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      {children}
    </section>
  );
}

function Pagination({ page, totalPages, total, limit, onPage, onLimit }) {
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const pages = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[#F0E9DF] text-sm text-[#6B6560]">
      <div className="flex items-center gap-3">
        <span>
          Showing <strong className="text-[#1C1C1A]">{from}–{to}</strong> of <strong className="text-[#1C1C1A]">{total}</strong>
        </span>
        {onLimit && (
          <select
            value={limit}
            onChange={(e) => onLimit(Number(e.target.value))}
            className="border border-[#E8DDD0] rounded-md px-2 py-1 text-xs bg-white"
            aria-label="Rows per page"
          >
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>{n} / page</option>
            ))}
          </select>
        )}
      </div>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="p-1.5 rounded-md border border-[#E8DDD0] bg-white disabled:opacity-40 hover:bg-[#FAF7F2]"
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`e${i}`} className="px-2">…</span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`min-w-8 h-8 px-2 rounded-md text-sm border ${
                p === page ? "bg-[#4A6741] border-[#4A6741] text-white" : "bg-white border-[#E8DDD0] hover:bg-[#FAF7F2]"
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          className="p-1.5 rounded-md border border-[#E8DDD0] bg-white disabled:opacity-40 hover:bg-[#FAF7F2]"
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

/** The one button that moves this order forward. */
function NextAction({ o, manufacturers, open, dispatch, deliver }) {
  const stage = o.currentStage || "order_received";
  const main = `${btnSmall} bg-[#4A6741] hover:bg-[#3d5636] text-white`;
  const go = (label) => <button onClick={open} className={main}>{label}</button>;
  const wa = (label, phone, text) => <a href={whatsappUrl(phone, text)} target="_blank" rel="noopener noreferrer" className={main}><MessageCircle size={14} /> {label}</a>;
  if (o.disputeFrozen && o.disputeOutcome !== "VENDOR_FAULT") return <button onClick={open} className={`${btnSmall} bg-rose-700 text-white`}>Solve problem</button>;
  if (stage === "dispatched" && o.deliveryIssue?.status) return <button onClick={open} className={`${btnSmall} bg-rose-700 text-white`}>Delivery problem</button>;
  if (stage === "order_received" && !o.poAcceptedAt) {
    if (briefPending(o)) return go("Check notes");
    if (!(o.vendorOrderValue > 0)) return go("Set terms");
    if (!o.assignedManufacturer) return go("Assign");
    const m = manufacturers.find((x) => x._id === o.assignedManufacturer._id);
    return m?.mobile ? wa("Remind", m.mobile, `Hello ${m.firstName}, purchase order ${o.manufacturerPoCode} is waiting for you. Please open your KrisluxECO account and accept it: ${window.location.origin}/manufacturer`) : null;
  }
  if (o.qcReview?.status === "PENDING" && stageIndex(stage) < stageIndex("dispatched")) return go("Check quality");
  if (stage === "packed" && canDispatch(o)) return <button onClick={dispatch} className={main}><Truck size={14} /> Send</button>;
  if (stage === "dispatched") return <button onClick={deliver} className={main}><CheckCircle2 size={14} /> Delivered</button>;
  if (o.poAcceptedAt && deliveryUnproved(o)) return <button onClick={deliver} className={main}><CheckCircle2 size={14} /> Add proof</button>;
  if (o.payoutDue) return go("Pay manufacturer");
  if (stage === "delivered" && o.poAcceptedAt && !o.buyerVerifiedAt && o.userId) return wa("Ask buyer", o.customerDetails?.phone, `Hello ${o.customerDetails?.contactPerson || ""}, please check your KrisluxECO delivery ${o.trackingCode} here before opening the carton: ${window.location.origin}/user/orders/${o._id}/verify`);
  if (o.poAcceptedAt && !o.invoiceNumber && stageIndex(stage) >= stageIndex("packed")) return go("Issue invoice");
  return null;
}

/* ------------------------------ page -------------------------------- */

function ProductionBoard() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  // All filters live in the URL, so every view is a shareable / bookmarkable link.
  const tab = ["manufacturers", "map"].includes(sp.get("tab")) ? sp.get("tab") : "orders";
  const view = VIEWS.includes(sp.get("view")) ? sp.get("view") : "open";
  const f = Object.fromEntries(Object.entries(FILTERS).map(([k, d]) => [k, sp.get(k) || d]));
  const range = periodDates(f);
  const page = Math.max(1, parseInt(sp.get("page"), 10) || 1);
  const limit = [10, 20, 50].includes(Number(sp.get("limit"))) ? Number(sp.get("limit")) : 20;
  const openId = sp.get("order");
  const dispatchId = sp.get("dispatch");

  const [orders, setOrders] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 10 });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");
  const [workshopPage, setWorkshopPage] = useState(1);

  const [showAdd, setShowAdd] = useState(false);
  const [newMfr, setNewMfr] = useState(EMPTY_MFR);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [inviteResult, setInviteResult] = useState(null);

  const [pinned, setPinned] = useState(null);
  const findOrder = (id) => (id ? orders.find((o) => o._id === id) || (pinned?._id === id ? pinned : null) : null);
  const drawerOrder = findOrder(openId);
  const dispatchOrder = findOrder(dispatchId);

  const setParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(sp.toString());
      const defaults = { page: "1", view: "open", tab: "orders", limit: "20", sort: "updated" };
      Object.entries(patch).forEach(([k, v]) => {
        const val = v === null || v === undefined ? "" : String(v);
        if (!val || defaults[k] === val) next.delete(k);
        else next.set(k, val);
      });
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [sp, router, pathname]
  );

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3800);
  };

  /* ------------------------------ data ------------------------------ */
  const loadData = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit), view, q: f.q, maker: f.maker, type: f.type, from: range.from, to: range.to, sort: f.sort });
        const res = await fetch(`/api/admin/production?${params}`, { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data.success) {
          let list = data.orders || [];
          setOrders(list);
          // Keep the open order available even when it is not on this page,
          // e.g. from an email link or after an action moved it to another view.
          if (openId && !list.some((o) => o._id === openId)) {
            const one = await fetch(`/api/admin/production?view=all&order=${encodeURIComponent(openId)}`, { cache: "no-store" }).then((r) => r.json());
            setPinned(one.orders?.[0] || null);
          } else setPinned(null);
          setManufacturers(data.manufacturers || []);
          setCarriers(data.carriers || []);
          setCounts(data.counts || {});
          setPagination(data.pagination);
        } else {
          showToast(data.message || "Failed to load orders", "error");
        }
      } catch {
        showToast("Network error while loading orders", "error");
      } finally {
        setLoading(false);
      }
    },
    [page, limit, view, f.q, f.maker, f.type, f.sort, range.from, range.to, openId]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // defer so state updates happen outside the effect body
      if (!cancelled) loadData(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  // Pick up new approvals and partner updates without a manual refresh.
  const refreshQuietly = useCallback(() => loadData(false), [loadData]);
  usePolling(refreshQuietly, 45000);

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      showToast("Could not copy — select and copy manually", "error");
    }
  };

  const patchOrder = async (quoteId, payload, successMsg) => {
    setBusy(quoteId);
    try {
      const res = await fetch("/api/admin/production", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteId, ...payload }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders((prev) => prev.map((o) => (o._id === quoteId ? data.order : o)));
        setPinned((p) => (p?._id === quoteId ? data.order : p));
        showToast(successMsg + (data.notified ? " · customer emailed" : "") + (data.emailFailed?.length ? `. The email to ${data.emailFailed.join(" and ")} was not sent, so please tell them directly.` : ""));
        loadData(false); // refresh counts
        return true;
      }
      showToast(data.message || "Update failed", "error");
    } catch {
      showToast("Network error", "error");
    } finally {
      setBusy("");
    }
    return false;
  };

  const [deliverFor, setDeliverFor] = useState(null); // the order whose proof of delivery is being entered
  const markDelivered = (order) => setDeliverFor(order);

  const openDrawer = (id) => setParams({ order: id, dispatch: null });
  const closeDrawer = useCallback(() => setParams({ order: null }), [setParams]);
  const openDispatch = (o) => setParams({ dispatch: o._id });
  const closeDispatch = useCallback(() => setParams({ dispatch: null }), [setParams]);

  /* ---------------------------- manufacturers --------------------------- */
  const handleCreateManufacturer = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const res = await fetch("/api/admin/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newMfr),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowAdd(false);
        setInviteResult({
          name: `${newMfr.firstName} ${newMfr.lastName}`,
          email: newMfr.email,
          mobile: newMfr.mobile,
          inviteUrl: data.inviteUrl,
          emailSent: data.emailSent,
        });
        setNewMfr(EMPTY_MFR);
        loadData(false);
      } else {
        setFormError(data.message || "Failed to create manufacturer");
      }
    } catch {
      setFormError("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  const manufacturerAction = async (m, action) => {
    if (action === "block" && !window.confirm(`Block ${m.workshopDetails?.workshopName || m.email}? They lose portal access immediately.`))
      return;
    setBusy(m._id);
    try {
      const res = await fetch(`/api/admin/production/manufacturers/${m._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setManufacturers((prev) => prev.map((x) => (x._id === m._id ? { ...x, ...data.manufacturer, activeOrders: x.activeOrders } : x)));
        if (action === "resend_invite") {
          setInviteResult({
            name: `${m.firstName} ${m.lastName}`,
            email: m.email,
            mobile: m.mobile,
            inviteUrl: data.inviteUrl,
            emailSent: data.emailSent,
            isResend: true,
          });
        } else showToast(action === "block" ? "Manufacturer blocked" : "Manufacturer unblocked");
      } else showToast(data.message || "Action failed", "error");
    } catch {
      showToast("Network error", "error");
    } finally {
      setBusy("");
    }
  };

  const removeRecord = async (id, url, ask, done) => {
    if (!window.confirm(ask)) return;
    setBusy(id);
    try {
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return showToast(data.message || "Could not delete", "error");
      showToast(done);
      if (openId) closeDrawer();
      else loadData(false);
    } catch {
      showToast("Network error", "error");
    } finally {
      setBusy("");
    }
  };
  const deleteOrder = (o) => removeRecord(o._id, `/api/admin/orders?id=${o._id}`, `Delete order ${o.trackingCode}? This cannot be undone. The buyer will no longer see it.`, "Order deleted");
  const deleteManufacturer = (m) => removeRecord(m._id, `/api/admin/customers/${m._id}`, `Delete ${vendorName(m)} (${m.email})? Their KYC documents are deleted too. This cannot be undone.`, "Manufacturer deleted");

  const whatsappHref = (r) => {
    const text = `Hello ${r.name}, your KrisluxECO Artisan Manufacturer account is ready. Set your password here (valid 48 hours): ${r.inviteUrl}`;
    const digits = (r.mobile || "").replace(/\D/g, "");
    const phone = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  const WS_PER_PAGE = 10;
  const wsTotalPages = Math.max(1, Math.ceil(manufacturers.length / WS_PER_PAGE));
  const wsPage = Math.min(workshopPage, wsTotalPages);
  const wsRows = manufacturers.slice((wsPage - 1) * WS_PER_PAGE, wsPage * WS_PER_PAGE);

  /* ------------------------------ render ----------------------------- */
  return (
    <div className="w-full space-y-3 text-[#1C1C1A]">
      {toast && (
        <div
          role="status"
          className={`fixed top-5 right-5 z-[80] px-4 py-3 rounded-lg shadow-lg border flex items-center gap-2 text-sm max-w-[calc(100%-40px)] ${
            toast.type === "error" ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-white border-[#4A6741]/30 text-[#1C1C1A]"
          }`}
        >
          {toast.type === "error" ? <AlertTriangle size={16} className="text-rose-600" /> : <CheckCircle2 size={16} className="text-[#4A6741]" />}
          {toast.msg}
        </div>
      )}

      {!drawerOrder && (
      <>
      <PageHead title="Running Orders" text="Give approved orders to a manufacturer, follow the work and send them to the buyer.">
        <span className="hidden lg:block"><MasterClockBadge /></span>
        <button onClick={() => loadData(true)} className={btnGhost} aria-label="Refresh">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
        </button>
        <button onClick={() => { setFormError(""); setShowAdd(true); }} className={btnPrimary}>
          <Plus size={16} /> Add manufacturer
        </button>
      </PageHead>

      {/* Tabs */}
      <div className="flex items-center gap-4 sm:gap-6 border-b border-[#E8DDD0] overflow-x-auto">
        {[
          { key: "orders", label: "Orders", count: counts.all, icon: Package },
          { key: "map", label: "Shipment map", count: counts.shipped, icon: MapIcon },
          { key: "manufacturers", label: "Manufacturers", count: manufacturers.length, icon: Users },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setParams({ tab: t.key, order: null })}
            className={`inline-flex items-center gap-2 pb-2 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
              tab === t.key ? "border-[#4A6741] text-[#4A6741]" : "border-transparent text-[#9E9088] hover:text-[#1C1C1A]"
            }`}
          >
            <t.icon size={16} className="hidden sm:block" /> {t.label}
            {t.count !== undefined && <span className="text-xs bg-[#F4EFE6] text-[#6B6560] px-2 py-0.5 rounded-full">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === "map" && <ShipmentMap onOpen={openDrawer} />}

      {tab === "orders" && (
        <>
          <div className="space-y-2">
            <div className="sm:flex items-start gap-2"><span className="block w-20 shrink-0 text-sm text-[#6B6560] sm:pt-1.5 mb-1">Step</span><Chips label="Step" value={view} onChange={(v) => setParams({ view: v, page: 1 })} items={STEPS.map(([k, t]) => [k, t, counts[k] ?? 0])} /></div>
            {NEEDS.some(([k]) => counts[k] > 0 || k === view) && <div className="sm:flex items-start gap-2"><span className="block w-20 shrink-0 text-sm text-[#6B6560] sm:pt-1.5 mb-1">Needs you</span><Chips label="Needs you" value={view} onChange={(v) => setParams({ view: v === view ? "open" : v, page: 1 })} items={NEEDS.filter(([k]) => counts[k] > 0 || k === view).map(([k, t]) => [k, t, counts[k] ?? 0, true])} /></div>}
          </div>
          <FilterBar f={f} set={(patch) => setParams({ ...patch, page: 1 })} dates total={pagination.total} search="Order ID, buyer, phone, product or invoice"
            selects={[
              ["maker", "Manufacturer", [["", "All manufacturers"], ...manufacturers.map((m) => [m._id, vendorName(m)])]],
              ["type", "Order type", [["", "All types"], ["quote", "Bulk order"], ["custom_design", "Custom design"]]],
            ]}
            sort={[["updated", "Latest change"], ["newest", "Newest first"], ["oldest", "Oldest first"], ["value", "Highest value"]]} />

          {/* Table */}
          <div className="bg-white border border-[#E8DDD0] rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[820px]">
                <thead className="bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-[#9E9088] border-b border-[#E8DDD0]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Order</th>
                    <th className="text-left font-semibold px-3 py-2">Product</th>
                    <th className="text-left font-semibold px-3 py-2 w-56">Manufacturer</th>
                    <th className="text-left font-semibold px-3 py-2 w-64">What is next</th>
                    <th className="text-right font-semibold px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9DF]">
                  {loading && orders.length === 0 ? (
                    [0, 1, 2, 3].map((i) => (
                      <tr key={i}>
                        <td colSpan={5} className="px-4 py-4">
                          <div className="h-10 bg-[#FAF7F2] rounded-lg animate-pulse" />
                        </td>
                      </tr>
                    ))
                  ) : orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-14 text-center text-[#6B6560]">
                        <Factory size={28} className="mx-auto mb-2 opacity-40" />
                        {f.q || f.maker || f.type || f.period ? "No orders match these filters." : <>No orders here. New orders appear after you approve them in <Link href="/admin/orders" className="text-[#4A6741] font-semibold underline">Orders &amp; Quotes</Link>.</>}
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => {
                      const stage = o.currentStage || "order_received";
                      const sIdx = stageIndex(stage);
                      const rowBusy = busy === o._id;
                      const totalQty = o.items?.reduce((n, i) => n + (i.quantity || 0), 0) || 0;
                      const overdue = isOverdue(o);
                      return (
                        <tr key={o._id} className={`hover:bg-[#FCFAF7] ${rowBusy ? "opacity-60" : ""}`}>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <button onClick={() => openDrawer(o._id)} className="font-mono font-semibold text-[#4A6741] hover:underline">
                                {o.trackingCode}
                              </button>
                              <button onClick={() => copy(o.trackingCode, o._id)} className="p-1 text-[#B5ABA0] hover:text-[#1C1C1A]" aria-label="Copy tracking ID">
                                {copied === o._id ? <Check size={13} className="text-[#4A6741]" /> : <Copy size={13} />}
                              </button>
                            </div>
                            <p className="font-medium truncate max-w-[200px]">{o.customerDetails?.companyName || o.customerDetails?.contactPerson || "-"}</p>
                            <span className="text-xs text-[#6B6560]">{fmtDate(o.createdAt)}</span>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate max-w-[200px]" title={o.items?.map((i) => `${i.quantity}× ${i.productName}`).join("\n")}>
                                {o.items?.[0]?.productName}
                              </p>
                              {o.source === "custom_design" && (
                                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#F4EFE6] text-[#8C6D3B] border border-[#C29B5D]/30">
                                  Custom
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#9E9088]">
                              {o.items?.length > 1 ? `+${o.items.length - 1} more · ` : ""}
                              {totalQty} pcs
                              {o.items?.[0]?.prepDayRange ? ` · ${o.items[0].prepDayRange}` : ""}
                            </p>
                            {o.items?.[0]?.material && (
                              <p className="text-[11px] text-[#6B6560] truncate max-w-[210px]" title={o.items[0].material}>
                                {o.items[0].material}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              value={o.assignedManufacturer?._id || ""}
                              disabled={rowBusy || sIdx >= stageIndex("packed")}
                              onChange={(e) =>
                                patchOrder(o._id, { assignedManufacturer: e.target.value || null }, e.target.value ? "Manufacturer assigned" : "Manufacturer removed")
                              }
                              className={`w-full text-xs rounded-lg px-2.5 py-2 border cursor-pointer disabled:cursor-default disabled:bg-[#FAF7F2] ${
                                o.assignedManufacturer ? "bg-white border-[#E8DDD0]" : "bg-rose-50 border-rose-200 text-rose-700"
                              }`}
                            >
                              <option value="">— Assign manufacturer —</option>
                              {manufacturers.map((m) => (
                                <option key={m._id} value={m._id} disabled={m.isBlocked || m.kyc !== "approved"}>
                                  {workshopLabel(m)}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full ${STAGE_TONE[stage]}`}>
                              {STAGE_INFO[stage]?.label}
                            </span>
                            {overdue && <span className="ml-2 text-xs font-semibold text-rose-700">Late</span>}
                            <StageBar stage={stage} />
                            <p className={`text-xs leading-snug mt-1.5 whitespace-normal ${o.disputeFrozen ? "text-rose-700 font-medium" : "text-[#6B6560]"}`}>{adminNextStep(o)}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <NextAction o={o} manufacturers={manufacturers} open={() => openDrawer(o._id)} dispatch={() => openDispatch(o)} deliver={() => markDelivered(o)} />
                              <button onClick={() => openDrawer(o._id)} className={`${btnSmall} border border-[#E8DDD0] hover:border-[#1C1C1A]/40 bg-white`}>
                                <Settings2 size={14} /> Open
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPage={(p) => setParams({ page: p })}
              onLimit={(n) => setParams({ limit: n, page: 1 })}
            />
          </div>
        </>
      )}

      {tab === "manufacturers" && (
        <div className="bg-white border border-[#E8DDD0] rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead className="bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-[#9E9088] border-b border-[#E8DDD0]">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">Manufacturer</th>
                  <th className="text-left font-semibold px-3 py-2">Contact person</th>
                  <th className="text-left font-semibold px-3 py-2">Account</th>
                  <th className="text-left font-semibold px-3 py-2">Active orders</th>
                  <th className="text-left font-semibold px-3 py-2">Last login</th>
                  <th className="text-right font-semibold px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9DF]">
                {wsRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-14 text-center text-[#9E9088]">
                      {loading ? "Loading…" : "No manufacturers yet. Press “Add manufacturer” to invite one, or approve one in KYC Approvals."}
                    </td>
                  </tr>
                ) : (
                  wsRows.map((m) => {
                    const badge = ACCOUNT_BADGE[m.accountState] || ACCOUNT_BADGE.invited;
                    const rowBusy = busy === m._id;
                    return (
                      <tr key={m._id} className={`hover:bg-[#FCFAF7] ${rowBusy ? "opacity-60" : ""}`}>
                        <td className="px-3 py-2.5">
                          <p className="font-medium">
                            {vendorName(m)}
                            {isNew(m) && <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-[#4A6741] text-white">New</span>}
                          </p>
                          <p className="text-xs text-[#9E9088]">
                            {[m.workshopDetails?.artisanCluster, m.workshopDetails?.specialization].filter(Boolean).join(" · ")}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p>{m.firstName} {m.lastName}</p>
                          <p className="text-xs text-[#9E9088]">{m.email}{m.mobile ? ` · ${m.mobile}` : ""}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`text-xs px-2 py-1 rounded-full border ${badge.cls}`}>{badge.label}</span>
                          <Link href="/admin/kyc" className={`block text-xs mt-1.5 hover:underline ${m.kyc === "approved" ? "text-emerald-700" : "text-amber-800"}`}>
                            {{ approved: `KYC approved · ${m.maskedCode}`, review: "KYC to review", rejected: "KYC sent back", suspended: "KYC suspended", not_submitted: "KYC not submitted" }[m.kyc]}
                          </Link>
                          {m.accountState === "invited" && m.inviteTokenExpires && (
                            <p className="text-[11px] text-[#9E9088] mt-1">expires {fmtDateTime(m.inviteTokenExpires)}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">{m.activeOrders}</td>
                        <td className="px-3 py-2.5 text-[#6B6560]">{m.lastLogin ? fmtDate(m.lastLogin) : "Never"}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {!m.isBlocked && (
                              <button disabled={rowBusy} onClick={() => manufacturerAction(m, "resend_invite")} className={`${btnSmall} border border-[#E8DDD0] bg-white hover:bg-[#FAF7F2]`}>
                                <Send size={13} /> {m.accountState === "active" ? "Reset password" : "Resend invite"}
                              </button>
                            )}
                            {m.isBlocked ? (
                              <button disabled={rowBusy} onClick={() => manufacturerAction(m, "unblock")} className={`${btnSmall} border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>
                                <Unlock size={13} /> Unblock
                              </button>
                            ) : (
                              <button disabled={rowBusy} onClick={() => manufacturerAction(m, "block")} className={`${btnSmall} border border-rose-200 bg-white text-rose-600 hover:bg-rose-50`}>
                                <Ban size={13} /> Block
                              </button>
                            )}
                            <button disabled={rowBusy} onClick={() => deleteManufacturer(m)} aria-label={`Delete ${vendorName(m)}`} title="Delete" className={`${btnSmall} border border-rose-200 bg-white text-rose-600 hover:bg-rose-50`}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={wsPage} totalPages={wsTotalPages} total={manufacturers.length} limit={WS_PER_PAGE} onPage={setWorkshopPage} />
        </div>
      )}

      </>
      )}

      {drawerOrder && (
        <OrderPage
          key={drawerOrder._id}
          order={drawerOrder}
          manufacturers={manufacturers}
          busy={busy === drawerOrder._id}
          onClose={closeDrawer}
          carriers={carriers}
          onChanged={() => loadData(false)}
          onPatch={patchOrder}
          onDelivered={markDelivered}
          onDispatch={openDispatch}
          onDelete={deleteOrder}
        />
      )}

      {deliverFor && <DeliveredModal order={deliverFor} busy={busy === deliverFor._id} onClose={() => setDeliverFor(null)} onPatch={patchOrder} />}

      {dispatchOrder && (
        <DispatchModal
          key={`d-${dispatchOrder._id}`}
          order={dispatchOrder}
          busy={busy === dispatchOrder._id}
          onClose={closeDispatch}
          onPatch={patchOrder}
        />
      )}

      {showAdd && (
        <Modal title="Add manufacturer manufacturer" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleCreateManufacturer} className="p-6 space-y-4">
            <p className="text-xs text-[#6B6560] bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg p-3">
              We&apos;ll email the supervisor a secure link to set their own password. You&apos;ll also get the link to share on WhatsApp.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs text-[#6B6560] space-y-1">
                <span>First name *</span>
                <input required value={newMfr.firstName} onChange={(e) => setNewMfr({ ...newMfr, firstName: e.target.value })} className={input} />
              </label>
              <label className="text-xs text-[#6B6560] space-y-1">
                <span>Last name *</span>
                <input required value={newMfr.lastName} onChange={(e) => setNewMfr({ ...newMfr, lastName: e.target.value })} className={input} />
              </label>
            </div>
            <label className="block text-xs text-[#6B6560] space-y-1">
              <span>Login email *</span>
              <input type="email" required value={newMfr.email} onChange={(e) => setNewMfr({ ...newMfr, email: e.target.value })} className={input} />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs text-[#6B6560] space-y-1">
                <span>Mobile (for WhatsApp)</span>
                <input value={newMfr.mobile} onChange={(e) => setNewMfr({ ...newMfr, mobile: e.target.value })} className={input} placeholder="9876543210" />
              </label>
              <label className="text-xs text-[#6B6560] space-y-1">
                <span>Manufacturer name</span>
                <input value={newMfr.workshopName} onChange={(e) => setNewMfr({ ...newMfr, workshopName: e.target.value })} className={input} />
              </label>
              <label className="text-xs text-[#6B6560] space-y-1">
                <span>Cluster / location</span>
                <input value={newMfr.artisanCluster} onChange={(e) => setNewMfr({ ...newMfr, artisanCluster: e.target.value })} className={input} />
              </label>
              <label className="text-xs text-[#6B6560] space-y-1">
                <span>Specialization</span>
                <input value={newMfr.specialization} onChange={(e) => setNewMfr({ ...newMfr, specialization: e.target.value })} className={input} />
              </label>
            </div>
            {formError && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className={btnGhost}>Cancel</button>
              <button type="submit" disabled={submitting} className={btnPrimary}>
                {submitting && <Loader2 size={15} className="animate-spin" />} Create &amp; send invite
              </button>
            </div>
          </form>
        </Modal>
      )}

      {inviteResult && (
        <Modal title={inviteResult.isResend ? "New link generated" : "Manufacturer created"} onClose={() => setInviteResult(null)}>
          <div className="p-6 space-y-4">
            <p className="text-sm text-[#6B6560]">{inviteResult.name} · {inviteResult.email}</p>
            <div
              className={`flex items-center gap-2 text-sm p-3 rounded-lg border ${
                inviteResult.emailSent ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              {inviteResult.emailSent ? <Mail size={16} /> : <AlertTriangle size={16} />}
              {inviteResult.emailSent
                ? "Invite email sent. The link works once and is valid for 48 hours."
                : "Email could not be sent — share the link below. Valid for 48 hours."}
            </div>
            <div>
              <span className="text-xs text-[#6B6560] mb-1 block">Set-password link</span>
              <div className="flex gap-2">
                <input readOnly value={inviteResult.inviteUrl} onFocus={(e) => e.target.select()} className={`${input} font-mono text-xs`} />
                <button onClick={() => copy(inviteResult.inviteUrl, "invite")} className={btnGhost} aria-label="Copy link">
                  {copied === "invite" ? <Check size={15} className="text-[#4A6741]" /> : <Copy size={15} />}
                </button>
              </div>
              <p className="text-[11px] text-[#9E9088] mt-1.5">Treat this like a password — send it only to the supervisor.</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <a href={whatsappHref(inviteResult)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#1fb757] text-white px-4 py-2 rounded-lg text-sm font-semibold">
                <MessageCircle size={16} /> Share on WhatsApp
              </a>
              <button onClick={() => setInviteResult(null)} className={btnGhost}>Done</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------------------------- Dispatch popup ---------------------------- */

function DispatchModal({ order, busy, onClose, onPatch }) {
  const dispatched = stageIndex(order.currentStage || "order_received") >= stageIndex("dispatched");
  const initialName = order.carrierDetails?.carrierName || "";
  const known = findCourier(initialName);
  const [courierKey, setCourierKey] = useState(known ? known.key : initialName ? "other" : "delhivery");
  const [otherName, setOtherName] = useState(known ? "" : initialName);
  const [awb, setAwb] = useState(order.carrierDetails?.trackingNumber || "");
  const [eta, setEta] = useState(order.carrierDetails?.estimatedDelivery || "");
  const [note, setNote] = useState("");
  const [customUrl, setCustomUrl] = useState(order.carrierDetails?.trackingUrl || "");
  const [editUrl, setEditUrl] = useState(false);

  const courier = COURIERS.find((c) => c.key === courierKey);
  const courierName = courierKey === "other" ? otherName.trim() : courier?.name || "";
  const isOwn = courierKey === "own";
  const autoUrl = buildTrackingUrl(courierKey === "other" ? "" : courierName, awb);
  const trackingUrl = editUrl ? customUrl.trim() : autoUrl;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e) => {
    e.preventDefault();
    const ok = await onPatch(
      order._id,
      {
        carrierDetails: {
          carrierName: courierName,
          trackingNumber: isOwn ? awb.trim() || "Hand delivery" : awb.trim(),
          trackingUrl: isOwn ? "" : trackingUrl,
          estimatedDelivery: eta,
        },
        ...(dispatched ? {} : { currentStage: "dispatched", note }),
      },
      dispatched ? "Courier details updated" : "Marked as dispatched"
    );
    if (ok) onClose();
  };

  return (
    <Modal title={`${dispatched ? "Courier details" : "Dispatch order"} · ${order.trackingCode}`} onClose={onClose}>
      <form onSubmit={submit} className={`p-6 space-y-4 ${busy ? "opacity-60 pointer-events-none" : ""}`}>
        {!dispatched && stageIndex(order.currentStage) < stageIndex("packed") && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" /> The manufacturer has not marked this order as packed yet.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-[#6B6560] space-y-1">
            <span>Courier *</span>
            <select value={courierKey} onChange={(e) => setCourierKey(e.target.value)} className={input}>
              {COURIERS.map((c) => (
                <option key={c.key} value={c.key}>{c.name}</option>
              ))}
              <option value="other">Other…</option>
            </select>
          </label>
          {courierKey === "other" ? (
            <label className="text-xs text-[#6B6560] space-y-1">
              <span>Courier name *</span>
              <input required value={otherName} onChange={(e) => setOtherName(e.target.value)} className={input} placeholder="e.g. Gati" />
            </label>
          ) : (
            <label className="text-xs text-[#6B6560] space-y-1">
              <span>{isOwn ? "Vehicle / driver ref (optional)" : "AWB / tracking number *"}</span>
              <input
                required={!isOwn}
                value={awb}
                onChange={(e) => setAwb(e.target.value)}
                className={`${input} font-mono`}
                placeholder={isOwn ? "BR-09-1234" : "Printed on the courier receipt"}
              />
            </label>
          )}
          {courierKey === "other" && (
            <label className="text-xs text-[#6B6560] space-y-1 sm:col-span-2">
              <span>AWB / tracking number *</span>
              <input required value={awb} onChange={(e) => setAwb(e.target.value)} className={`${input} font-mono`} />
            </label>
          )}
        </div>

        {!isOwn && (
          <div className="rounded-lg border border-[#E8DDD0] bg-[#FAF7F2] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#6B6560]">Customer tracking link</span>
              <button
                type="button"
                onClick={() => {
                  setCustomUrl(trackingUrl);
                  setEditUrl((v) => !v);
                }}
                className="text-xs text-[#4A6741] font-medium hover:underline"
              >
                {editUrl ? "Use automatic link" : "Edit manually"}
              </button>
            </div>
            {editUrl ? (
              <input type="url" value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} className={`${input} text-xs`} placeholder="https://…" />
            ) : trackingUrl ? (
              <p className="text-xs font-mono text-[#1C1C1A] break-all">{trackingUrl}</p>
            ) : (
              <p className="text-xs text-[#9E9088]">Enter the AWB number — the link is created automatically.</p>
            )}
            {trackingUrl && (
              <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6741] hover:underline">
                Test link <ExternalLink size={12} />
              </a>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-[#6B6560] space-y-1">
            <span>Estimated delivery</span>
            <input type="date" value={eta} onChange={(e) => setEta(e.target.value)} className={input} />
          </label>
          {!dispatched && (
            <label className="text-xs text-[#6B6560] space-y-1">
              <span>Note for customer</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} className={input} placeholder="Optional" />
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-[#F0E9DF]">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="submit" className={btnPrimary}>
            <Truck size={15} /> {dispatched ? "Save courier details" : "Dispatch & notify customer"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------ Proof of delivery popup ----------------------- */

function DeliveredModal({ order, busy, onClose, onPatch }) {
  const [v, setV] = useState({ method: "", receivedBy: "", note: "" });
  const delivered = order.currentStage === "delivered";
  const c = order.customerDetails || {};
  const hint = { tracking: "Tracking number or date shown (optional)", customer: "What they said, and when (optional)", receipt: "Slip number (optional)" }[v.method] || "Note (optional)";
  const submit = async (e) => {
    e.preventDefault();
    const ok = await onPatch(order._id, { ...(delivered ? {} : { currentStage: "delivered" }), deliveryProof: v }, delivered ? "Proof of delivery saved" : "Marked as delivered");
    if (ok) onClose();
  };
  return (
    <Modal title={`${delivered ? "Proof of delivery" : "Mark as delivered"} · ${order.trackingCode}`} onClose={onClose}>
      <form onSubmit={submit} className={`p-5 space-y-4 text-sm ${busy ? "opacity-60 pointer-events-none" : ""}`}>
        <fieldset className="space-y-2">
          <legend className="font-medium mb-2">How do you know the customer received it?</legend>
          {ADMIN_PROOFS.map((k) => (
            <label key={k} className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer ${v.method === k ? "border-[#4A6741] bg-[#4A6741]/5" : "border-[#E8DDD0]"}`}>
              <input required type="radio" name="proof" checked={v.method === k} onChange={() => setV({ ...v, method: k })} className="accent-[#4A6741]" /> {DELIVERY_PROOF[k]}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {order.carrierDetails?.trackingUrl && <a href={order.carrierDetails.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#4A6741] hover:underline">Open courier tracking <ExternalLink size={13} /></a>}
          {c.phone && <a href={whatsappUrl(c.phone, `Hello ${c.contactPerson || ""}, has your KrisluxECO order ${order.trackingCode} reached you? Please reply with the name of the person who received it.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#4A6741] hover:underline"><MessageCircle size={13} /> Ask the customer</a>}
        </div>
        <label className="block space-y-1 font-medium"><span>Who received it?</span><input required minLength={2} maxLength={80} value={v.receivedBy} onChange={(e) => setV({ ...v, receivedBy: e.target.value })} className={`${input} font-normal`} /></label>
        <label className="block space-y-1 font-medium"><span>{hint}</span><input maxLength={300} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} className={`${input} font-normal`} /></label>
        {!delivered && <p className="text-[#6B6560]">The customer gets an email. The final payment to the manufacturer still waits for the buyer&apos;s seal check.</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btnGhost}>Cancel</button><button className={btnPrimary}>{delivered ? "Save proof" : "Mark as delivered"}</button></div>
      </form>
    </Modal>
  );
}

/* ------------------------- One order, full page ------------------------ */

function OrderPage({ order, manufacturers, carriers, onChanged, busy, onClose, onPatch, onDelivered, onDispatch, onDelete }) {
  const stage = order.currentStage || "order_received";
  const sIdx = stageIndex(stage);
  const dispatched = sIdx >= stageIndex("dispatched");
  const [stageSel, setStageSel] = useState(stage);
  const [stageNote, setStageNote] = useState("");
  const history = [...(order.stageHistory || [])].reverse();
  const c = order.carrierDetails || {};

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const saveStage = async () => {
    if (stageSel === stage) return;
    if (stageSel === "dispatched") return onDispatch(order);
    if (stageSel === "delivered") return onDelivered(order);
    if (stageIndex(stageSel) < sIdx && !window.confirm(`Move back to “${STAGE_INFO[stageSel].label}”? The customer will see this.`)) return;
    if (await onPatch(order._id, { currentStage: stageSel, note: stageNote }, `Stage set to ${STAGE_INFO[stageSel].label}`)) setStageNote("");
  };

  return (
    <div className="space-y-2">
      <button onClick={onClose} className="inline-flex items-center gap-2 text-sm font-semibold text-[#4A6741] hover:underline">
        <ArrowLeft size={16} /> Back to all orders
      </button>
      <section className="bg-white rounded-2xl border border-[#E8DDD0]" aria-label={`Order ${order.trackingCode}`}>
        <header className="px-4 py-3 border-b border-[#F0E9DF] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-mono font-semibold text-lg">{order.trackingCode}</p>
              {!dispatched && <SlaCountdown deadline={order.slaDispatchDeadline} />}
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STAGE_TONE[stage]}`}>{STAGE_INFO[stage]?.label}</span>
              {isOverdue(order) && <span className="text-[11px] font-semibold text-rose-600">Overdue</span>}
            </div>
            <p className="text-xs text-[#6B6560]">Buyer sees {order.buyerOrderCode || "-"} · Manufacturer sees {order.manufacturerPoCode || "-"} · Created {fmtDate(order.createdAt)}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href={`/track?code=${encodeURIComponent(order.trackingCode)}`} target="_blank" className={`${btnSmall} border border-[#E8DDD0] bg-white hover:bg-[#FAF7F2]`}>
              <Eye size={14} /> <span className="hidden sm:inline">Customer view</span>
            </Link>
            {stage === "order_received" && !order.poAcceptedAt && !order.invoiceNumber && (
              <button disabled={busy} onClick={() => onDelete(order)} className={`${btnSmall} border border-rose-200 bg-white text-rose-700 hover:bg-rose-50`}>
                <Trash2 size={14} /> Delete
              </button>
            )}
          </div>
        </header>

        <div className={`p-4 ${busy ? "opacity-60 pointer-events-none" : ""}`}>
          <StageSteps order={order} />
          <div className="mt-4"><NextStepBanner order={order} /></div>

          <OrderControls
            order={order}
            carriers={carriers}
            onPatch={onPatch}
            onChanged={onChanged}
            onDelivered={onDelivered}
            overview={
              <>
              <div className="grid sm:grid-cols-2 gap-5">
              <Section title="Customer">
                <div className="text-sm space-y-0.5">
                  <p className="font-medium">
                    {order.customerDetails?.contactPerson}
                    {order.customerDetails?.companyName ? ` · ${order.customerDetails.companyName}` : ""}
                  </p>
                  <p className="text-[#6B6560] break-words">{order.customerDetails?.email}</p>
                  <p className="text-[#6B6560]">{order.customerDetails?.phone}</p>
                  {order.customerDetails?.address && <p className="text-[#6B6560]">{order.customerDetails.address}</p>}
                </div>
              </Section>

              <Section title="Items">
                <ul className="divide-y divide-[#F0E9DF] border border-[#F0E9DF] rounded-lg">
                  {order.items?.map((i, idx) => (
                    <li key={idx} className="px-3 py-2 text-sm space-y-1">
                      <div className="flex justify-between gap-3">
                        <span className="font-medium">{i.productName}</span>
                        <span className="font-semibold shrink-0">{i.quantity} pcs</span>
                      </div>
                      {(i.category || i.material || i.dimensions || i.prepDayRange) && (
                        <div className="flex flex-wrap gap-1.5 text-[11px] text-[#6B6560]">
                          {i.category && <span className="bg-[#FAF7F2] px-2 py-0.5 rounded border border-[#E8DDD0]">{i.category}</span>}
                          {i.material && <span className="bg-[#FAF7F2] px-2 py-0.5 rounded border border-[#E8DDD0]">{i.material}</span>}
                          {i.dimensions && <span className="bg-[#FAF7F2] px-2 py-0.5 rounded border border-[#E8DDD0]">Size: {i.dimensions}</span>}
                          {i.prepDayRange && <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200 font-medium">{i.prepDayRange}</span>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {order.additionalInfo && <p className="text-sm text-[#6B6560] whitespace-pre-line break-words">{order.additionalInfo}</p>}
                {order.customizationFileUrl && (
                  <a href={order.customizationFileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-[#4A6741] font-medium hover:underline">
                    <FileText size={14} /> Design file
                  </a>
                )}
              </Section>

              </div>

              <Section title="Manufacturer & deadline">
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block text-xs text-[#6B6560] space-y-1">
                    <span>Assigned manufacturer</span>
                    <select
                      value={order.assignedManufacturer?._id || ""}
                      disabled={sIdx >= stageIndex("packed")}
                      onChange={(e) => (!order.poAcceptedAt || window.confirm("This manufacturer already accepted the order. Changing it restarts the work from the beginning. Continue?")) && onPatch(order._id, { assignedManufacturer: e.target.value || null }, e.target.value ? "Manufacturer assigned" : "Manufacturer removed")}
                      className={input}
                    >
                      <option value="">— Not assigned —</option>
                      {manufacturers.map((m) => (
                        <option key={m._id} value={m._id} disabled={m.isBlocked || m.kyc !== "approved"}>{workshopLabel(m)}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs text-[#6B6560] space-y-1">
                    <span>Target completion</span>
                    <input
                      type="date"
                      value={toDateInput(order.targetCompletionDate)}
                      onChange={(e) => onPatch(order._id, { targetCompletionDate: e.target.value || null }, "Target date updated")}
                      className={input}
                    />
                  </label>
                </div>
              </Section>
              </>
            }
            route={<RegionalTrackingMap geoEvents={order.geoEvents} />}
            shipping={
              (c.trackingNumber || stage !== "delivered") && (
              <section className="p-4 rounded-xl border border-[#E8DDD0] space-y-3 text-sm">
                <div><h4 className="font-semibold">Courier company</h4><p className="text-[#6B6560]">DTDC, Blue Dart, Delhivery and others. They deliver, and the customer follows the tracking number.</p></div>
                {c.trackingNumber && (
                  <div className="space-y-1">
                    <p className="font-medium flex items-center gap-1.5"><Truck size={15} className="text-[#4A6741]" /> {c.carrierName} <span className="font-mono font-normal text-[#6B6560] break-all">{c.trackingNumber}</span></p>
                    {c.estimatedDelivery && <p className="text-[#6B6560]">Expected {fmtDate(c.estimatedDelivery)}</p>}
                    {c.trackingUrl && <a href={c.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#4A6741] hover:underline">Open courier tracking <ExternalLink size={13} /></a>}
                  </div>
                )}
                {stage !== "delivered" && (dispatched || canDispatch(order) ? (
                  <button onClick={() => onDispatch(order)} className={c.trackingNumber ? btnGhost : btnPrimary}><Truck size={15} /> {c.trackingNumber ? "Edit courier" : dispatched ? "Add courier details" : "Send by courier"}</button>
                ) : (
                  <p className="text-[#6B6560]">Opens when the order is packed and its quality is approved.</p>
                ))}
              </section>
              )
            }
            history={
              <>
              <details open className="rounded-lg border border-[#F0E9DF] px-3 py-2">
                <summary className="text-sm font-semibold cursor-pointer select-none">History ({history.length})</summary>
                <ol className="mt-3 relative border-l border-[#E8DDD0] ml-1.5 space-y-3">
                  {history.map((h, i) => (
                    <li key={i} className="ml-4">
                      <span className={`absolute -left-[5px] w-2.5 h-2.5 rounded-full mt-1.5 ${i === 0 ? "bg-[#4A6741]" : "bg-[#C8A97A]"}`} />
                      <p className="text-sm font-medium">{historyTitle(h.title)}</p>
                      <p className="text-[11px] text-[#9E9088]">
                        {fmtDateTime(h.updatedAt)}
                        {h.actor && h.actor !== "system" ? ` · by ${h.actor === "manufacturer" ? "manufacturer" : "admin"}` : ""}
                      </p>
                      {h.note && <p className="text-sm text-[#6B6560] mt-0.5">{h.note}</p>}
                      <ProgressPhotos entry={h} />
                      {h.removedPhotos?.length > 0 && (
                        <details className="mt-1.5 text-xs text-[#6B6560]">
                          <summary className="cursor-pointer">Replaced by the manufacturer ({h.removedPhotos.length}). Only you can see these.</summary>
                          <ProgressPhotos entry={{ photos: h.removedPhotos }} />
                        </details>
                      )}
                    </li>
                  ))}
                </ol>
              </details>

              <details className="rounded-lg border border-[#F0E9DF] px-3 py-2">
                <summary className="text-xs font-semibold text-[#9E9088] cursor-pointer select-none">Correct stage manually</summary>
                <div className="pt-3 space-y-2">
                  <p className="text-xs text-[#9E9088]">Manufacturers update their own stages. Use this only to fix a mistake.</p>
                  <div className="flex gap-2">
                    <select value={stageSel} onChange={(e) => setStageSel(e.target.value)} className={input}>
                      {STAGE_ORDER.map((s) => (
                        <option key={s} value={s}>{STAGE_INFO[s].label}</option>
                      ))}
                    </select>
                    <button onClick={saveStage} disabled={stageSel === stage} className={`${btnGhost} shrink-0`}>Update</button>
                  </div>
                  {stageSel !== stage && stageSel !== "dispatched" && (
                    <input value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder="Note for the customer (optional)" className={input} />
                  )}
                </div>
              </details>
              </>
            }
          />
        </div>
      </section>
    </div>
  );
}

export default function AdminProductionPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#9E9088]">Loading orders…</div>}>
      <ProductionBoard />
    </Suspense>
  );
}

"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { AlertTriangle, ArrowRight, ChevronDown, Clock, Download, FileText, Heart, Package, PackageCheck, Palette, Printer, ShoppingBag, Truck } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import ApprovedWelcome from "@/components/ApprovedWelcome";
import OrderTrackingStrip from "@/components/OrderTrackingStrip";
import AccountForm from "@/components/account/AccountForm";
import VerificationCard from "@/components/account/VerificationCard";
import { Card, day, inr, primary, secondary } from "@/components/account/ui";
import { printSummary } from "@/lib/printSummary";
import { ROLE_LABELS, BUYER_ROLES, homeForRole } from "@/lib/roles";
import { STAGE_INFO, STAGE_ORDER, stageIndex } from "@/lib/trackingStages";
import ProfileLoading from "./loading";

const TABS = [["home", "Home"], ["orders", "My orders"], ["designs", "Custom designs"], ["account", "My account"]];

const stageOf = (o) => o.currentStage || "order_received";
const inWork = (o) => ["Approved", "In Production", "Shipped", "Delivered"].includes(o.status) || stageIndex(stageOf(o)) > 0;
const isDone = (o) => o.status === "Rejected" || stageOf(o) === "delivered";
const canCheck = (o) => ["dispatched", "delivered"].includes(stageOf(o)) && !o.buyerVerifiedAt && !o.disputeFrozen && o.status !== "Rejected";
const itemsText = (o) => o.items.map((i) => `${i.quantity} × ${i.productName}`).join(", ");

/** Buyers can check a delivery online only after their business is verified. */
const checkStep = (kyc, o) => {
  if (kyc.state === "approved") return { href: `/user/orders/${o._id}/verify`, label: "Check delivery", text: "Do not open the carton yet. First record the seal and weight." };
  if (kyc.state === "review") return { href: "/onboarding/kyc", label: "View status", text: "We are checking your business details. You can record the seal and weight after that, so please keep the carton closed." };
  return { href: "/onboarding/kyc", label: "Verify my business", text: "Verify your business first, then you can record the seal and weight online. Please keep the carton closed." };
};

/** Where an order stands, in the buyer's words. */
const standing = (o) => {
  if (o.status === "Rejected") return ["Cancelled", "bg-rose-50 text-rose-800 border-rose-200"];
  if (o.disputeFrozen) return ["Under review", "bg-rose-50 text-rose-800 border-rose-200"];
  if (inWork(o)) return [STAGE_INFO[stageOf(o)].label, "bg-emerald-50 text-emerald-800 border-emerald-200"];
  if (o.status === "Quoted") return ["Price sent", "bg-sky-50 text-sky-800 border-sky-200"];
  if (o.status === "Sample Sent") return ["Sample sent", "bg-sky-50 text-sky-800 border-sky-200"];
  return ["Waiting for our reply", "bg-amber-50 text-amber-800 border-amber-200"];
};

const Badge = ({ value: [label, tone] }) => <span className={`inline-block px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${tone}`}>{label}</span>;

const read = async (url) => {
  const res = await fetch(url, { cache: "no-store" });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.message || d.error || "Could not load your account. Please refresh.");
  return d;
};

function BuyerAccount() {
  const { status } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get("tab")) ? params.get("tab") : "home";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [profile, kyc, orders, designs] = await Promise.all([
        read("/api/user/profile"),
        read("/api/user/kyc"),
        read("/api/user/my-quotes"),
        read("/api/user/custom-design").catch(() => null),
      ]);
      setData({ user: profile.user, kyc: kyc.user, orders: orders.quotes || [], designs: designs?.requests || null });
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login?callbackUrl=/user/profile");
    if (status === "authenticated") Promise.resolve().then(load);
  }, [status, router, load]);

  if (!data && !error) return <ProfileLoading />;

  const go = (key) => {
    router.replace(key === "home" ? "/user/profile" : `/user/profile?tab=${key}`, { scroll: false });
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const { user, kyc, orders, designs } = data || {};
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title="KrisluxECO" name={user && `${user.firstName} ${user.lastName}`} code={kyc?.maskedCode} home="/" nav={[["/", "Store"]]} />
      <nav aria-label="My account" className="bg-white border-b border-[#E8DDD0]">
        <div className="max-w-5xl mx-auto px-2 sm:px-4 flex overflow-x-auto">
          {TABS.map(([key, label]) => (
            <button key={key} onClick={() => go(key)} aria-current={tab === key ? "page" : undefined} className={`px-3 sm:px-4 py-3 text-sm font-semibold whitespace-nowrap border-b-2 ${tab === key ? "border-[#4A6741] text-[#4A6741]" : "border-transparent text-[#6B6560] hover:text-[#1C1C1A]"}`}>
              {label}
            </button>
          ))}
        </div>
      </nav>
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error} <button onClick={load} className="font-semibold underline">Try again</button></p>}
        {data && (
          <>
            {!BUYER_ROLES.includes(user.role) && (
              <p className="text-sm p-3 rounded-lg bg-white border border-[#E8DDD0]">
                You are signed in as {ROLE_LABELS[user.role]}. <Link href={homeForRole(user.role)} className="font-semibold text-[#4A6741] hover:underline">Open my work area</Link>
              </p>
            )}
            {tab === "home" && <Overview user={user} kyc={kyc} orders={orders} go={go} />}
            {tab === "orders" && <Orders orders={orders} kyc={kyc} user={user} />}
            {tab === "designs" && <Designs designs={designs} />}
            {tab === "account" && (
              <div className="grid lg:grid-cols-2 gap-4 items-start">
                <AccountForm user={user} onSaved={(u) => setData((d) => ({ ...d, user: u }))} />
                <VerificationCard kyc={kyc} />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

/* ------------------------------ Home ------------------------------ */

function Overview({ user, kyc, orders, go }) {
  const todo = [];
  for (const o of orders) {
    if (o.disputeFrozen) todo.push({ key: `d${o._id}`, icon: AlertTriangle, bad: true, title: "We are checking a problem with your order", text: `${itemsText(o)}. Please keep the cartons and packaging as they are.`, href: `/user/orders/${o._id}/verify`, label: "Open order" });
    else if (canCheck(o)) {
      const here = stageOf(o) === "delivered";
      const step = checkStep(kyc, o);
      todo.push({
        key: `v${o._id}`, icon: here ? PackageCheck : Truck,
        title: here ? "Check your delivery" : "Your order is on the way",
        text: `${itemsText(o)}. ${step.text}`,
        href: step.href, label: step.label,
      });
    } else if (["Quoted", "Sample Sent"].includes(o.status) && !inWork(o)) {
      todo.push({ key: `q${o._id}`, icon: FileText, title: o.status === "Quoted" ? "Your price is ready" : "Your sample is sent", text: `${itemsText(o)}. ${o.status === "Quoted" && o.totalOrderValue > 0 ? `Total ${inr(o.totalOrderValue)} including GST. ` : ""}Reply to us to confirm the order.`, href: o.formalQuoteUrl || "", external: true, label: "Open quote" });
    }
  }
  if (kyc.accountType === "buyer" && kyc.state === "not_submitted" && orders.some((o) => o.status !== "Rejected")) {
    todo.push({ key: "kyc", icon: FileText, title: "Verify your business", text: "Add your business and GST details now, so you can check your delivery online when it arrives.", href: "/onboarding/kyc", label: "Verify my business" });
  }
  if (kyc.state === "rejected") todo.unshift({ key: "kyc", icon: AlertTriangle, bad: true, title: "Your business details need changes", text: kyc.kycDocs.rejectionReason || "Please check and send them again.", href: "/onboarding/kyc", label: "Fix details" });

  const running = orders.filter((o) => !isDone(o));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-serif font-bold">Hello, {user.firstName}</h1>
        <Link href="/user/bulk-order" className={primary}><ShoppingBag size={16} /> New bulk order</Link>
      </div>

      {kyc.state === "approved" && <ApprovedWelcome code={kyc.maskedCode}>Your business is verified. You can now check your deliveries online and download your invoices here.</ApprovedWelcome>}
      {kyc.state === "review" && (
        <div role="status" className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
          <Clock size={22} className="shrink-0" aria-hidden="true" />
          <p className="flex-1 text-sm"><strong className="block text-base">We are checking your business details</strong>We will email you when it is done. You can keep ordering.</p>
          <Link href="/onboarding/kyc" className={`${secondary} shrink-0`}>View status</Link>
        </div>
      )}

      {todo.length > 0 && (
        <Card title="Needs your attention">
          <ul className="divide-y divide-[#F0E9DF]">
            {todo.map(({ key, icon: Icon, bad, title, text, href, external, label }) => (
              <li key={key} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-3">
                <Icon size={20} className={`shrink-0 hidden sm:block ${bad ? "text-rose-700" : "text-[#4A6741]"}`} />
                <div className="flex-1 min-w-0"><p className="font-semibold">{title}</p><p className="text-sm text-[#6B6560] break-words">{text}</p></div>
                {href && (external
                  ? <a href={href} target="_blank" rel="noopener noreferrer" className={`${secondary} shrink-0`}>{label}</a>
                  : <Link href={href} className={`${primary} shrink-0`}>{label}</Link>)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Orders in progress" action={orders.length > 0 && <button onClick={() => go("orders")} className="text-sm font-semibold text-[#4A6741] hover:underline">All orders ({orders.length})</button>}>
        {running.length === 0 ? (
          <p className="text-sm text-[#6B6560]">{orders.length ? "No orders in progress right now." : "You have no orders yet. Start with a bulk order or browse our products."}</p>
        ) : (
          <ul className="divide-y divide-[#F0E9DF]">
            {running.slice(0, 5).map((o) => (
              <li key={o._id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="font-semibold break-words">{itemsText(o)}</p><p className="text-sm text-[#6B6560]">Ordered {day(o.createdAt)}{o.trackingCode && <> · <Link href={`/track?code=${encodeURIComponent(o.trackingCode)}`} className="font-mono text-[#4A6741] hover:underline">{o.trackingCode}</Link></>}</p></div>
                  <Badge value={standing(o)} />
                </div>
                {inWork(o) && <Steps stage={stageOf(o)} />}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid sm:grid-cols-3 gap-3">
        {[["/user/products", Package, "Browse products"], ["/user/custom-design", Palette, "Ask for a custom design"], ["/user/saved", Heart, "Saved products"]].map(([href, Icon, label]) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3 bg-white border border-[#E8DDD0] rounded-xl text-sm font-semibold hover:border-[#4A6741]"><Icon size={18} className="text-[#4A6741]" /> {label} <ArrowRight size={15} className="ml-auto text-[#6B6560]" /></Link>
        ))}
      </div>
    </>
  );
}

const Steps = ({ stage }) => (
  <div className="flex gap-1" role="img" aria-label={`Step ${stageIndex(stage) + 1} of ${STAGE_ORDER.length}: ${STAGE_INFO[stage].label}`}>
    {STAGE_ORDER.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= stageIndex(stage) ? "bg-[#4A6741]" : "bg-[#E8DDD0]"}`} />)}
  </div>
);

/* ----------------------------- Orders ----------------------------- */

const FILTERS = [["all", "All", () => true], ["running", "In progress", (o) => !isDone(o)], ["delivered", "Delivered", (o) => stageOf(o) === "delivered" && o.status !== "Rejected"], ["cancelled", "Cancelled", (o) => o.status === "Rejected"]];

function Orders({ orders, kyc, user }) {
  const [filter, setFilter] = useState("all");
  const list = orders.filter(FILTERS.find(([k]) => k === filter)[2]);
  return (
    <>
      <h1 className="text-2xl font-serif font-bold">My orders</h1>
      <div className="flex gap-2 overflow-x-auto">
        {FILTERS.map(([key, label, f]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)} className={`px-4 py-2 rounded-full text-sm font-medium border whitespace-nowrap ${filter === key ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white border-[#E8DDD0]"}`}>{label} {orders.filter(f).length}</button>
        ))}
      </div>
      {list.length === 0 && (
        <Card className="text-center">
          <p className="text-sm text-[#6B6560]">{orders.length ? "No orders here." : "You have not ordered anything yet."}</p>
          {!orders.length && <Link href="/user/bulk-order" className={primary}>Start a bulk order</Link>}
        </Card>
      )}
      {list.map((o, i) => <OrderCard key={o._id} order={o} open={i === 0} kyc={kyc} user={user} />)}
    </>
  );
}

const unitPrice = (i) => i.targetBudget || i.productId?.discountPrice || i.productId?.price || 0;

function OrderCard({ order: o, open, kyc, user }) {
  const verified = kyc.state === "approved";
  const step = checkStep(kyc, o);
  const doc = (type) => `/api/orders/${o._id}/documents?type=${type}`;
  const estimate = o.items.reduce((n, i) => n + unitPrice(i) * i.quantity, 0);
  const sent = ["dispatched", "delivered"].includes(stageOf(o));
  return (
    <details open={open} className="group bg-white border border-[#E8DDD0] rounded-xl">
      <summary className="p-4 sm:px-5 cursor-pointer flex items-start justify-between gap-3 list-none">
        <span className="min-w-0">
          <span className="block font-semibold break-words">{itemsText(o)}</span>
          <span className="block text-sm text-[#6B6560]">Ordered {day(o.createdAt)}{o.buyerOrderCode && ` · ${o.buyerOrderCode}`}</span>
        </span>
        <span className="flex items-center gap-2 shrink-0"><Badge value={standing(o)} /><ChevronDown size={18} className="text-[#6B6560] transition-transform group-open:rotate-180" /></span>
      </summary>
      <div className="px-4 sm:px-5 pb-5 space-y-4 border-t border-[#F0E9DF] pt-4">
        {canCheck(o) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-[#4A6741]/5 border border-[#4A6741]/30">
            <p className="text-sm"><strong className="block">Check the delivery before you open the carton</strong>{step.text}</p>
            <Link href={step.href} className={`${primary} shrink-0`}>{step.label}</Link>
          </div>
        )}
        {o.buyerVerifiedAt && <p className="text-sm font-semibold text-emerald-800 flex items-center gap-2"><PackageCheck size={17} /> Delivery checked on {day(o.buyerVerifiedAt)}</p>}

        {inWork(o) || o.status === "Rejected" ? <OrderTrackingStrip quote={o} /> : <p className="text-sm text-[#6B6560]">{o.status === "Quoted" ? "We sent you a price. Reply to us to confirm the order." : o.status === "Sample Sent" ? "We sent you a sample. Reply to us once you have checked it." : "We are preparing your price and will contact you."}</p>}

        <ul className="divide-y divide-[#F0E9DF] border-y border-[#F0E9DF]">
          {o.items.map((i, n) => (
            <li key={n} className="py-3 flex items-center gap-3 text-sm">
              {i.productId?.images?.[0]?.url
                ? <Image src={i.productId.images[0].url} alt="" width={96} height={96} className="w-12 h-12 rounded-md object-cover shrink-0" />
                : <span className="w-12 h-12 rounded-md bg-[#FAF7F2] flex items-center justify-center shrink-0"><Package size={18} className="text-[#6B6560]" /></span>}
              <span className="flex-1 min-w-0 font-medium break-words">{i.productName}</span>
              <span className="shrink-0 font-semibold">{i.quantity} pcs</span>
            </li>
          ))}
        </ul>
        {o.additionalInfo && <p className="text-sm whitespace-pre-line break-words"><span className="text-[#6B6560]">Your note: </span>{o.additionalInfo}</p>}
        {(o.totalOrderValue > 0 || estimate > 0) && (
          <p className="text-sm">{o.totalOrderValue > 0 ? "Order value" : "Estimated value, before shipping and tax"}: <strong>{inr(o.totalOrderValue > 0 ? o.totalOrderValue : estimate)}</strong></p>
        )}
        <div className="flex flex-wrap gap-2">
          {o.formalQuoteUrl && <a href={o.formalQuoteUrl} target="_blank" rel="noopener noreferrer" className={secondary}><Download size={15} /> Quote</a>}
          {verified && o.totalOrderValue > 0 && <a href={doc("buyer_invoice")} className={secondary}><FileText size={15} /> {o.invoiceNumber ? "Tax invoice" : "Proforma invoice"}</a>}
          {verified && sent && <a href={doc("packing_list")} className={secondary}><FileText size={15} /> Packing list</a>}
          {o.dppActivated && <Link href={`/dpp/${o.trackingCode}`} className={secondary}>Product passport</Link>}
          <button onClick={() => printSummary(o, { name: `${user.firstName} ${user.lastName}`, email: user.email, phone: user.mobile }, estimate, standing(o)[0])} className={secondary}><Printer size={15} /> Print summary</button>
        </div>
      </div>
    </details>
  );
}

/* ------------------------- Custom designs ------------------------- */

const DESIGN = {
  Pending: ["Waiting for our reply", "bg-amber-50 text-amber-800 border-amber-200"],
  Reviewed: ["Checked by our team", "bg-sky-50 text-sky-800 border-sky-200"],
  Completed: ["Completed", "bg-emerald-50 text-emerald-800 border-emerald-200"],
};

function Designs({ designs }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-serif font-bold">Custom designs</h1>
        <Link href="/user/custom-design" className={primary}><Palette size={16} /> New design request</Link>
      </div>
      {!designs && <p role="alert" className="text-sm text-rose-700">Could not load your designs. Please refresh.</p>}
      {designs?.length === 0 && <Card><p className="text-sm text-[#6B6560]">Want something made your way? Send us a photo or idea, and we will reply with options.</p></Card>}
      {designs?.map((d) => (
        <Card key={d._id} title={d.productName || d.category || "Design request"} action={<Badge value={DESIGN[d.status] || DESIGN.Pending} />}>
          <div className="flex flex-col sm:flex-row gap-4">
            {d.imageUrl && <a href={d.imageUrl} target="_blank" rel="noopener noreferrer" className="shrink-0"><Image src={d.imageUrl} alt="Your reference" width={240} height={180} className="w-full sm:w-32 h-40 sm:h-24 object-cover rounded-lg" /></a>}
            <div className="min-w-0 text-sm space-y-2">
              <p className="whitespace-pre-line break-words">{d.description}</p>
              <p className="text-[#6B6560]">{[`Sent ${day(d.createdAt)}`, d.quantity && `Quantity ${d.quantity}`, d.dimensions && `Size ${d.dimensions}`, d.material].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
        </Card>
      ))}
    </>
  );
}

export default function UserProfilePage() {
  return (
    <Suspense fallback={<ProfileLoading />}>
      <BuyerAccount />
    </Suspense>
  );
}

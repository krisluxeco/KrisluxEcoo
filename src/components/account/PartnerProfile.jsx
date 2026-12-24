"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Loader2 } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import BottomNav, { navSpace } from "@/components/BottomNav";
import { ROLE_LABELS, portalNav } from "@/lib/roles";
import { stageIndex } from "@/lib/trackingStages";
import AccountForm from "./AccountForm";
import VerificationCard from "./VerificationCard";
import { Avatar, Card, Figures, day, inr } from "./ui";

const get = async (url) => {
  const res = await fetch(url, { cache: "no-store" });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.message || "Could not load your profile. Please refresh.");
  return d;
};

const PAY = {
  ELIGIBLE: ["Due to you", "text-amber-800"],
  FROZEN_DISPUTE: ["On hold", "text-rose-700"],
  RELEASED: ["Paid", "text-emerald-800"],
};

/** Profile for vendors (kind "vendor") and transport partners (kind "logistics"). */
export default function PartnerProfile({ kind }) {
  const vendor = kind === "vendor";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [profile, kyc, work] = await Promise.all([get("/api/user/profile"), get("/api/user/kyc"), get(vendor ? "/api/manufacturer/orders" : "/api/logistics/shipments")]);
      setData({ user: profile.user, kyc: kyc.user, work });
    } catch (err) {
      setError(err.message);
    }
  }, [vendor]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const home = vendor ? "/manufacturer" : "/logistics";
  const { user, kyc, work } = data || {};
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title={kyc?.companyName || (vendor ? "Workshop portal" : "Logistics portal")} code={kyc?.maskedCode} home={home} nav={portalNav(home)} />
      <main className={`max-w-5xl mx-auto px-3 sm:px-6 pt-5 space-y-4 ${navSpace}`}>
        {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
        {!data && !error && <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>}
        {data && user.role === "admin" && (
          <Card title="Partner profile">
            <p className="text-sm text-[#6B6560]">Each partner sees their own details here. You are signed in as admin. <Link href="/admin/profile" className="font-semibold text-[#4A6741] hover:underline">Open my admin profile</Link></p>
          </Card>
        )}
        {data && user.role !== "admin" && (
          <>
            <header className="flex items-center gap-4">
              <Avatar src={user.image} name={kyc.companyName || `${user.firstName} ${user.lastName}`} size={60} />
              <div className="min-w-0">
                <h1 className="text-2xl font-serif font-bold break-words">{kyc.companyName || `${user.firstName} ${user.lastName}`}</h1>
                <p className="text-sm text-[#6B6560] flex flex-wrap items-center gap-x-2">
                  {kyc.state === "approved" && <span className="inline-flex items-center gap-1 text-emerald-800 font-medium"><BadgeCheck size={15} /> Verified</span>}
                  <span>{ROLE_LABELS[user.role]}</span><span>Partner since {day(user.createdAt)}</span>
                </p>
              </div>
            </header>

            {vendor ? <VendorFigures work={work} /> : <TransportFigures work={work} trust={kyc.trustScore} />}

            <div className="grid lg:grid-cols-2 gap-4 items-start">
              <div className="space-y-4 min-w-0">
                {vendor && <Payments orders={work.orders} />}
                <AccountForm user={user} onSaved={(u) => setData((d) => ({ ...d, user: u }))} title={vendor ? "Contact and workshop" : "Contact details"} />
              </div>
              <div className="space-y-4 min-w-0">
                <VerificationCard kyc={kyc} />
                <Card title={`Trust score: ${kyc.trustScore ?? 100} of 100`}>
                  <div className="h-2 rounded-full bg-[#E8DDD0] overflow-hidden" aria-hidden="true"><div className="h-full bg-[#4A6741]" style={{ width: `${kyc.trustScore ?? 100}%` }} /></div>
                  <p className="text-sm text-[#6B6560]">Goes up by 1 when a buyer verifies a delivery.{vendor && " Goes down by 10 when a problem is found to be the workshop's fault."}</p>
                </Card>
              </div>
            </div>
          </>
        )}
      </main>
      <BottomNav home={home} active="profile" />
    </div>
  );
}

const sum = (orders, status) => orders.flatMap((o) => o.payouts).filter((p) => p.releaseStatus === status).reduce((n, p) => n + p.amount, 0);

function VendorFigures({ work }) {
  const sent = (o) => stageIndex(o.currentStage) >= stageIndex("dispatched");
  return (
    <Figures items={[
      ["Orders in work", work.orders.filter((o) => !sent(o)).length],
      ["Orders sent out", work.orders.filter(sent).length],
      ["Paid to you", inr(sum(work.orders, "RELEASED"))],
      ["Due to you now", inr(sum(work.orders, "ELIGIBLE"))],
    ]} />
  );
}

function TransportFigures({ work, trust }) {
  const n = (s) => work.shipments.filter((x) => x.currentStage === s).length;
  return <Figures items={[["To pick up", n("packed")], ["On the way", n("dispatched")], ["Delivered", n("delivered")], ["Trust score", `${trust ?? 100}/100`]]} />;
}

export function Payments({ orders, full }) {
  const rank = { FROZEN_DISPUTE: 0, ELIGIBLE: 1, RELEASED: 2 };
  const rows = orders
    .flatMap((o) => o.payouts.filter((p) => p.percentage > 0 && PAY[p.releaseStatus]).map((p) => ({ ...p, poCode: o.poCode })))
    .sort((a, b) => rank[a.releaseStatus] - rank[b.releaseStatus] || new Date(b.releasedAt || 0) - new Date(a.releasedAt || 0));
  return (
    <Card title="Your payments">
      {rows.length === 0 ? (
        <p className="text-sm text-[#6B6560]">No payments yet. They appear here after you accept an order.</p>
      ) : (
        <ul className={`divide-y divide-[#F0E9DF] border-y border-[#F0E9DF] ${full ? "" : "max-h-80 overflow-y-auto"}`}>
          {rows.map((p) => (
            <li key={`${p.poCode}-${p.trancheNumber}`} className="py-2.5 flex justify-between gap-4 text-sm">
              <div className="min-w-0">
                <p className="font-mono font-semibold break-all">{p.poCode}</p>
                <p className="text-[#6B6560]">{p.label}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-semibold tabular-nums">{inr(p.amount)}</p>
                <p className={PAY[p.releaseStatus][1]}>{PAY[p.releaseStatus][0]}{p.releaseStatus === "RELEASED" && p.releasedAt ? ` ${day(p.releasedAt)}` : ""}</p>
                {p.releaseStatus === "RELEASED" && p.payoutRef && <p className="text-xs text-[#6B6560]">Bank ref: {p.payoutRef}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Truck } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import BottomNav, { navSpace, useTab } from "@/components/BottomNav";
import ApprovedWelcome from "@/components/ApprovedWelcome";
import ShipmentCard from "@/components/ShipmentCard";
import DriverLinkForm from "@/components/DriverLinkForm";
import RegionalTrackingMap from "@/components/RegionalTrackingMap";
import { portalNav } from "@/lib/roles";
import { usePolling } from "@/lib/useServerClock";

const TABS = [["packed", "To pick up"], ["dispatched", "In transit"], ["delivered", "Delivered"]];

export default function LogisticsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useTab(TABS.map((t) => t[0]));

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/logistics/shipments", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setData(d);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load shipments.");
    }
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);
  usePolling(load, 60000);

  const of = (key) => (data?.shipments || []).filter((s) => s.currentStage === key);
  const list = of(tab);
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title="Logistics portal" name={data?.company} code={data?.code} home="/logistics" nav={portalNav("/logistics")} />
      <main className={`max-w-3xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-4 ${navSpace}`}>
        <h1 className="md:hidden text-2xl font-serif font-bold">{TABS.find((t) => t[0] === tab)[1]}</h1>
        {data?.isAdminPreview && <p className="text-sm p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">Admin preview of all partner shipments. Read-only.</p>}
        {data && !data.isAdminPreview && <ApprovedWelcome code={data.code}>Shipments given to you will appear on this page.</ApprovedWelcome>}
        <div className="hidden md:flex gap-2">
          {TABS.map(([key, label]) => (
            <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)} className={`px-4 py-2 rounded-full text-sm font-medium border whitespace-nowrap ${tab === key ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white border-[#E8DDD0]"}`}>
              {label} {of(key).length}
            </button>
          ))}
        </div>
        {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
        {!data && !error && <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>}
        {data && list.length === 0 && (
          <div className="bg-white border border-[#E8DDD0] rounded-2xl p-12 text-center text-sm text-[#6B6560]"><Truck size={28} className="mx-auto mb-2 opacity-50" />No shipments here.</div>
        )}
        {list.map((s) => (
          <ShipmentCard key={s._id} shipment={s} updateUrl={`/api/logistics/shipments/${s._id}`} readOnly={data.isAdminPreview} onUpdated={load}>
            {s.geoEvents.length > 0 && <RegionalTrackingMap geoEvents={s.geoEvents} />}
            {!data.isAdminPreview && s.currentStage !== "delivered" && (
              <details className="border-t border-[#F0E9DF] pt-4">
                <summary className="text-sm font-semibold cursor-pointer">Send a link to the driver</summary>
                <div className="pt-3"><DriverLinkForm orderId={s._id} /></div>
              </details>
            )}
          </ShipmentCard>
        ))}
      </main>
      <BottomNav home="/logistics" active={tab} onSelect={setTab} badges={{ packed: of("packed").length, dispatched: of("dispatched").length }} />
    </div>
  );
}

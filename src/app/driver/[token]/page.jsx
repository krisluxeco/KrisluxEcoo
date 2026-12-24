"use client";

import { use, useCallback, useEffect, useState } from "react";
import { Camera, CircleHelp, Loader2, MapPin, MessageCircle, Phone, RefreshCw, Route, Truck } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import BottomNav, { navSpace, useTab } from "@/components/BottomNav";
import ShipmentCard from "@/components/ShipmentCard";
import LiveCameraCapture from "@/components/LiveCameraCapture";
import RegionalTrackingMap from "@/components/RegionalTrackingMap";

const TABS = [["trip", "Trip", Truck], ["photo", "Photo", Camera], ["route", "Route", Route], ["help", "Help", CircleHelp]];
const TAB_KEYS = TABS.map((t) => t[0]);
const box = "bg-white border border-[#E8DDD0] rounded-2xl p-5";
const big = "w-full min-h-12 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2";

export default function DriverPage({ params }) {
  const { token } = use(params);
  const [data, setData] = useState(null);
  const [closed, setClosed] = useState("");
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useTab(TAB_KEYS);

  const load = useCallback(async () => {
    setOffline(false);
    let res;
    try {
      res = await fetch(`/api/driver/${token}`, { cache: "no-store" });
    } catch {
      return setOffline(true); // no signal on the road: the link itself is still good
    }
    const d = await res.json().catch(() => ({}));
    if (res.ok) setData(d);
    else if (res.status >= 500) setOffline(true);
    else setClosed(d.error || "This link is not valid.");
  }, [token]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const captureUrl = `/api/driver/${token}/capture`;
  const s = data?.shipment;
  const ready = s && !closed;
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title="Driver" name={data && [data.driver.name, data.driver.vehicleNumber].filter(Boolean).join(" · ")} showSignOut={false} canInstall={false} home={`/driver/${token}`} />
      <main className={`max-w-lg mx-auto px-3 pt-4 space-y-4 ${navSpace}`}>
        {closed && (
          <div role="status" className={`${box} py-10 text-center space-y-3`}>
            <Truck size={30} className="mx-auto text-[#C29B5D]" />
            <p className="font-semibold">{closed}</p>
          </div>
        )}
        {!closed && offline && (
          <div role="alert" className={`${box} text-center space-y-3 text-sm`}>
            <p>No connection. Check your internet and try again.</p>
            <button onClick={load} className={`${big} bg-[#4A6741] text-white`}><RefreshCw size={16} /> Try again</button>
          </div>
        )}
        {!closed && !offline && !data && <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>}

        {ready && (
          <>
            {/* Tabs for larger screens, where the bottom bar is hidden */}
            <div className="hidden md:flex gap-2">
              {TABS.map(([key, label]) => <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)} className={`px-4 py-2 rounded-full text-sm font-medium border ${tab === key ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white border-[#E8DDD0]"}`}>{label}</button>)}
            </div>

            {tab === "trip" && (
              <>
                <ShipmentCard
                  shipment={s}
                  updateUrl={`/api/driver/${token}`}
                  hidePhoto
                  captureProps={{ sessionUrl: captureUrl, uploadUrl: captureUrl }}
                  canDeliver={!s.destination.isHub}
                  onUpdated={(d) => (d.closed ? setClosed("Delivery recorded. Thank you! This link is now closed.") : setData((p) => ({ ...p, shipment: d.shipment })))}
                />
                <p className="text-xs text-center text-[#6B6560]">Link valid until {new Date(data.driver.expiresAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
              </>
            )}

            {tab === "photo" && (
              <section className={`${box} space-y-4`}>
                <div>
                  <h1 className="text-lg font-semibold">Handover photo</h1>
                  <p className="text-sm text-[#6B6560]">Take a clear photo of the cartons with the seal showing. Keep location on.</p>
                </div>
                {["packed", "dispatched"].includes(s.currentStage)
                  ? <LiveCameraCapture orderId={s._id} checkpointStage="3PL_HANDOVER" submitLabel="Save handover photo" sessionUrl={captureUrl} uploadUrl={captureUrl} />
                  : <p className="text-sm">No photo is needed now.</p>}
              </section>
            )}

            {tab === "route" && (s.geoEvents.length > 0
              ? <RegionalTrackingMap geoEvents={s.geoEvents} />
              : <div className={`${box} py-12 text-center text-sm text-[#6B6560]`}><MapPin size={28} className="mx-auto mb-2 opacity-50" />Your route appears here after you confirm pickup.</div>)}

            {tab === "help" && <Help phone={data.helpPhone} code={s.shipmentCode} isHub={s.destination.isHub} />}
          </>
        )}
      </main>
      {ready && <BottomNav items={TABS} active={tab} onSelect={setTab} />}
    </div>
  );
}

function Help({ phone, code, isHub }) {
  const plain = String(phone || "").replace(/\D/g, "");
  const digits = plain.length === 10 ? `91${plain}` : plain;
  return (
    <section className={`${box} space-y-4`}>
      <h1 className="text-lg font-semibold">How it works</h1>
      <ol className="list-decimal pl-5 space-y-1.5 text-sm">
        <li>Check that every seal is unbroken, then press Confirm pickup.</li>
        <li>Take a photo of the cartons in the Photo tab.</li>
        <li>Press Send my location when you stop or reach a new city.</li>
        <li>{isHub ? "Hand over the cartons at the KrisluxECO hub and press I have reached the hub." : "At the customer, press Deliver to customer, take a photo and write who received the cartons."}</li>
      </ol>
      <p className="text-sm text-[#6B6560]">Seal broken, accident or delay? Call us before you go on.</p>
      {digits && (
        <div className="space-y-2">
          <a href={`tel:+${digits}`} className={`${big} bg-[#4A6741] text-white`}><Phone size={16} /> Call KrisluxECO</a>
          <a href={`https://wa.me/${digits}?text=${encodeURIComponent(`I am the driver for shipment ${code}. I need help.`)}`} target="_blank" rel="noopener noreferrer" className={`${big} bg-white border border-[#E8DDD0]`}><MessageCircle size={16} className="text-[#1f7a43]" /> WhatsApp</a>
        </div>
      )}
    </section>
  );
}

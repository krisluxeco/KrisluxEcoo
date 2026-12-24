"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Loader2, MapPin, Navigation, Phone, Truck, Warehouse } from "lucide-react";
import LiveCameraCapture from "@/components/LiveCameraCapture";
import { STAGE_INFO } from "@/lib/trackingStages";

const locate = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }), () => resolve({}), { enableHighAccuracy: true, timeout: 12000 });
  });

const big = "w-full py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60";

/** One shipment with its next action. Used by drivers and logistics partners. */
export default function ShipmentCard({ shipment, updateUrl, captureProps, canDeliver = true, readOnly = false, hidePhoto = false, onUpdated, children }) {
  const [place, setPlace] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [photo, setPhoto] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const stage = shipment.currentStage;

  const send = async (action) => {
    if (action === "reached_hub" && !window.confirm("Have you handed all the cartons to the KrisluxECO hub?")) return;
    setBusy(action);
    setMessage(null);
    try {
      const gps = await locate();
      const res = await fetch(updateUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, hubName: place, ...gps }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Update failed. Please try again.");
      setPlace("");
      setMessage({ text: d.message });
      onUpdated(d);
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setBusy("");
    }
  };
  const icon = (action, Icon) => (busy === action ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />);
  const { destination } = shipment;
  const hasAddress = destination.address && !destination.addressMissing && !destination.address.startsWith("Ask KrisluxECO");
  const atHub = destination.isHub && shipment.geoEvents?.some((e) => e.hubName === destination.name);

  return (
    <article className="bg-white border border-[#E8DDD0] rounded-2xl p-5 space-y-4 text-[#1C1C1A]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono font-bold">{shipment.shipmentCode}</p>
          <p className="text-sm text-[#6B6560]">{shipment.packages} pcs{shipment.declaredWeightKg ? ` · ${shipment.declaredWeightKg} kg` : ""}</p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F4EFE6] text-[#4A6741]">{stage === "packed" ? "Ready for pickup" : STAGE_INFO[stage]?.label}</span>
      </div>
      <div className="text-sm bg-[#FAF7F2] rounded-xl p-3.5 space-y-1">
        <p className="text-[#6B6560]">Deliver to</p>
        {destination.name && <p className="font-semibold">{destination.name}</p>}
        <p className="whitespace-pre-line">{destination.address}</p>
        {(destination.phone || hasAddress) && (
          <div className="flex gap-2 pt-2">
            {destination.phone && <a href={`tel:${destination.phone}`} className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#E8DDD0] font-semibold text-[#4A6741]"><Phone size={15} /> Call</a>}
            {hasAddress && <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination.address)}`} target="_blank" rel="noopener noreferrer" className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#E8DDD0] font-semibold text-[#4A6741]"><Navigation size={15} /> Directions</a>}
          </div>
        )}
      </div>

      {!readOnly && stage === "packed" && (
        <>
          <p className="text-sm">Check that the seal on every carton is unbroken, then confirm.</p>
          <button disabled={!!busy} onClick={() => send("pickup")} className={`${big} bg-[#4A6741] text-white`}>{icon("pickup", Truck)} Confirm pickup</button>
        </>
      )}
      {atHub && <p className="text-sm p-3 rounded-lg border bg-emerald-50 border-emerald-200 text-emerald-800">Your trip is complete. The cartons are at the hub.</p>}
      {!readOnly && !atHub && stage === "dispatched" && (
        <div className="space-y-3">
          <label className="block text-sm font-medium space-y-1.5">
            <span>Where are you now?</span>
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="City or hub name" className="w-full text-base sm:text-sm px-3 py-3 bg-white border border-[#E8DDD0] rounded-lg font-normal" />
          </label>
          <button disabled={!!busy} onClick={() => send("transit")} className={`${big} bg-[#4A6741] text-white`}>{icon("transit", MapPin)} Send my location</button>
          {destination.isHub && !atHub && <button disabled={!!busy} onClick={() => send("reached_hub")} className={`${big} bg-[#1C1C1A] text-white`}>{icon("reached_hub", Warehouse)} I have reached the hub</button>}
          {canDeliver && !delivering && <button disabled={!!busy} onClick={() => setDelivering(true)} className={`${big} bg-[#1C1C1A] text-white`}><CheckCircle2 size={16} /> Deliver to customer</button>}
          {canDeliver && delivering && (
            <div className="space-y-3 border-t border-[#F0E9DF] pt-4">
              <p className="text-sm"><strong className="block">Finish the delivery</strong>Take a photo of the cartons at the customer&apos;s door with the seal showing, and write who received them.</p>
              <LiveCameraCapture orderId={shipment._id} checkpointStage="DELIVERY_PROOF" requireReceiver submitLabel="Save and finish delivery" {...captureProps} onSuccess={(d) => onUpdated(d)} />
              <button type="button" onClick={() => setDelivering(false)} className={`${big} bg-white border border-[#E8DDD0]`}>Not yet</button>
            </div>
          )}
        </div>
      )}
      {message && <p role="status" className={`text-sm p-3 rounded-lg border ${message.bad ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>{message.text}</p>}

      {!readOnly && !hidePhoto && ["packed", "dispatched"].includes(stage) && (
        photo ? (
          <LiveCameraCapture orderId={shipment._id} checkpointStage="3PL_HANDOVER" submitLabel="Save handover photo" {...captureProps} />
        ) : (
          <button onClick={() => setPhoto(true)} className={`${big} bg-white border border-[#E8DDD0]`}><Camera size={16} /> Take handover photo</button>
        )
      )}
      {children}
    </article>
  );
}

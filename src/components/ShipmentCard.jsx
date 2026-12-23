"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Loader2, MapPin, Phone, Truck } from "lucide-react";
import LiveCameraCapture from "@/components/LiveCameraCapture";
import { STAGE_INFO } from "@/lib/trackingStages";

const locate = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }), () => resolve({}), { enableHighAccuracy: true, timeout: 12000 });
  });

const big = "w-full py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60";

/** One shipment with its next action. Used by drivers and logistics partners. */
export default function ShipmentCard({ shipment, updateUrl, captureProps, canDeliver = true, readOnly = false, onUpdated, children }) {
  const [place, setPlace] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [photo, setPhoto] = useState(false);
  const stage = shipment.currentStage;

  const send = async (action) => {
    if (action === "mark_delivered" && !window.confirm("Confirm that the customer has received the cartons with the seal unbroken?")) return;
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
        {destination.phone && <a href={`tel:${destination.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-[#4A6741]"><Phone size={14} /> {destination.phone}</a>}
      </div>

      {!readOnly && stage === "packed" && (
        <>
          <p className="text-sm">Check that the seal on every carton is unbroken, then confirm.</p>
          <button disabled={!!busy} onClick={() => send("pickup")} className={`${big} bg-[#4A6741] text-white`}>{icon("pickup", Truck)} Confirm pickup</button>
        </>
      )}
      {!readOnly && stage === "dispatched" && (
        <div className="space-y-3">
          <label className="block text-sm font-medium space-y-1.5">
            <span>Where are you now?</span>
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="City or hub name" className="w-full text-base sm:text-sm px-3 py-3 bg-white border border-[#E8DDD0] rounded-lg font-normal" />
          </label>
          <button disabled={!!busy} onClick={() => send("transit")} className={`${big} bg-[#4A6741] text-white`}>{icon("transit", MapPin)} Send my location</button>
          {canDeliver && <button disabled={!!busy} onClick={() => send("mark_delivered")} className={`${big} bg-[#1C1C1A] text-white`}>{icon("mark_delivered", CheckCircle2)} Mark as delivered</button>}
        </div>
      )}
      {message && <p role="status" className={`text-sm p-3 rounded-lg border ${message.bad ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>{message.text}</p>}

      {!readOnly && ["packed", "dispatched"].includes(stage) && (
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

"use client";

import { useEffect, useState, use } from "react";
import { Truck, MapPin, CheckCircle2, ShieldAlert, Loader2 } from "lucide-react";
import MasterClockBadge from "@/components/MasterClockBadge";

export default function DriverPwaPage({ params }) {
  const { token } = use(params);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [hubName, setHubName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    fetch(`/api/driver/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Link invalid or expired");
        setData(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  const sendUpdate = async (action) => {
    setBusy(true);
    setStatusMsg("");
    let lat = 0;
    let lng = 0;

    if (navigator.geolocation) {
      await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
            resolve();
          },
          () => resolve(),
          { enableHighAccuracy: true, timeout: 6000 }
        );
      });
    }

    try {
      const res = await fetch(`/api/driver/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, lat, lng, hubName, note }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Update failed");
      setStatusMsg(d.message);
      setData((prev) =>
        prev
          ? {
              ...prev,
              shipment: { ...prev.shipment, geoEvents: d.geoEvents || prev.shipment.geoEvents },
            }
          : prev
      );
      if (d.revoked) {
        setError("Handover complete. This single-shipment OTP link has been auto-revoked.");
      }
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D140F] text-[#FAF8F5]">
        <Loader2 className="w-7 h-7 animate-spin text-[#C29B5D]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D140F] text-[#FAF8F5] p-6">
        <div className="max-w-md w-full bg-[#141E17] border border-[#C29B5D]/30 rounded-2xl p-6 text-center space-y-3">
          <ShieldAlert className="mx-auto text-[#C29B5D]" size={32} />
          <h1 className="text-lg font-bold">Driver Access Closed</h1>
          <p className="text-xs text-[#FAF8F5]/70">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="text-[#4A6741]" size={20} />
            <h1 className="text-lg font-bold text-[#1C1C1A]">KrisluxECO 3PL / Driver PWA</h1>
          </div>
          <MasterClockBadge />
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-5 space-y-3 shadow-sm">
          <div className="flex justify-between text-xs">
            <span className="text-[#9E9088] uppercase font-bold">Shipment Hub Code</span>
            <span className="font-mono font-bold text-[#4A6741]">{data.shipment.hubCode}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-[#9E9088] uppercase font-bold">Tamper Seal Code</span>
            <span className="font-mono font-bold text-[#1C1C1A]">{data.shipment.sealCode}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-[#9E9088] uppercase font-bold">Driver</span>
            <span>{data.driver.name} ({data.driver.vehicleNumber || data.driver.phone})</span>
          </div>
          <div className="pt-2 border-t border-[#F0E9DF] text-xs">
            <span className="text-[#9E9088] uppercase font-bold block mb-1">Destination Hub</span>
            <span className="text-[#1C1C1A]">{data.shipment.destinationHub}</span>
          </div>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-5 space-y-3 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
            Push Regional Transit / GPS Scan
          </h2>
          <input
            type="text"
            value={hubName}
            onChange={(e) => setHubName(e.target.value)}
            placeholder="Current Hub / City (e.g. Patna Logistics Hub)"
            className="w-full text-xs px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Transit note (optional)"
            className="w-full text-xs px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
            <button
              onClick={() => sendUpdate("pickup")}
              disabled={busy}
              className="py-2.5 px-3 bg-[#C29B5D] text-[#0D140F] text-xs font-bold uppercase rounded-lg disabled:opacity-50"
            >
              Confirm Pickup
            </button>
            <button
              onClick={() => sendUpdate("transit")}
              disabled={busy}
              className="py-2.5 px-3 bg-[#4A6741] text-white text-xs font-bold uppercase rounded-lg inline-flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <MapPin size={13} /> GPS Scan
            </button>
            <button
              onClick={() => sendUpdate("mark_delivered")}
              disabled={busy}
              className="py-2.5 px-3 bg-[#1C1C1A] text-white text-xs font-bold uppercase rounded-lg inline-flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <CheckCircle2 size={13} /> Handover Done
            </button>
          </div>
          {statusMsg && <p className="text-xs font-semibold text-[#4A6741]">{statusMsg}</p>}
        </div>
      </div>
    </div>
  );
}

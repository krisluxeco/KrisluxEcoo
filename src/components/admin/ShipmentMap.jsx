"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { IndiaOutline, onMap, placeName, project } from "@/components/RegionalTrackingMap";
import { usePolling } from "@/lib/useServerClock";

const fmt = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** All shipments on the road, on one map. */
export default function ShipmentMap({ onOpen }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/production/map", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      setList(d.shipments);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the map.");
    }
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);
  usePolling(load, 45000);

  if (error) return <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>;
  if (!list) return <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>;
  const pins = list.filter((s) => s.position && onMap(s.position)).map((s) => ({ ...s, ...project(s.position.lat, s.position.lng) }));
  // The chosen pin is drawn last so it stays on top.
  pins.sort((a, b) => (a._id === active) - (b._id === active));

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4 items-start">
      <div className="bg-white border border-[#E8DDD0] rounded-xl p-3">
        <svg viewBox="0 0 320 350" className="w-full max-h-[560px]" role="img" aria-label={`${pins.length} shipments on the map`}>
          <IndiaOutline />
          {pins.map((s) => (
            <g key={s._id} onClick={() => onOpen(s._id)} onMouseEnter={() => setActive(s._id)} className="cursor-pointer">
              <title>{`${s.trackingCode}: ${placeName(s.position)}`}</title>
              {active === s._id && <circle cx={s.x} cy={s.y} r="11" fill="#C29B5D" opacity="0.35" />}
              <circle cx={s.x} cy={s.y} r="5.5" fill={s.problem ? "#be123c" : "#4A6741"} stroke="#fff" strokeWidth="1.5" />
            </g>
          ))}
        </svg>
      </div>
      <div className="bg-white border border-[#E8DDD0] rounded-xl">
        <h2 className="px-4 py-3 font-semibold border-b border-[#F0E9DF]">{list.length} on the way</h2>
        {list.length === 0 && <p className="p-4 text-sm text-[#6B6560]">Nothing is on the way right now. Shipments appear here after they are sent.</p>}
        <ul className="divide-y divide-[#F0E9DF] max-h-[510px] overflow-y-auto">
          {list.map((s) => (
            <li key={s._id}>
              <button onClick={() => onOpen(s._id)} onMouseEnter={() => setActive(s._id)} onFocus={() => setActive(s._id)} className={`w-full text-left px-4 py-3 flex justify-between gap-4 text-sm hover:bg-[#FAF7F2] ${active === s._id ? "bg-[#FAF7F2]" : ""}`}>
                <span className="min-w-0"><span className="block font-mono font-semibold text-[#4A6741]">{s.trackingCode}</span><span className="block truncate">{s.buyer}</span><span className="block text-[#6B6560] truncate">{[s.product, s.courier].filter(Boolean).join(" · ")}</span></span>
                <span className="text-right shrink-0">
                  {s.problem && <span className="flex items-center justify-end gap-1 font-semibold text-rose-700"><AlertTriangle size={14} /> Problem</span>}
                  <span className="block font-medium">{s.last ? placeName(s.last) : "No location yet"}</span>
                  <span className="block text-[#6B6560]">{s.last ? fmt(s.last.timestamp) : s.sentAt ? `Sent ${fmt(s.sentAt)}` : ""}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

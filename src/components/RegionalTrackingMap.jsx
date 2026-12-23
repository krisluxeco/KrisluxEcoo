"use client";

import { MapPin, Navigation } from "lucide-react";
import { nearPlace, parseCoords } from "@/lib/hubs";

const STATUS = { PICKED_UP: "Picked up", IN_TRANSIT: "In transit", DELIVERED: "Delivered", DELIVERED_TO_HUB: "Delivered" };

// Approximate outline of mainland India as [lng, lat], for orientation only.
const INDIA = [
  [74.2, 37], [77.8, 35.5], [79, 32.5], [81, 30.2], [80.1, 28.8], [84, 27.4], [88.1, 26.4], [88.8, 28.1], [92, 26.9], [95.5, 29.3], [97.3, 28.2],
  [95.2, 26.7], [93.3, 24], [92.6, 22], [91.4, 23.7], [92.4, 25], [89.8, 25.3], [88.2, 24.4], [89, 21.7], [87, 21.4], [85.1, 19.5], [82.3, 16.7],
  [80.2, 15.5], [80.3, 13.2], [79.8, 10.3], [77.5, 8.1], [76.3, 10], [74.8, 12.9], [73.5, 16], [72.8, 19.2], [72.6, 21.3], [70.3, 20.9], [69, 22.3],
  [68.2, 23.7], [71, 24.6], [69.6, 27], [72.9, 29], [74.6, 31.1], [75.3, 32.3], [73.8, 34.3],
];
export const project = (lat, lng) => ({ x: ((lng - 67) / 31.5) * 300 + 10, y: ((38 - lat) / 31.5) * 330 + 10 });
export const onMap = (e) => Number.isFinite(e.lat) && Number.isFinite(e.lng) && e.lat > 6 && e.lat < 38 && e.lng > 67 && e.lng < 98.5;

const fmt = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

// Older scans were saved as "En route" even when their position was known.
export const placeName = (e) => (e.hubName && e.hubName !== "En route" ? e.hubName : nearPlace(parseCoords(e.lat, e.lng)) || "Location not shared");

export const IndiaOutline = () => (
  <polygon
    points={INDIA.map(([lng, lat]) => { const p = project(lat, lng); return `${p.x},${p.y}`; }).join(" ")}
    fill="#EDE5D8" stroke="#D9CDBB" strokeLinejoin="round"
  />
);

/** Shows only scans with a real position. Others appear in the list below the map. */
export default function RegionalTrackingMap({ geoEvents = [] }) {
  const events = Array.isArray(geoEvents) ? geoEvents : [];
  const points = events.filter(onMap).map((e) => ({ ...e, ...project(e.lat, e.lng) }));

  return (
    <div className="bg-white border border-[#E8DDD0] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between text-sm">
        <h3 className="inline-flex items-center gap-2 font-semibold text-[#1C1C1A]">
          <Navigation size={15} className="text-[#4A6741]" /> Shipment route
        </h3>
        <span className="text-xs text-[#6B6560]">{events.length} {events.length === 1 ? "scan" : "scans"}</span>
      </div>

      {events.length === 0 ? (
        <p className="text-sm text-[#6B6560]">Location updates appear here once the shipment is moving.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <svg viewBox="0 0 320 350" className="w-full max-h-60 bg-[#FAF7F2] rounded-xl" role="img" aria-label={`Route: ${events.map(placeName).join(", ")}`}>
            <IndiaOutline />
            <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#4A6741" strokeWidth="2" strokeDasharray="5 4" />
            {points.map((p, i) => {
              const last = i === points.length - 1;
              return (
                <g key={i}>
                  {last && <circle cx={p.x} cy={p.y} r="11" fill="#C29B5D" opacity="0.3" />}
                  <circle cx={p.x} cy={p.y} r={last ? 6 : 4} fill={last ? "#C29B5D" : "#4A6741"} stroke="#fff" strokeWidth="1.5" />
                  {last && (
                    <text x={p.x} y={p.y - 15} textAnchor={p.x > 240 ? "end" : p.x < 80 ? "start" : "middle"} fontSize="12" fontWeight="600" fill="#1C1C1A">
                      {placeName(p).slice(0, 24)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <ol className="space-y-3 max-h-60 overflow-y-auto text-sm">
            {[...events].reverse().map((e, i) => (
              <li key={i} className="flex gap-2">
                <MapPin size={15} className={`shrink-0 mt-0.5 ${i === 0 ? "text-[#C29B5D]" : "text-[#4A6741]"}`} />
                <div>
                  <p className="font-medium text-[#1C1C1A]">{placeName(e)}</p>
                  <p className="text-xs text-[#6B6560]">{STATUS[e.status] || e.status} · {fmt(e.timestamp)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

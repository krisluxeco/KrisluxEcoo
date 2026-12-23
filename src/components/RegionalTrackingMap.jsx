"use client";

import { MapPin, Navigation } from "lucide-react";

/**
 * Projects India lat/lng coordinates (approx lat 6..37, lng 68..97) onto a 320x220 SVG viewport.
 */
function projectCoords(lat, lng, fallbackIdx = 0) {
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  if (!valid) {
    // Fallback corridor progression across hubs if GPS wasn't attached
    const x = 60 + Math.min(fallbackIdx * 55, 200);
    const y = 110 + (fallbackIdx % 2 === 0 ? -18 : 18);
    return { x, y };
  }
  const x = Math.max(24, Math.min(296, ((lng - 68) / (97 - 68)) * 272 + 24));
  const y = Math.max(24, Math.min(196, (1 - (lat - 6) / (37 - 6)) * 172 + 24));
  return { x, y };
}

export default function RegionalTrackingMap({ geoEvents = [], originLabel = "KrisluxECO Bihar Hub" }) {
  const events = Array.isArray(geoEvents) ? geoEvents : [];
  const points = [
    { hubName: originLabel, status: "ORIGIN_HUB", lat: 25.4182, lng: 86.1272, timestamp: null },
    ...events,
  ].map((ev, idx) => ({
    ...ev,
    ...projectCoords(Number(ev.lat), Number(ev.lng), idx),
  }));

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  return (
    <div className="bg-[#0D140F] text-[#FAF8F5] border border-[#C29B5D]/30 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider text-[#C29B5D] font-bold text-[10px]">
          <Navigation size={12} /> Regional Hub Route Map
        </span>
        <span className="text-[10px] font-mono text-[#FAF8F5]/60">
          {events.length} Transit Scan{events.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="relative bg-[#141E17] border border-white/10 rounded-lg overflow-hidden">
        <svg viewBox="0 0 320 220" className="w-full h-44">
          {/* Subtle coordinate grid */}
          <defs>
            <pattern id="klxGrid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(194,155,93,0.08)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="320" height="220" fill="url(#klxGrid)" />

          {/* Route line */}
          {points.length > 1 && (
            <path d={pathD} fill="none" stroke="#C29B5D" strokeWidth="2" strokeDasharray="4 4" />
          )}

          {/* Hub pins */}
          {points.map((pt, i) => {
            const isLast = i === points.length - 1;
            return (
              <g key={i}>
                {isLast && (
                  <circle cx={pt.x} cy={pt.y} r="10" fill="rgba(194,155,93,0.22)" />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isLast ? 5 : 4}
                  fill={i === 0 ? "#4A6741" : isLast ? "#C29B5D" : "#FAF8F5"}
                  stroke="#0D140F"
                  strokeWidth="1.5"
                />
                <text
                  x={pt.x}
                  y={pt.y - 9}
                  textAnchor="middle"
                  fill="#FAF8F5"
                  fontSize="8"
                  fontFamily="monospace"
                >
                  {(pt.hubName || "Hub").slice(0, 16)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {events.length > 0 ? (
        <ul className="space-y-1.5 max-h-36 overflow-y-auto text-[11px]">
          {events.map((ev, idx) => (
            <li key={idx} className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
              <span className="inline-flex items-center gap-1.5 truncate">
                <MapPin size={11} className="text-[#C29B5D] shrink-0" />
                <strong className="text-white">{ev.hubName || "Transit Hub"}</strong>
                <span className="text-white/60">({ev.status})</span>
              </span>
              <span className="font-mono text-[10px] text-white/50 shrink-0">
                {ev.timestamp ? new Date(ev.timestamp).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-white/50">
          Origin hub locked. Live transit pins will appear as 3PL / Driver OTP scans arrive.
        </p>
      )}
    </div>
  );
}

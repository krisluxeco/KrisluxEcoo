"use client";

import { Clock } from "lucide-react";
import { useServerClock } from "@/lib/useServerClock";

const fmt = (ms, timeZone, withDate) =>
  new Date(ms).toLocaleString("en-IN", {
    timeZone,
    ...(withDate ? { day: "2-digit", month: "short" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    ...(withDate ? { second: "2-digit" } : {}),
    hour12: false,
  });

export default function MasterClockBadge({ dark = false }) {
  const clock = useServerClock();
  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-mono whitespace-nowrap ${
        dark ? "bg-[#141E17] border-[#C29B5D]/35 text-[#FAF8F5]" : "bg-white border-[#E8DDD0] text-[#1C1C1A]"
      }`}
      title={clock?.connected ? "Time from the KrisluxECO server" : "Reconnecting to the KrisluxECO server"}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${clock?.connected ? "bg-emerald-500" : "bg-amber-500"}`} />
      <Clock size={12} className="text-[#C29B5D]" />
      <span>{clock ? `${fmt(clock.now, "Asia/Kolkata", true)} IST · ${fmt(clock.now, "UTC", false)} UTC` : "Syncing…"}</span>
    </div>
  );
}

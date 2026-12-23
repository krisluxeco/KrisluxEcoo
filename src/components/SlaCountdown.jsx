"use client";

import { Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useServerClock } from "@/lib/useServerClock";

const box = "inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-md border whitespace-nowrap";

/** Counts down to the dispatch deadline using server time. */
export default function SlaCountdown({ deadline, completed = false }) {
  const clock = useServerClock();
  if (!deadline) return null;
  if (completed) {
    return (
      <span className={`${box} bg-emerald-50 text-emerald-700 border-emerald-200`}>
        <CheckCircle2 size={12} /> Dispatched
      </span>
    );
  }
  if (!clock) return null;

  const diff = new Date(deadline).getTime() - clock.now;
  const mins = Math.floor(Math.abs(diff) / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const left = d ? `${d}d ${h}h` : `${h}h ${mins % 60}m`;
  const late = diff < 0;
  const tone = late
    ? "bg-rose-50 text-rose-700 border-rose-200"
    : d < 2
    ? "bg-amber-50 text-amber-800 border-amber-200"
    : "bg-[#F4EFE6] text-[#4A6741] border-[#E8DDD0]";
  return (
    <span className={`${box} ${tone}`}>
      {late ? <AlertTriangle size={12} /> : <Clock size={12} />}
      {late ? `Dispatch late by ${left}` : `Dispatch in ${left}`}
    </span>
  );
}

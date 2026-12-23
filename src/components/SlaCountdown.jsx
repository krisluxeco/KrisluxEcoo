"use client";

import { useEffect, useState } from "react";
import { Clock, AlertTriangle } from "lucide-react";

export default function SlaCountdown({ deadline, completed = false }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline || completed) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline, completed]);

  if (!deadline) return null;

  if (completed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
        <Clock size={12} /> SLA Completed
      </span>
    );
  }

  const targetMs = new Date(deadline).getTime();
  const diff = targetMs - now;
  const abs = Math.abs(diff);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const mins = Math.floor((abs % 3600000) / 60000);
  const secs = Math.floor((abs % 60000) / 1000);
  const text = `${days}d ${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;

  const overdue = diff < 0;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-md border ${
        overdue
          ? "bg-rose-50 text-rose-700 border-rose-200"
          : days < 2
          ? "bg-amber-50 text-amber-800 border-amber-200"
          : "bg-[#F4EFE6] text-[#4A6741] border-[#E8DDD0]"
      }`}
    >
      {overdue ? <AlertTriangle size={12} /> : <Clock size={12} />}
      <span>{overdue ? `SLA Overdue: ${text}` : `SLA: ${text}`}</span>
    </span>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export default function MasterClockBadge({ dark = false }) {
  const [tick, setTick] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const es = new EventSource("/api/time/stream");
    es.onopen = () => setConnected(true);
    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setTick(data);
        setConnected(true);
      } catch {
        // ignore malformed tick
      }
    };
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-mono ${
        dark
          ? "bg-[#141E17] border-[#C29B5D]/35 text-[#FAF8F5]"
          : "bg-white border-[#E8DDD0] text-[#1C1C1A]"
      }`}
      title="Server-Synced Master Real-Time Clock (IST)"
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
        }`}
      />
      <Clock size={12} className="text-[#C29B5D]" />
      <span>{tick ? `${tick.ist} IST` : "Syncing Master Clock…"}</span>
    </div>
  );
}

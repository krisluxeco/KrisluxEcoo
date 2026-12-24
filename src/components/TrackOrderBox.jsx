"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PackageSearch } from "lucide-react";

const field = "w-full h-12 px-3 text-base sm:text-sm bg-white border border-[#D8CFBF] rounded-lg text-[#1C1C1A] placeholder:text-[#7A7369]";

/** Order ID + phone number, then on to the tracking page. */
export default function TrackOrderBox({ variant = "default" }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/tracking/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, phone }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      router.push(`/track?code=${encodeURIComponent(d.trackingCode)}`);
    } catch (err) {
      setError(err instanceof TypeError ? "No internet connection. Please try again." : err.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  if (variant === "navbar") {
    return (
      <div className="relative">
        <form
          onSubmit={submit}
          aria-label="Track your order"
          className="flex items-center gap-2 bg-[#141E17]/90 border border-[#C29B5D]/25 rounded-[3px] px-2.5 py-1.5 shadow-sm"
        >
          <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#C29B5D] whitespace-nowrap pr-1">
            <PackageSearch size={14} className="text-[#C29B5D]" />
            Track Order
          </span>
          <input
            required
            aria-label="Order ID"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Order ID (KLX-...)"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="w-32 xl:w-36 h-8 px-2.5 text-xs bg-[#0D140F]/85 border border-[#C29B5D]/25 focus:border-[#C29B5D] outline-none rounded-[2px] text-[#FAF8F5] placeholder:text-[#FAF8F5]/45 transition-colors"
          />
          <input
            required
            type="tel"
            aria-label="Phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            autoComplete="tel"
            className="w-32 xl:w-40 h-8 px-2.5 text-xs bg-[#0D140F]/85 border border-[#C29B5D]/25 focus:border-[#C29B5D] outline-none rounded-[2px] text-[#FAF8F5] placeholder:text-[#FAF8F5]/45 transition-colors"
          />
          <button
            disabled={busy}
            className="h-8 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[2px] bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-semibold tracking-wide transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {busy && <Loader2 size={13} className="animate-spin" />}
            Track
          </button>
        </form>
        {error && (
          <p role="alert" className="absolute left-0 top-full mt-1.5 z-50 bg-[#141E17] border border-rose-500/40 text-rose-300 text-[11px] px-3 py-1.5 rounded shadow-lg whitespace-nowrap">
            {error}
          </p>
        )}
      </div>
    );
  }

  if (variant === "footer") {
    return (
      <form
        onSubmit={submit}
        aria-label="Track your order"
        className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-3.5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#C8A97A] whitespace-nowrap lg:pr-2">
            <PackageSearch size={16} className="text-[#C8A97A] shrink-0" aria-hidden="true" />
            <span>Track your order</span>
          </div>
          <div className="flex-1 flex flex-col sm:flex-row gap-2.5">
            <input
              required
              aria-label="Order ID"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Order ID (KLX-...)"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="flex-1 min-w-0 h-10 px-3.5 text-xs bg-[#141E17] border border-white/15 focus:border-[#C8A97A] outline-none rounded text-white placeholder:text-white/40 transition-colors"
            />
            <input
              required
              type="tel"
              aria-label="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number used for the order"
              autoComplete="tel"
              className="flex-1 min-w-0 h-10 px-3.5 text-xs bg-[#141E17] border border-white/15 focus:border-[#C8A97A] outline-none rounded text-white placeholder:text-white/40 transition-colors"
            />
            <button
              disabled={busy}
              className="h-10 px-6 inline-flex items-center justify-center gap-1.5 rounded bg-[#4A6741] hover:bg-[#58784e] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {busy && <Loader2 size={13} className="animate-spin" />}
              Track Order
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
      </form>
    );
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Track your order"
      className="@container w-full h-full bg-[#141E17] text-[#FAF8F5] border border-[#C29B5D]/30 border-t-2 border-t-[#C29B5D] rounded-xl shadow-[0_12px_32px_rgba(13,20,15,0.12)] p-5 sm:p-6 flex flex-col justify-between text-left"
    >
      <div>
        <div className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C29B5D] font-semibold mb-1.5">
          <PackageSearch size={14} className="text-[#C29B5D] shrink-0" aria-hidden="true" />
          Live Tracking
        </div>
        <h2 className="text-xl sm:text-2xl text-white leading-tight" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
          Track your <span className="italic text-[#C29B5D]">order</span>
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-[#FAF8F5]/65">
          Enter your order ID and phone number to view live status.
        </p>
      </div>

      <div className="mt-4 grid @md:grid-cols-2 gap-3">
        <label className="text-[11px] font-medium text-[#E9D9B8] space-y-1">
          <span className="block uppercase tracking-wider">Order ID</span>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="KLX-7QH4M2XA"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="w-full h-10 px-3 text-sm bg-[#0D140F] border border-[#C29B5D]/25 focus:border-[#C29B5D] outline-none rounded-lg text-white placeholder:text-white/35 transition-colors"
          />
        </label>
        <label className="text-[11px] font-medium text-[#E9D9B8] space-y-1">
          <span className="block uppercase tracking-wider">Phone number</span>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Number used for order"
            autoComplete="tel"
            className="w-full h-10 px-3 text-sm bg-[#0D140F] border border-[#C29B5D]/25 focus:border-[#C29B5D] outline-none rounded-lg text-white placeholder:text-white/35 transition-colors"
          />
        </label>
        <button
          disabled={busy}
          className="h-10 px-6 @md:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#C29B5D] hover:bg-[#d4ad6f] text-[#0D140F] text-xs uppercase tracking-[0.16em] font-bold transition-colors disabled:opacity-60 cursor-pointer"
        >
          {busy && <Loader2 size={15} className="animate-spin" />} Track Order
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
    </form>
  );
}

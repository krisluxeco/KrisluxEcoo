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
    <form onSubmit={submit} aria-label="Track your order" className="@container w-full h-full bg-white border border-[#E8DDD0] border-t-4 border-t-[#4A6741] rounded-2xl shadow-[0_12px_32px_rgba(20,30,23,0.08)] p-5 sm:p-8 text-left">
      <h2 className="flex items-center gap-3 text-2xl sm:text-3xl text-[#141E17]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
        <PackageSearch size={30} className="shrink-0 text-[#4A6741]" aria-hidden="true" /> Track your order
      </h2>
      <p className="mt-2 text-sm sm:text-base text-[#5C665F]">See where your order is right now. Use the order ID you got when you ordered.</p>
      <div className="mt-6 grid @md:grid-cols-2 gap-4">
        <label className="text-sm font-medium text-[#141E17] space-y-1.5"><span className="block">Order ID</span>
          <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="KLX-7QH4M2XA" autoCapitalize="characters" autoComplete="off" spellCheck={false} className={field} />
        </label>
        <label className="text-sm font-medium text-[#141E17] space-y-1.5"><span className="block">Phone number</span>
          <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Number used for the order" autoComplete="tel" className={field} />
        </label>
        <button disabled={busy} className="h-12 px-8 @md:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#4A6741] hover:bg-[#3d5636] text-white font-semibold disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />} Track</button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
    </form>
  );
}

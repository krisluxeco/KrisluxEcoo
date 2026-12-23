"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PackageSearch } from "lucide-react";

const field = "w-full h-11 px-3 text-base sm:text-sm bg-white border border-[#D8CFBF] rounded-lg text-[#1C1C1A] placeholder:text-[#7A7369]";

/** Order ID + phone number, then on to the tracking page. */
export default function TrackOrderBox() {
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

  return (
    <form onSubmit={submit} aria-label="Track your order" className="max-w-4xl mx-auto bg-[#FAF8F5] border border-[#EAE3D6] rounded-xl p-4">
      <div className="grid sm:grid-cols-[auto_1fr_1fr_auto] gap-3 sm:items-end">
        <h2 className="flex items-center gap-2 sm:h-11 font-semibold text-[#141E17] sm:pr-2"><PackageSearch size={20} className="text-[#4A6741]" /> Track your order</h2>
        <label className="text-xs font-medium text-[#5C665F] space-y-1"><span className="block">Order ID</span>
          <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="KLX-7QH4M2XA" autoCapitalize="characters" autoComplete="off" spellCheck={false} className={field} />
        </label>
        <label className="text-xs font-medium text-[#5C665F] space-y-1"><span className="block">Phone number</span>
          <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Number used for the order" autoComplete="tel" className={field} />
        </label>
        <button disabled={busy} className="h-11 px-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-semibold disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />} Track</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    </form>
  );
}

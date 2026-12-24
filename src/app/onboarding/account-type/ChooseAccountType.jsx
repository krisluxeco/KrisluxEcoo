"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import AccountTypePicker, { SupplierNote } from "@/components/AccountTypePicker";

export default function ChooseAccountType({ email }) {
  const router = useRouter();
  const [type, setType] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!type) return setError("Choose what describes you.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/user/account-type", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not save. Please try again.");
      router.replace(type === "supplier" ? "/partners#apply" : "/");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <PortalHeader title="Welcome to KrisluxECO" name={email} />
      <main className="max-w-md mx-auto px-4 py-10">
        <h1 className="text-2xl font-serif font-bold text-[#1C1C1A] mb-5">One quick question</h1>
        <AccountTypePicker value={type} onChange={(t) => { setType(t); setError(""); }} disabled={busy} />
        {type === "supplier" && <SupplierNote />}
        {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
        <button type="button" onClick={save} disabled={busy} className="mt-5 w-full min-h-11 bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-bold rounded-lg disabled:opacity-60 inline-flex items-center justify-center gap-2">
          {busy && <Loader2 size={15} className="animate-spin" />} {type === "supplier" ? "Go to the application" : "Continue"}
        </button>
      </main>
    </div>
  );
}

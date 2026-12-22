"use client";

import { useState, useEffect } from "react";
import { ShieldCheck, Clock, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import MasterClockBadge from "@/components/MasterClockBadge";

export default function KycOnboardingPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    role: "manufacturer",
    companyName: "",
    gstin: "",
    iecCode: "",
    pan: "",
    address: "",
  });

  useEffect(() => {
    fetch("/api/user/kyc", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setForm({
            role: ["manufacturer", "exporter", "trader", "3pl", "buyer"].includes(data.user.role)
              ? data.user.role
              : "buyer",
            companyName: data.user.companyName || "",
            gstin: data.user.kycDocs?.gstin || data.user.taxId || "",
            iecCode: data.user.kycDocs?.iecCode || "",
            pan: data.user.kycDocs?.pan || "",
            address: data.user.kycDocs?.address || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/user/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit KYC");
      setUser(data.user);
      setMsg(data.message);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <Loader2 className="w-7 h-7 animate-spin text-[#4A6741]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-12 px-4 sm:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1C1C1A]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
              KrisluxECO KYC &amp; Partner Verification
            </h1>
            <p className="text-xs text-[#6B6560] mt-1">
              Mandatory Zero-Trust Governance Gate before accessing live POs, escrow, or shipment telemetry.
            </p>
          </div>
          <MasterClockBadge />
        </div>

        {user && (
          <div className="p-4 bg-white border border-[#E8DDD0] rounded-xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {user.kycStatus === "APPROVED" ? (
                <CheckCircle2 className="text-emerald-600" size={20} />
              ) : user.kycStatus === "REJECTED" || user.kycStatus === "SUSPENDED" ? (
                <AlertTriangle className="text-rose-600" size={20} />
              ) : (
                <Clock className="text-amber-600" size={20} />
              )}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                  Status: {user.kycStatus}
                </p>
                <p className="text-xs text-[#6B6560]">
                  {user.maskedCode ? `Assigned Code: ${user.maskedCode}` : "Masked code will be assigned upon approval"}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[#4A6741]">
              Trust Score: {user.trustScore ?? 100}%
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white border border-[#E8DDD0] rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-1">
                Organization Role
              </label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full text-sm px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
              >
                <option value="manufacturer">Manufacturer / Artisan Workshop</option>
                <option value="exporter">Exporter</option>
                <option value="trader">Trader</option>
                <option value="3pl">3PL / Logistics Partner</option>
                <option value="buyer">End Buyer (Corporate / Hotel / Export)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-1">
                Legal / Company Name *
              </label>
              <input
                required
                type="text"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full text-sm px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-1">
                GSTIN / Tax ID *
              </label>
              <input
                required
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="w-full text-sm px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-1">
                PAN
              </label>
              <input
                type="text"
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value })}
                className="w-full text-sm px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-1">
                IEC Code (Exports)
              </label>
              <input
                type="text"
                value={form.iecCode}
                onChange={(e) => setForm({ ...form, iecCode: e.target.value })}
                className="w-full text-sm px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg uppercase font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-1">
              Factory / Business Address *
            </label>
            <textarea
              required
              rows={3}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full text-sm px-3 py-2.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
            />
          </div>

          {msg && <p className="text-xs font-semibold text-[#4A6741]">{msg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-bold uppercase tracking-wider rounded-lg inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck size={16} />
            {saving ? "Submitting..." : "Submit KYC for KrisluxECO Approval"}
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, CheckCircle2, Ban, Loader2 } from "lucide-react";
import MasterClockBadge from "@/components/MasterClockBadge";

export default function AdminKycPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/kyc", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!ignore && data?.users) setUsers(data.users);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const updateKyc = async (userId, kycStatus) => {
    setBusyId(userId);
    try {
      const res = await fetch("/api/admin/kyc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, kycStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, ...data.user } : u)));
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#4A6741]" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1C1C1A]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            KYC &amp; Zero-Trust Approval Gate
          </h1>
          <p className="text-xs text-[#6B6560] mt-1">
            Approve Manufacturers, Exporters, Traders, 3PL partners, and Buyers and assign masked codes.
          </p>
        </div>
        <MasterClockBadge />
      </div>

      <div className="bg-white border border-[#ECE6DF] rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAF7F2] text-[#9E9088] text-xs uppercase tracking-wider border-b border-[#ECE6DF]">
                <th className="px-5 py-3.5">Organization / User</th>
                <th className="px-5 py-3.5">Role &amp; Masked Code</th>
                <th className="px-5 py-3.5">GSTIN / IEC / PAN</th>
                <th className="px-5 py-3.5">Trust Score</th>
                <th className="px-5 py-3.5">KYC Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-b border-[#ECE6DF] hover:bg-[#FAF7F2]/50">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#1C1C1A]">
                      {u.companyName || `${u.firstName} ${u.lastName}`}
                    </p>
                    <p className="text-xs text-[#6B6560]">{u.email}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs uppercase font-bold text-[#4A6741]">{u.role}</span>
                    <p className="text-xs font-mono text-[#9E9088]">{u.maskedCode || "Unassigned"}</p>
                  </td>
                  <td className="px-5 py-4 text-xs font-mono text-[#6B6560]">
                    <div>GST: {u.kycDocs?.gstin || u.taxId || "—"}</div>
                    <div>IEC: {u.kycDocs?.iecCode || "—"} | PAN: {u.kycDocs?.pan || "—"}</div>
                  </td>
                  <td className="px-5 py-4 font-mono font-bold text-xs text-[#1C1C1A]">
                    {u.trustScore ?? 100}%
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                        u.kycStatus === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : u.kycStatus === "SUSPENDED" || u.kycStatus === "REJECTED"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {u.kycStatus || "PENDING_APPROVAL"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => updateKyc(u._id, "APPROVED")}
                      disabled={busyId === u._id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#4A6741] text-white text-xs font-semibold rounded-lg hover:bg-[#3d5636] disabled:opacity-50"
                    >
                      <CheckCircle2 size={13} /> Approve
                    </button>
                    <button
                      onClick={() => updateKyc(u._id, "SUSPENDED")}
                      disabled={busyId === u._id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Ban size={13} /> Suspend
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-[#9E9088]">
                    <ShieldCheck className="mx-auto mb-2 text-[#C29B5D]" size={24} />
                    No external accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

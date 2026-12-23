"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { CheckCircle2, Clock, AlertTriangle, Loader2, Upload, FileCheck2 } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import { DOC_KINDS, requiredDocs, validateKyc } from "@/lib/kycValidation";
import { homeForRole } from "@/lib/roles";

const ROLES = [
  ["buyer", "Buyer", "Hotel, company or importer buying from KrisluxECO"],
  ["manufacturer", "Manufacturer", "Workshop or factory making products"],
  ["exporter", "Exporter", "Vendor supplying for export"],
  ["trader", "Trader", "Vendor supplying finished goods"],
  ["3pl", "Logistics partner", "Transporter or courier company"],
];

const BANNER = {
  review: [Clock, "bg-amber-50 border-amber-200 text-amber-900", "Under review", "We are checking your documents and will email you. You can still correct details below and submit again."],
  rejected: [AlertTriangle, "bg-rose-50 border-rose-200 text-rose-900", "Changes needed", ""],
  suspended: [AlertTriangle, "bg-rose-50 border-rose-200 text-rose-900", "Account suspended", "Please contact KrisluxECO."],
  approved: [CheckCircle2, "bg-emerald-50 border-emerald-200 text-emerald-900", "KYC approved", ""],
};

const inputCls = (bad) =>
  `w-full text-base sm:text-sm px-3 py-2.5 bg-white border rounded-lg text-[#1C1C1A] focus:outline-none focus:ring-2 focus:ring-[#4A6741]/25 ${bad ? "border-rose-400" : "border-[#E8DDD0]"}`;

function Field({ label, hint, error, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-[#1C1C1A]">{label}</span>
      {children}
      {error ? <span className="block text-xs text-rose-700">{error}</span> : hint ? <span className="block text-xs text-[#6B6560]">{hint}</span> : null}
    </label>
  );
}

function DocUpload({ kind, file, error, onUploaded }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const upload = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return setProblem("The file must be smaller than 4 MB.");
    setBusy(true);
    setProblem("");
    try {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", f);
      const res = await fetch("/api/user/kyc/documents", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Upload failed. Please try again.");
      onUploaded(d.file);
    } catch (err) {
      setProblem(err.message);
    } finally {
      setBusy(false);
    }
  };
  const bad = problem || (!file && error);
  return (
    <div>
      <label className={`flex items-center gap-3 p-3.5 rounded-lg border cursor-pointer bg-white hover:bg-[#FAF7F2] focus-within:ring-2 focus-within:ring-[#4A6741]/25 ${bad ? "border-rose-400" : file ? "border-[#4A6741]/50" : "border-[#E8DDD0]"}`}>
        {busy ? <Loader2 size={18} className="animate-spin text-[#4A6741]" /> : file ? <FileCheck2 size={18} className="text-[#4A6741]" /> : <Upload size={18} className="text-[#6B6560]" />}
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium text-[#1C1C1A]">{DOC_KINDS[kind]}</span>
          <span className="block text-xs text-[#6B6560] truncate">{busy ? "Uploading…" : file ? file.name : "PDF, JPG or PNG up to 4 MB"}</span>
        </span>
        <span className="text-sm font-semibold text-[#4A6741]">{file ? "Replace" : "Upload"}</span>
        <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={upload} disabled={busy} className="sr-only" />
      </label>
      {bad && <p className="text-xs text-rose-700 mt-1">{bad}</p>}
    </div>
  );
}

export default function KycOnboardingPage() {
  const { update } = useSession();
  const [user, setUser] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/user/kyc", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        const u = d.user;
        setUser(u);
        setForm({
          role: u.role === "user" ? "" : u.role,
          companyName: u.companyName || "",
          mobile: u.mobile || "",
          country: u.kycDocs.country,
          gstin: u.kycDocs.gstin,
          pan: u.kycDocs.pan,
          iecCode: u.kycDocs.iecCode,
          address: u.kycDocs.address,
        });
      })
      .catch((e) => setLoadError(e.message || "Could not load your KYC. Please refresh."));
  }, []);

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] p-6 text-sm">
        {loadError ? <p className="text-rose-700">{loadError}</p> : <Loader2 className="w-7 h-7 animate-spin text-[#4A6741]" />}
      </div>
    );
  }

  const india = form.country.trim().toLowerCase() === "india" || !form.country.trim();
  const editable = ["not_submitted", "review", "rejected"].includes(user.state);
  const files = user.kycDocs.files;
  const docs = form.role ? requiredDocs(form.role, form.country) : [];
  const set = (k, upper) => (e) => {
    setForm({ ...form, [k]: upper ? e.target.value.toUpperCase() : e.target.value });
    setErrors({ ...errors, [k]: undefined });
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const found = form.role ? validateKyc(form, form.role).errors : { role: "Choose what you are registering as." };
    docs.forEach((k) => { if (!files.some((f) => f.kind === k)) found[k] = `Upload your ${DOC_KINDS[k]}.`; });
    setErrors(found);
    if (Object.keys(found).length) return setMessage({ bad: true, text: "Please fix the highlighted fields." });
    setSaving(true);
    try {
      const res = await fetch("/api/user/kyc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) {
        setErrors(d.errors || {});
        throw new Error(d.error || "Could not submit. Please try again.");
      }
      setUser(d.user);
      setMessage({ text: d.message });
      await update({}); // picks up the new role in this session
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const banner = BANNER[user.state];
  const Icon = banner?.[0];
  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <PortalHeader title="Partner KYC" name={user.email} />
      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#1C1C1A]">Verify your business</h1>
          <p className="text-sm text-[#6B6560] mt-1">KrisluxECO checks every partner before orders, payments or shipments can be seen.</p>
        </div>

        {banner && (
          <div className={`p-4 border rounded-xl flex gap-3 text-sm ${banner[1]}`} role="status">
            <Icon size={19} className="shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">{banner[2]}</p>
              {user.kycDocs.rejectionReason && user.state !== "approved" && <p>{user.kycDocs.rejectionReason}</p>}
              {banner[3] && <p>{banner[3]}</p>}
              {user.state === "approved" && (
                <>
                  <p>Your partner code is <strong className="font-mono">{user.maskedCode}</strong>.</p>
                  <Link href={homeForRole(user.role)} className="inline-block font-semibold underline">Open my workspace</Link>
                </>
              )}
            </div>
          </div>
        )}

        {editable && (
          <form onSubmit={submit} noValidate className="bg-white border border-[#E8DDD0] rounded-2xl p-5 sm:p-7 space-y-7">
            <fieldset className="space-y-3">
              <legend className="font-semibold text-[#1C1C1A] mb-3">1. You are registering as</legend>
              {user.role !== "user" ? (
                <p className="text-sm text-[#6B6560]">{ROLES.find((r) => r[0] === user.role)?.[1]}. Contact KrisluxECO if this is wrong.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {ROLES.map(([value, label, desc]) => (
                    <label key={value} className={`p-3 border rounded-lg cursor-pointer ${form.role === value ? "border-[#4A6741] bg-[#4A6741]/5" : "border-[#E8DDD0]"}`}>
                      <input type="radio" name="role" value={value} checked={form.role === value} onChange={set("role")} className="accent-[#4A6741] mr-2" />
                      <span className="text-sm font-medium">{label}</span>
                      <span className="block text-xs text-[#6B6560] mt-0.5">{desc}</span>
                    </label>
                  ))}
                </div>
              )}
              {errors.role && <p className="text-xs text-rose-700">{errors.role}</p>}
            </fieldset>

            <section className="space-y-4">
              <h2 className="font-semibold text-[#1C1C1A]">2. Business details</h2>
              <Field label="Legal business name" error={errors.companyName}><input value={form.companyName} onChange={set("companyName")} className={inputCls(errors.companyName)} autoComplete="organization" /></Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Mobile number" error={errors.mobile}><input type="tel" value={form.mobile} onChange={set("mobile")} className={inputCls(errors.mobile)} autoComplete="tel" /></Field>
                <Field label="Country" error={errors.country}><input value={form.country} onChange={set("country")} className={inputCls(errors.country)} autoComplete="country-name" /></Field>
                <Field label={india ? "GSTIN" : "Tax or import ID"} error={errors.gstin} hint={india ? "15 characters, from your GST certificate" : undefined}>
                  <input value={form.gstin} onChange={set("gstin", true)} className={`${inputCls(errors.gstin)} font-mono`} autoComplete="off" />
                </Field>
                {india && (
                  <Field label={["buyer", "3pl"].includes(form.role) ? "Business PAN (optional)" : "Business PAN"} error={errors.pan} hint="Must match the PAN in your GSTIN">
                    <input value={form.pan} onChange={set("pan", true)} maxLength={10} className={`${inputCls(errors.pan)} font-mono`} autoComplete="off" />
                  </Field>
                )}
                {india && (form.role === "exporter" || form.iecCode) && (
                  <Field label="Import Export Code (IEC)" error={errors.iecCode}><input value={form.iecCode} onChange={set("iecCode", true)} maxLength={10} className={`${inputCls(errors.iecCode)} font-mono`} autoComplete="off" /></Field>
                )}
              </div>
              <Field label="Full address" error={errors.address} hint="Include city, state and PIN code"><textarea rows={3} value={form.address} onChange={set("address")} className={inputCls(errors.address)} autoComplete="street-address" /></Field>
            </section>

            <section className="space-y-3">
              <h2 className="font-semibold text-[#1C1C1A]">3. Documents</h2>
              {docs.length === 0 ? (
                <p className="text-sm text-[#6B6560]">Choose what you are registering as to see the documents needed.</p>
              ) : (
                docs.map((k) => (
                  <DocUpload key={k} kind={k} file={files.find((f) => f.kind === k)} error={errors[k]}
                    onUploaded={(file) => setUser((u) => ({ ...u, kycDocs: { ...u.kycDocs, files: [...u.kycDocs.files.filter((f) => f.kind !== k), file] } }))} />
                ))
              )}
              <p className="text-xs text-[#6B6560]">Documents are stored privately and only KrisluxECO admins can open them. Do not upload Aadhaar.</p>
            </section>

            {message && <p role="alert" className={`text-sm p-3 rounded-lg border ${message.bad ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>{message.text}</p>}
            <button type="submit" disabled={saving} className="w-full py-3 bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-bold rounded-lg disabled:opacity-60 inline-flex items-center justify-center gap-2">
              {saving && <Loader2 size={15} className="animate-spin" />} {user.state === "not_submitted" ? "Submit for approval" : "Submit again"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

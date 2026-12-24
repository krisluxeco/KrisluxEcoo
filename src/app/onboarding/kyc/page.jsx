"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Loader2, Upload, FileCheck2 } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import StatusScreen from "@/components/StatusScreen";
import { DOC_KINDS, needsBank, optionalDocs, requiredDocs, validateKyc } from "@/lib/kycValidation";
import { homeForRole } from "@/lib/roles";

// Each account sees only its own form. The role comes from the account, never from this page.
const TITLES = { buyer: "Buyer verification", manufacturer: "Manufacturer E-KYC", exporter: "Exporter E-KYC", trader: "Trader E-KYC", "3pl": "Logistics partner E-KYC" };

const BUYER_STEPS = ["Send your business details", "KrisluxECO checks them", "Verified business buyer"];
const PARTNER_STEPS = ["Account ready", "Send your E-KYC", "KrisluxECO checks your documents", "Welcome and partner code"];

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

function DocUpload({ kind, optional, file, error, onUploaded }) {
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
          <span className="block text-sm font-medium text-[#1C1C1A]">{DOC_KINDS[kind]}{optional && " (optional)"}</span>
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
  const [editing, setEditing] = useState(false); // after sending, the form stays closed until asked for
  const [justSent, setJustSent] = useState(false);

  useEffect(() => {
    fetch("/api/user/kyc", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        const u = d.user;
        setUser(u);
        setForm({
          role: u.role === "user" ? "buyer" : u.role,
          email: u.kycDocs.email || u.email,
          accountName: u.kycDocs.bank.accountName,
          accountNumber: u.kycDocs.bank.accountNumber,
          ifsc: u.kycDocs.bank.ifsc,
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
  const editable = ["not_submitted", "rejected"].includes(user.state) || (user.state === "review" && editing);
  const files = user.kycDocs.files;
  const docs = requiredDocs(form.role, form.country);
  const set = (k, upper) => (e) => {
    setForm({ ...form, [k]: upper ? e.target.value.toUpperCase() : e.target.value });
    setErrors({ ...errors, [k]: undefined });
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const found = validateKyc(form, form.role).errors;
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
      setEditing(false);
      setJustSent(true);
      await update({}); // picks up the new role in this session
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const [names, at] = form.role === "buyer"
    ? [BUYER_STEPS, { not_submitted: 0, review: 1, approved: 3 }[user.state]]
    : [PARTNER_STEPS, { not_submitted: 1, review: 2, approved: 4 }[user.state]];
  const steps = names.map((label, i) => [label, i < at ? "done" : i === at ? "now" : "next"]);
  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <PortalHeader title={TITLES[form.role]} name={user.email} />
      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#1C1C1A]">{user.state === "approved" ? "Your business is verified" : "Verify your business"}</h1>
          <p className="text-sm text-[#6B6560] mt-1">{form.role === "buyer" ? "We check every business buyer once, so you can verify your deliveries online." : "KrisluxECO checks every partner before orders, payments or shipments can be seen."}</p>
          {user.role === "user" && <p className="text-sm text-[#6B6560] mt-1">Want to supply products to us instead? <Link href="/partners#apply" className="font-semibold text-[#4A6741] underline">Apply as a partner</Link>.</p>}
        </div>

        {user.state === "review" && (
          <StatusScreen
            tone="waiting"
            title={justSent ? "Thank you, we have your details" : "We are checking your details"}
            steps={steps}
            actions={[{ label: "Go to home page", href: "/" }, ...(editing ? [] : [{ label: "Edit my details", onClick: () => setEditing(true) }])]}
          >
            <p>Our team is checking your documents. We will email you as soon as it is done, so there is nothing more to do now.</p>
          </StatusScreen>
        )}
        {user.state === "approved" && (
          <StatusScreen tone="welcome" title="Welcome to KrisluxECO" steps={steps} actions={[{ label: form.role === "buyer" ? "Open my account" : "Open my workspace", href: homeForRole(user.role) }]}>
            <p>Your E-KYC is approved. Your {form.role === "buyer" ? "buyer" : "partner"} code is <strong className="font-mono text-[#1C1C1A]">{user.maskedCode}</strong>.</p>
          </StatusScreen>
        )}
        {user.state === "rejected" && (
          <StatusScreen tone="problem" title="Please correct a few details">
            {user.kycDocs.rejectionReason && <p className="font-semibold text-[#1C1C1A]">{user.kycDocs.rejectionReason}</p>}
            <p>Make the changes in the form below and send it again. What you filled in before is saved.</p>
          </StatusScreen>
        )}
        {user.state === "suspended" && (
          <StatusScreen tone="problem" title="Your account is on hold" actions={[{ label: "Contact us", href: "/user/contact-support" }]}>
            {user.kycDocs.rejectionReason && <p className="font-semibold text-[#1C1C1A]">{user.kycDocs.rejectionReason}</p>}
            <p>Please contact KrisluxECO to open it again.</p>
          </StatusScreen>
        )}
        {user.state === "not_submitted" && form.role !== "buyer" && (
          <StatusScreen title="Your account is ready" steps={steps}>
            <p>One step left for you: fill in your E-KYC below.</p>
          </StatusScreen>
        )}

        {editable && (
          <form onSubmit={submit} noValidate className="bg-white border border-[#E8DDD0] rounded-2xl p-5 sm:p-7 space-y-7">
            <section className="space-y-4">
              <h2 className="font-semibold text-[#1C1C1A]">1. Business details</h2>
              <Field label="Legal business name" error={errors.companyName}><input value={form.companyName} onChange={set("companyName")} className={inputCls(errors.companyName)} autoComplete="organization" /></Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Mobile number" error={errors.mobile}><input type="tel" value={form.mobile} onChange={set("mobile")} className={inputCls(errors.mobile)} autoComplete="tel" /></Field>
                <Field label="Business email" error={errors.email}><input type="email" value={form.email} onChange={set("email")} className={inputCls(errors.email)} autoComplete="email" /></Field>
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

            {needsBank(form.role) && (
              <section className="space-y-4">
                <h2 className="font-semibold text-[#1C1C1A]">2. Bank details for your payments</h2>
                <Field label="Name on the bank account" error={errors.accountName}><input value={form.accountName} onChange={set("accountName")} className={inputCls(errors.accountName)} autoComplete="off" /></Field>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Account number" error={errors.accountNumber}><input inputMode="numeric" value={form.accountNumber} onChange={set("accountNumber")} className={`${inputCls(errors.accountNumber)} font-mono`} autoComplete="off" /></Field>
                  <Field label="IFSC" error={errors.ifsc} hint="11 characters, printed on your cheque"><input value={form.ifsc} onChange={set("ifsc", true)} maxLength={11} className={`${inputCls(errors.ifsc)} font-mono`} autoComplete="off" /></Field>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="font-semibold text-[#1C1C1A]">{needsBank(form.role) ? 3 : 2}. Documents</h2>
              {[...docs, ...optionalDocs(form.role)].map((k) => (
                <DocUpload key={k} kind={k} optional={!docs.includes(k)} file={files.find((f) => f.kind === k)} error={errors[k]}
                  onUploaded={(file) => setUser((u) => ({ ...u, kycDocs: { ...u.kycDocs, files: [...u.kycDocs.files.filter((f) => f.kind !== k), file] } }))} />
              ))}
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

"use client";

import { useEffect, useRef, useState } from "react";
import { FileCheck2, Loader2, Upload } from "lucide-react";
import StatusScreen from "@/components/StatusScreen";
import { CATALOGUE_TYPES, CATEGORIES, DISPATCH_TIMES, ENTITY_TYPES, FIBRES, MAX_CATALOGUE_BYTES, PARTNER_TYPES, STATES, validateApplication } from "@/lib/partnerApplication";

const EMPTY = {
  partnerType: "manufacturer", organisationName: "", contactPerson: "", mobile: "", email: "", state: "", district: "", entityType: "", otherEntity: "", otherFibre: "", otherCategory: "",
  fibres: [], categories: [], monthlyCapacity: "", moq: "", catalogueLink: "", canSample: "", dispatchTime: "", website: "", company_url: "",
};
const STEPS = [
  ["Your organisation", ["partnerType", "organisationName", "contactPerson", "mobile", "email", "state", "district", "entityType"]],
  ["Craft and capacity", ["fibres", "categories", "monthlyCapacity", "moq"]],
  ["Your catalogue", ["catalogueLink"]],
  ["Samples", ["canSample", "dispatchTime", "website"]],
];

const control = (bad) => `w-full min-h-12 px-3.5 py-2.5 text-base bg-white border rounded-lg text-[#1C1C1A] focus:outline-none focus:ring-2 focus:ring-[#4A6741]/30 ${bad ? "border-rose-500" : "border-[#CFC4B4]"}`;
const tile = (on) => `flex items-center gap-3 min-h-12 px-3.5 py-2.5 border rounded-lg cursor-pointer text-base focus-within:ring-2 focus-within:ring-[#4A6741]/30 ${on ? "border-[#4A6741] bg-[#4A6741]/10" : "border-[#CFC4B4] bg-white"}`;
const Err = ({ children }) => (children ? <span className="block text-sm text-rose-700">{children}</span> : null);
const Hindi = ({ children }) => <span lang="hi" className="block text-sm font-normal text-[#6B6560]">{children}</span>;

function Field({ label, hi, error, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-base font-medium">{label}<Hindi>{hi}</Hindi></span>
      {children}
      <Err>{error}</Err>
    </label>
  );
}
function Group({ label, hi, error, cols = "sm:grid-cols-2", children }) {
  return (
    <fieldset>
      <legend className="text-base font-medium mb-1.5">{label}<Hindi>{hi}</Hindi></legend>
      <div className={`grid ${cols} gap-2`}>{children}</div>
      <Err>{error}</Err>
    </fieldset>
  );
}

/** Sends the file straight to private storage, with permission from our server. */
async function uploadCatalogue(file) {
  const ask = await fetch("/api/partners/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size }) });
  const permit = await ask.json().catch(() => ({}));
  if (!ask.ok) throw new Error(permit.error);
  const fd = new FormData();
  Object.entries(permit.fields).forEach(([k, v]) => fd.append(k, v));
  fd.append("file", file);
  const res = await fetch(permit.url, { method: "POST", body: fd });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.public_id) throw new Error("");
  return { id: d.public_id, name: file.name };
}

export default function PartnerApplicationForm() {
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(null);
  const top = useRef(null);
  const moved = useRef(false);

  // Keep the start of the new step in view on small screens.
  useEffect(() => {
    if (moved.current) top.current?.scrollIntoView({ block: "start" });
  }, [step, done]);

  const put = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setMessage("");
  };
  const set = (key) => (e) => put(key, e.target.value);
  const toggle = (key, value) => () => put(key, form[key].includes(value) ? form[key].filter((v) => v !== value) : [...form[key], value]);
  const goTo = (n) => {
    moved.current = true;
    setStep(n);
    setMessage("");
  };

  const chooseFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const bad = (text) => setErrors((x) => ({ ...x, catalogueLink: text }));
    if (!CATALOGUE_TYPES.includes(f.name.split(".").pop().toLowerCase())) return bad("Upload a PDF, PPTX or ZIP file.");
    if (f.size > MAX_CATALOGUE_BYTES) return bad("The file must be smaller than 25 MB. You can paste a link instead.");
    setUploading(true);
    bad(undefined);
    try {
      setFile(await uploadCatalogue(f));
    } catch (err) {
      bad(err.message || "The upload did not work. Please try again, or paste a link instead.");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (uploading || sending) return;
    const { errors: all } = validateApplication(form, Boolean(file));
    const here = Object.fromEntries(STEPS[step][1].filter((k) => all[k]).map((k) => [k, all[k]]));
    setErrors(here);
    if (Object.keys(here).length) return setMessage("Please fix the highlighted fields.");
    if (step < STEPS.length - 1) return goTo(step + 1);

    setSending(true);
    setMessage("");
    try {
      const res = await fetch("/api/partners/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, catalogueId: file?.id, catalogueName: file?.name }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (d.errors) {
          const at = STEPS.findIndex(([, keys]) => keys.some((k) => d.errors[k]));
          if (at >= 0) goTo(at);
          setErrors(d.errors);
          if (d.errors.catalogueLink) setFile(null);
        }
        throw new Error(d.error || "Could not send your application. Please try again.");
      }
      moved.current = true;
      setDone(d);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div ref={top} className="scroll-mt-40">
        <StatusScreen
          title="Application received"
          steps={[["Application", "done"], ["Screening: we review your products", "now"], ["Sample testing, if you are shortlisted", "next"], ["E-KYC through a private invite", "next"], ["Final approval and your partner code", "next"]]}
          actions={[{ label: "Check my status", href: `/partners/status?ref=${done.reference}` }, { label: "Go to home page", href: "/" }]}
        >
          <p>Your reference ID is <strong className="font-mono whitespace-nowrap text-[#1C1C1A]">{done.reference}</strong>.</p>
          <p>{done.emailed ? `We have emailed it to ${form.email}.` : "Please write it down or take a screenshot."}</p>
        </StatusScreen>
      </div>
    );
  }

  const text = (key, label, hi, props = {}) => <Field label={label} hi={hi} error={errors[key]}><input value={form[key]} onChange={set(key)} aria-invalid={Boolean(errors[key])} className={control(errors[key])} {...props} /></Field>;
  const select = (key, label, hi, options) => (
    <Field label={label} hi={hi} error={errors[key]}>
      <select value={form[key]} onChange={set(key)} aria-invalid={Boolean(errors[key])} className={control(errors[key])}><option value="">Choose</option>{options.map((o) => <option key={o}>{o}</option>)}</select>
    </Field>
  );
  const checks = (key, options) => options.map((o) => <label key={o} className={tile(form[key].includes(o))}><input type="checkbox" checked={form[key].includes(o)} onChange={toggle(key, o)} className="w-5 h-5 accent-[#4A6741]" />{o}</label>);

  const otherBox = (on, key, parent, label) => on && (
    <input value={form[key]} maxLength={100} aria-label={label} placeholder={label} className={control(errors[parent])}
      onChange={(e) => { put(key, e.target.value); setErrors((x) => ({ ...x, [parent]: undefined })); }} />
  );

  return (
    <form ref={top} onSubmit={submit} noValidate className="scroll-mt-40 bg-white border border-[#CFC4B4] rounded-2xl p-5 sm:p-8 space-y-6 text-[#1C1C1A]">
      <div>
        <p className="text-sm text-[#6B6560]">Part {step + 1} of {STEPS.length}</p>
        <h3 className="text-xl font-semibold">{STEPS[step][0]}</h3>
        <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden="true">{STEPS.map((s, i) => <span key={s[0]} className={`h-1.5 rounded-full ${i <= step ? "bg-[#4A6741]" : "bg-[#E8DDD0]"}`} />)}</div>
      </div>
      <div className="hidden" aria-hidden="true"><input tabIndex={-1} autoComplete="off" name="company_url" value={form.company_url} onChange={set("company_url")} /></div>

      {step === 0 && (
        <>
          <Group label="You are applying as" hi="आप किस रूप में आवेदन कर रहे हैं" error={errors.partnerType} cols="">
            {PARTNER_TYPES.map(([k, label, about]) => <label key={k} className={tile(form.partnerType === k)}><input type="radio" name="partnerType" checked={form.partnerType === k} onChange={() => put("partnerType", k)} className="w-5 h-5 accent-[#4A6741]" /><span>{label}<span className="block text-sm text-[#6B6560]">{about}</span></span></label>)}
          </Group>
          {text("organisationName", "Workshop or company name", "कार्यशाला या कंपनी का नाम", { autoComplete: "organization" })}
          {text("contactPerson", "Contact person", "संपर्क व्यक्ति", { autoComplete: "name" })}
          <div className="grid sm:grid-cols-2 gap-6">
            {text("mobile", "Mobile (WhatsApp)", "मोबाइल (व्हाट्सएप)", { type: "tel", autoComplete: "tel" })}
            {text("email", "Email", "ईमेल", { type: "email", autoComplete: "email" })}
            {select("state", "State", "राज्य", STATES)}
            {text("district", "District", "ज़िला")}
          </div>
          {select("entityType", "Type of organisation", "संगठन का प्रकार", ENTITY_TYPES)}
          {otherBox(form.entityType === "Other", "otherEntity", "entityType", "Type your organisation type")}
        </>
      )}
      {step === 1 && (
        <>
          <Group label="Materials you work with" hi="आप किन सामग्रियों से काम करते हैं" error={errors.fibres}>{checks("fibres", FIBRES)}</Group>
          {otherBox(form.fibres.includes("Other"), "otherFibre", "fibres", "Type your other material")}
          <Group label="Products you make" hi="आप कौन से उत्पाद बनाते हैं" error={errors.categories}>{checks("categories", CATEGORIES)}</Group>
          {otherBox(form.categories.includes("Other"), "otherCategory", "categories", "Type your other product")}
          <div className="grid sm:grid-cols-2 gap-6">
            {text("monthlyCapacity", "Units you can make in a month", "एक महीने में कितने पीस", { inputMode: "numeric" })}
            {text("moq", "Smallest order you accept (units)", "कम से कम कितने पीस का ऑर्डर", { inputMode: "numeric" })}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <div>
            <p className="text-base font-medium mb-1.5">Upload your catalogue<Hindi>अपना कैटलॉग अपलोड करें</Hindi></p>
            <label className={`${tile(file)} ${uploading ? "opacity-70" : ""}`}>
              {uploading ? <Loader2 size={22} className="animate-spin text-[#4A6741]" /> : file ? <FileCheck2 size={22} className="text-[#4A6741]" /> : <Upload size={22} className="text-[#6B6560]" />}
              <span className="flex-1 min-w-0"><span className="block truncate">{uploading ? "Uploading, please wait" : file ? file.name : "Choose a file"}</span><span className="block text-sm text-[#6B6560]">PDF, PPTX or ZIP, up to 25 MB</span></span>
              <span className="font-semibold text-[#4A6741]">{file ? "Replace" : "Upload"}</span>
              <input type="file" accept=".pdf,.pptx,.zip" onChange={chooseFile} disabled={uploading} className="sr-only" />
            </label>
          </div>
          {text("catalogueLink", "Or paste a Google Drive or other link", "या गूगल ड्राइव का लिंक डालें", { type: "url", inputMode: "url", placeholder: "https://drive.google.com/..." })}
          <p className="text-sm text-[#6B6560]">If you use Google Drive, set sharing to &ldquo;Anyone with the link&rdquo;.</p>
        </>
      )}
      {step === 3 && (
        <>
          <Group label="Can you send samples for testing?" hi="क्या आप जाँच के लिए नमूने भेज सकते हैं" error={errors.canSample} cols="grid-cols-2">
            {[["yes", "Yes"], ["no", "No"]].map(([k, label]) => <label key={k} className={tile(form.canSample === k)}><input type="radio" name="canSample" checked={form.canSample === k} onChange={() => put("canSample", k)} className="w-5 h-5 accent-[#4A6741]" />{label}</label>)}
          </Group>
          {form.canSample === "yes" && select("dispatchTime", "When can you send them?", "आप कब भेज सकते हैं", DISPATCH_TIMES)}
          {text("website", "Website or Instagram (optional)", "वेबसाइट या इंस्टाग्राम (वैकल्पिक)", { type: "url", inputMode: "url" })}
        </>
      )}

      {message && <p role="alert" className="text-base p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{message}</p>}
      <div className="flex gap-3">
        {step > 0 && <button type="button" onClick={() => goTo(step - 1)} disabled={sending} className="min-h-12 px-5 text-base font-semibold border border-[#CFC4B4] rounded-lg">Back</button>}
        <button type="submit" disabled={sending || uploading} className="flex-1 min-h-12 px-5 text-base font-semibold bg-[#1E4632] hover:bg-[#163626] text-white rounded-lg disabled:opacity-60 inline-flex items-center justify-center gap-2">
          {sending && <Loader2 size={18} className="animate-spin" />} {step < STEPS.length - 1 ? "Next" : sending ? "Sending" : "Send application"}
        </button>
      </div>
    </form>
  );
}

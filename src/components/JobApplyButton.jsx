"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileText, Loader2, Paperclip, X } from "lucide-react";
import { MAX_CV_BYTES, validateJobApplication } from "@/lib/jobApplication";

const EMPTY = { name: "", mobile: "", email: "", city: "", experience: "", cvLink: "", message: "", company_url: "" };
const box = "mt-1 block w-full rounded-md border bg-white px-3 py-[7px] text-base sm:text-sm text-[#1C1C1A] placeholder:text-[#8A8178] focus:outline-none focus:ring-2 focus:ring-[#4A6741]/25 focus:border-[#4A6741] resize-none";

/** A button that opens the application form. Without vacancyId it sends a general application. */
export default function JobApplyButton({ vacancyId = "", jobTitle = "", className, children }) {
  const dialog = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [cv, setCv] = useState(null);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: "", sent: false });

  const open = () => {
    if (state.sent) {
      setForm(EMPTY);
      setCv(null);
      setState({ busy: false, error: "", sent: false });
    }
    dialog.current.showModal();
  };
  const close = () => dialog.current.close();

  const attach = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const problem = !isPdf ? "Attach your CV as a PDF file." : file.size > MAX_CV_BYTES ? "The PDF must be smaller than 4 MB." : "";
    if (!problem) setCv(file);
    setErrors({ ...errors, cvLink: problem });
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validateJobApplication(form, Boolean(cv)).errors;
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return e.currentTarget.elements[first]?.focus();
    setState({ busy: true, error: "", sent: false });
    try {
      const body = new FormData();
      for (const [key, value] of Object.entries({ ...form, vacancyId })) body.append(key, value);
      if (cv) body.append("cv", cv);
      const res = await fetch("/api/careers/apply", { method: "POST", body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(d.errors || {});
        throw new Error(d.message || "Could not send your application. Please try again.");
      }
      setState({ busy: false, error: "", sent: true });
    } catch (err) {
      setState({ busy: false, error: err instanceof TypeError ? "No connection. Check your internet and try again." : err.message, sent: false });
    }
  };

  const field = (key, label, { hint, rows, wide, ...props } = {}) => {
    const Tag = rows ? "textarea" : "input";
    const id = `apply-${vacancyId || "general"}-${key}`;
    const note = errors[key] || hint;
    return (
      <div className={`min-w-0 ${wide === "all" ? "col-span-2" : wide === "phone" ? "col-span-2 sm:col-span-1" : ""}`}>
        <label htmlFor={id} className="block text-sm font-medium text-[#1C1C1A]">{label}</label>
        <Tag id={id} name={key} rows={rows} value={form[key]} aria-invalid={Boolean(errors[key])} aria-describedby={note ? `${id}-note` : undefined}
          onChange={(e) => { setForm({ ...form, [key]: e.target.value }); if (errors[key]) setErrors({ ...errors, [key]: "" }); }}
          className={`${box} ${errors[key] ? "border-rose-500" : "border-[#D9D2C7]"}`} {...props} />
        {note && <p id={`${id}-note`} className={`mt-1 text-xs leading-snug ${errors[key] ? "text-rose-700" : "text-[#6B6560]"}`}>{note}</p>}
      </div>
    );
  };

  return (
    <>
      <button type="button" onClick={open} className={className}>{children}</button>
      <dialog ref={dialog} data-lenis-prevent aria-label="Job application" onMouseDown={(e) => e.target === e.currentTarget && close()}
        className="m-auto w-[calc(100%-24px)] max-w-xl max-h-[calc(100dvh-24px)] open:flex flex-col overflow-hidden rounded-xl border border-[#E8DDD0] bg-white text-left text-[#1C1C1A] shadow-xl backdrop:bg-black/50">
        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-[#F0E9DF] px-4 sm:px-6 py-3">
          <div className="min-w-0">
            <h2 className="font-semibold leading-snug">{state.sent ? "Application sent" : jobTitle ? "Apply for this job" : "Send your CV"}</h2>
            {jobTitle && <p className="text-sm text-[#6B6560] truncate">{jobTitle}</p>}
          </div>
          <button type="button" onClick={close} aria-label="Close" className="shrink-0 -mr-2 h-10 w-10 inline-flex items-center justify-center rounded-md text-[#6B6560] hover:bg-[#FAF7F2] hover:text-[#1C1C1A]"><X size={20} /></button>
        </div>

        {state.sent ? (
          <div role="status" className="px-4 sm:px-6 py-6 text-center">
            <CheckCircle2 size={40} className="mx-auto text-[#4A6741]" aria-hidden="true" />
            <p className="mt-3 text-sm leading-relaxed break-words">Thank you, {form.name.trim()}. We have your application and will contact you at {form.email.trim()} if it is a match.</p>
            <button type="button" onClick={close} className="mt-5 h-11 px-8 rounded-md bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-semibold">Close</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="min-h-0 flex flex-col">
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 grid grid-cols-2 gap-x-3 sm:gap-x-4 gap-y-3">
              {field("name", "Full name", { wide: "phone", autoComplete: "name", maxLength: 120 })}
              {field("email", "Email", { wide: "phone", type: "email", autoComplete: "email", maxLength: 120 })}
              {field("mobile", "Mobile number", { type: "tel", autoComplete: "tel", maxLength: 17 })}
              {field("city", "City", { autoComplete: "address-level2", maxLength: 100 })}
              {field("experience", "Experience (optional)", { wide: "all", maxLength: 100, placeholder: "2 years in sales" })}
              <fieldset className="col-span-2 min-w-0">
                <legend className="text-sm font-medium">Your CV</legend>
                {cv ? (
                  <div className="mt-1 flex items-center gap-2 rounded-md border border-[#4A6741] bg-[#4A6741]/5 pl-3 pr-1 h-10 text-sm">
                    <FileText size={16} className="shrink-0 text-[#4A6741]" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{cv.name}</span>
                    <button type="button" onClick={() => { setCv(null); setErrors({ ...errors, cvLink: "" }); }} aria-label="Remove the PDF" className="shrink-0 h-8 w-8 inline-flex items-center justify-center rounded text-[#6B6560] hover:text-rose-700"><X size={16} /></button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2.5">
                    <label className="shrink-0 h-10 px-3 inline-flex items-center gap-1.5 rounded-md border border-[#4A6741] text-[#4A6741] text-sm font-semibold cursor-pointer hover:bg-[#4A6741]/5 focus-within:ring-2 focus-within:ring-[#4A6741]/40">
                      <Paperclip size={15} aria-hidden="true" /> Attach PDF<input type="file" accept="application/pdf,.pdf" onChange={attach} className="sr-only" />
                    </label>
                    <span className="text-sm text-[#6B6560]">or</span>
                    <input name="cvLink" type="url" inputMode="url" maxLength={1000} value={form.cvLink} placeholder="Google Drive link" aria-label="Google Drive link to your CV" aria-invalid={Boolean(errors.cvLink)} aria-describedby={`apply-${vacancyId || "general"}-cv-note`}
                      onChange={(e) => { setForm({ ...form, cvLink: e.target.value }); setErrors({ ...errors, cvLink: "" }); }} className={`${box.replace("mt-1 ", "")} h-10 min-w-0 ${errors.cvLink ? "border-rose-500" : "border-[#D9D2C7]"}`} />
                  </div>
                )}
                <p id={`apply-${vacancyId || "general"}-cv-note`} className={`mt-1 text-xs leading-snug ${errors.cvLink ? "text-rose-700" : "text-[#6B6560]"}`}>{errors.cvLink || (cv ? "This PDF will be sent with your application." : "PDF up to 4 MB, or a link that anyone can open.")}</p>
              </fieldset>
              {field("message", "Message (optional)", { wide: "all", rows: 2, maxLength: 1500 })}
              <input type="text" name="company_url" value={form.company_url} onChange={(e) => setForm({ ...form, company_url: e.target.value })} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            </div>
            <div className="shrink-0 border-t border-[#F0E9DF] px-4 sm:px-6 py-3">
              {state.error && <p role="alert" className="mb-2 text-sm text-rose-700">{state.error}</p>}
              <button disabled={state.busy} className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-md bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-semibold transition-colors disabled:opacity-60">{state.busy && <Loader2 size={16} className="animate-spin" />} {state.busy ? "Sending" : "Send application"}</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

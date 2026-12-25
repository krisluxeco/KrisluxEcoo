"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Eye, EyeOff, FileText, Loader2, Pause, Pencil, Play, Plus, Trash2, X } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, fmtDay, hasText, input, pageOf, td, useToast, useUrlFilters } from "@/components/admin/ui";
import { JOB_TYPES, isExpired } from "@/lib/careers";

const FILTERS = { q: "", status: "", page: "1" };
const EMPTY = { title: "", department: "", location: "", type: JOB_TYPES[0], experience: "", salary: "", openings: 1, description: "", requirements: "", lastDate: "", isActive: true, file: null };
const area = `${input} !h-auto w-full mt-1 py-2`;
const LABELS = { open: ["Open", "bg-emerald-100 text-emerald-900"], expired: ["Last date passed", "bg-amber-100 text-amber-900"], closed: ["Closed", "bg-gray-100 text-gray-700"] };
const statusOf = (v) => (!v.isActive ? "closed" : isExpired(v) ? "expired" : "open");

export default function AdminCareersPage() {
  const [f, set] = useUrlFilters(FILTERS);
  const [jobs, setJobs] = useState(null);
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [pageForm, setPageForm] = useState(null);
  const [state, setState] = useState({ busy: "", error: "" });
  const [toast, say] = useToast();

  const load = useCallback(() => api("/api/admin/vacancies").then(setJobs).catch((e) => say(e.message, true)), [say]);
  useEffect(() => {
    Promise.resolve().then(load);
    api("/api/admin/site-settings").then((d) => setSettings(d.settings)).catch((e) => say(e.message, true));
  }, [load, say]);

  const closeForm = useCallback(() => setForm(null), []);
  const closePageForm = useCallback(() => setPageForm(null), []);
  const open = (setter, value) => { setState({ busy: "", error: "" }); setter(value); };

  const act = async (fn, done) => {
    try {
      await fn();
      await load();
      say(done);
    } catch (e) {
      say(e.message, true);
    }
  };
  const run = async (busy, fn) => {
    setState({ busy, error: "" });
    try {
      await fn();
      setState({ busy: "", error: "" });
    } catch (e) {
      setState({ busy: "", error: e.message });
    }
  };

  const toggle = async () => {
    const showCareers = !settings.showCareers;
    setState({ busy: "toggle", error: "" });
    try {
      setSettings((await api("/api/admin/site-settings", "PUT", { showCareers })).settings);
      say(showCareers ? "Careers page is now visible" : "Careers page is now hidden");
    } catch (e) {
      say(e.message, true);
    } finally {
      setState({ busy: "", error: "" });
    }
  };
  const savePage = (e) => {
    e.preventDefault();
    run("save", async () => {
      setSettings((await api("/api/admin/site-settings", "PUT", { careers: pageForm })).settings);
      setPageForm(null);
      say("Email saved");
    });
  };
  const upload = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return setState({ busy: "", error: "The PDF must be smaller than 4 MB." });
    run("upload", async () => {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/vacancies/file", { method: "POST", body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "The PDF did not upload. Please try again.");
      setForm((old) => old && { ...old, file: d });
    });
  };
  const save = (e) => {
    e.preventDefault();
    run("save", async () => {
      await api(form._id ? `/api/admin/vacancies/${form._id}` : "/api/admin/vacancies", form._id ? "PUT" : "POST", form);
      setForm(null);
      await load();
      say(form._id ? "Vacancy saved" : "Vacancy added");
    });
  };
  const field = (key, label, props = {}) => (
    <label className="block font-medium">{label}<input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={`${input} w-full mt-1`} {...props} /></label>
  );

  const all = (jobs || []).filter((v) => hasText(f.q, v.title, v.department, v.location));
  const count = (s) => all.filter((v) => statusOf(v) === s).length;
  const rows = all.filter((v) => !f.status || statusOf(v) === f.status);
  const page = pageOf(rows, f);
  const shown = settings?.showCareers === true;

  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Careers" text="Vacancies and the careers page on your website."><button onClick={() => open(setForm, EMPTY)} className={btn.primary}><Plus size={15} /> Add vacancy</button></PageHead>

      {settings && (
        <section className="bg-white border border-[#E8DDD0] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-sm">{shown ? "Careers page is visible" : "Careers page is hidden"}</h2>
            <p className="text-sm text-[#6B6560]">{shown ? "Visitors can open it from the main menu and the footer." : "Visitors cannot see the page or its links. Vacancies stay saved here."}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {shown && <a href="/careers" target="_blank" rel="noopener noreferrer" className={btn.ghost}><ExternalLink size={15} /> View page</a>}
            <button onClick={() => open(setPageForm, { email: settings.careers?.email || "" })} className={btn.ghost}><Pencil size={15} /> Applications email</button>
            <button onClick={toggle} disabled={state.busy === "toggle"} className={shown ? btn.ghost : btn.primary}>{shown ? <><EyeOff size={15} /> Hide page</> : <><Eye size={15} /> Show page</>}</button>
          </div>
        </section>
      )}

      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", all.length], ["open", "Open", count("open")], ["expired", "Last date passed", count("expired")], ["closed", "Closed", count("closed")]]} />
      <FilterBar f={f} set={set} total={rows.length} search="Job title, department or location" />
      <DataTable cols={[["Job"], ["Type"], ["Openings"], ["Last date"], ["Status"], ["Actions", "right"]]} loading={!jobs} minWidth={820} empty="No vacancies here." footer={<Pager {...page} onPage={(n) => set({ page: n })} />}>
        {page.rows.map((v) => {
          const [label, tone] = LABELS[statusOf(v)];
          return (
            <tr key={v._id} className="hover:bg-[#FCFAF7]">
              <td className={td}><span className="font-semibold inline-flex items-center gap-1.5">{v.title}{v.file?.publicId && <FileText size={14} className="text-[#6B6560]" aria-label="Has a PDF" />}</span><span className="block text-xs text-[#6B6560]">{[v.department, v.location].filter(Boolean).join(", ")}</span></td>
              <td className={td}>{v.type}</td>
              <td className={`${td} tabular-nums`}>{v.openings}</td>
              <td className={td}>{v.lastDate ? fmtDay(v.lastDate) : "No last date"}</td>
              <td className={td}><span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${tone}`}>{label}</span></td>
              <td className={td}>
                <div className="flex justify-end gap-1.5">
                  <button onClick={() => open(setForm, { ...EMPTY, ...v })} className={btn.small}><Pencil size={14} /> Edit</button>
                  <button onClick={() => act(() => api(`/api/admin/vacancies/${v._id}`, "PATCH", { isActive: !v.isActive }), v.isActive ? "Vacancy closed" : "Vacancy opened")} className={btn.small}>{v.isActive ? <><Pause size={14} /> Close</> : <><Play size={14} /> Open</>}</button>
                  <button onClick={() => window.confirm(`Delete the vacancy "${v.title}"?`) && act(() => api(`/api/admin/vacancies/${v._id}`, "DELETE"), "Vacancy deleted")} className={btn.danger}><Trash2 size={14} /> Delete</button>
                </div>
              </td>
            </tr>
          );
        })}
      </DataTable>

      {form && (
        <Modal title={form._id ? "Edit vacancy" : "Add vacancy"} onClose={closeForm} wide>
          <form onSubmit={save} className="p-5 space-y-3 text-sm">
            {field("title", "Job title", { autoFocus: true, required: true, maxLength: 120 })}
            <div className="grid sm:grid-cols-2 gap-3">
              {field("department", "Department (optional)", { maxLength: 80 })}
              {field("location", "Location (optional)", { maxLength: 120, placeholder: "Begusarai, Bihar" })}
              <label className="block font-medium">Job type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={`${input} w-full mt-1`}>{JOB_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
              {field("openings", "Number of openings", { type: "number", min: 1, max: 999, required: true })}
              {field("experience", "Experience (optional)", { maxLength: 80, placeholder: "1 to 3 years" })}
              {field("salary", "Salary (optional)", { maxLength: 80, placeholder: "15,000 to 20,000 a month" })}
              {field("lastDate", "Last date to apply (optional)", { type: "date" })}
            </div>
            <label className="block font-medium">Job description<textarea required rows={5} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={area} /></label>
            <label className="block font-medium">Requirements (optional)<textarea rows={4} maxLength={5000} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} className={area} /></label>
            <div>
              <p className="font-medium mb-1">Job details PDF (optional, up to 4 MB)</p>
              {form.file?.publicId ? (
                <p className="flex items-center gap-2"><FileText size={15} className="text-[#4A6741] shrink-0" /> <span className="truncate">{form.file.name}</span> <button type="button" onClick={() => setForm({ ...form, file: null })} className={btn.danger}><X size={14} /> Remove</button></p>
              ) : state.busy === "upload" ? (
                <p role="status" className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> Uploading</p>
              ) : (
                <input type="file" accept="application/pdf,.pdf" onChange={upload} aria-label="Job details PDF" className="block w-full text-sm" />
              )}
            </div>
            <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-4 h-4 accent-[#4A6741]" /> Open for applications</label>
            {state.error && <p role="alert" className="text-rose-700">{state.error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={closeForm} className={btn.ghost}>Cancel</button><button disabled={Boolean(state.busy)} className={btn.primary}>{state.busy === "save" && <Loader2 size={15} className="animate-spin" />} {form._id ? "Save vacancy" : "Add vacancy"}</button></div>
          </form>
        </Modal>
      )}

      {pageForm && (
        <Modal title="Applications email" onClose={closePageForm}>
          <form onSubmit={savePage} className="p-5 space-y-3 text-sm">
            <label className="block font-medium">Email for applications<input autoFocus type="email" maxLength={120} value={pageForm.email} placeholder={settings.contactEmail} onChange={(e) => setPageForm({ ...pageForm, email: e.target.value })} className={`${input} w-full mt-1`} /></label>
            <p className="text-[#6B6560]">New job applications are sent here. Leave it empty to use your store contact email.</p>
            {state.error && <p role="alert" className="text-rose-700">{state.error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={closePageForm} className={btn.ghost}>Cancel</button><button disabled={Boolean(state.busy)} className={btn.primary}>{state.busy === "save" && <Loader2 size={15} className="animate-spin" />} Save email</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

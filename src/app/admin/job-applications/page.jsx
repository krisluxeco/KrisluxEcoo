"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileText, MessageCircle, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, PageHead, Pager, api, btn, downloadCsv, fmtDay, hasText, inPeriod, input, pageOf, td, useToast, useUrlFilters, whatsappUrl } from "@/components/admin/ui";
import { JOB_APPLICATION_LABELS } from "@/lib/jobApplication";

const FILTERS = { q: "", status: "", job: "", period: "", from: "", to: "", page: "1" };

const cvHref = (a) => (a.cvFile?.publicId ? `/api/admin/job-applications/${a._id}/file` : a.cvLink);

export default function AdminJobApplicationsPage() {
  const [f, set] = useUrlFilters(FILTERS);
  const [list, setList] = useState(null);
  const [toast, say] = useToast();

  const load = useCallback(() => api("/api/admin/job-applications").then(setList).catch((e) => say(e.message, true)), [say]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const act = async (fn, done) => {
    try {
      await fn();
      await load();
      say(done);
    } catch (e) {
      say(e.message, true);
    }
  };

  const titles = [...new Set((list || []).map((a) => a.jobTitle))].sort();
  const all = (list || []).filter((a) => hasText(f.q, a.name, a.email, a.mobile, a.city) && (!f.job || a.jobTitle === f.job) && inPeriod(a.createdAt, f));
  const rows = all.filter((a) => !f.status || a.status === f.status);
  const page = pageOf(rows, f);
  const save = () => downloadCsv("job-applications.csv", ["Date", "Job", "Name", "Mobile", "Email", "City", "Experience", "CV link", "Message", "Status"],
    rows.map((a) => [fmtDay(a.createdAt), a.jobTitle, a.name, a.mobile, a.email, a.city, a.experience, a.cvFile?.publicId ? new URL(cvHref(a), window.location.origin).href : a.cvLink, a.message, JOB_APPLICATION_LABELS[a.status]]));

  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Job Applications" text="People who applied from the careers page."><button onClick={save} disabled={!rows.length} className={btn.ghost}><Download size={15} /> Download list</button></PageHead>
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", all.length], ...Object.entries(JOB_APPLICATION_LABELS).map(([key, label]) => [key, label, all.filter((a) => a.status === key).length, key === "new"])]} />
      <FilterBar f={f} set={set} total={rows.length} search="Name, email, mobile or city" dates selects={[["job", "Job", [["", "All jobs"], ...titles.map((t) => [t, t])]]]} />
      <DataTable cols={[["Applicant"], ["Job"], ["Experience and message"], ["Applied"], ["Status"], ["Actions", "right"]]} loading={!list} minWidth={980} empty="No job applications here." footer={<Pager {...page} onPage={(n) => set({ page: n })} />}>
        {page.rows.map((a) => (
          <tr key={a._id} className="hover:bg-[#FCFAF7]">
            <td className={td}><span className="block font-semibold">{a.name}</span><a href={`mailto:${a.email}`} className="block text-xs text-[#4A6741] hover:underline">{a.email}</a><span className="block text-xs text-[#6B6560]">{[a.mobile, a.city].filter(Boolean).join(", ")}</span></td>
            <td className={td}>{a.jobTitle}</td>
            <td className={`${td} max-w-xs`}>{a.experience && <span className="block">{a.experience}</span>}{a.message && <details className="text-xs text-[#6B6560]"><summary className="cursor-pointer font-semibold text-[#4A6741]">Read message</summary><p className="mt-1 whitespace-pre-line break-words">{a.message}</p></details>}{!a.experience && !a.message && "-"}</td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(a.createdAt)}</td>
            <td className={td}>
              <select value={a.status} aria-label={`Status of ${a.name}`} onChange={(e) => act(() => api(`/api/admin/job-applications/${a._id}`, "PATCH", { status: e.target.value }), "Status saved")} className={input}>
                {Object.entries(JOB_APPLICATION_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </td>
            <td className={td}>
              <div className="flex justify-end gap-1.5">
                <a href={cvHref(a)} target="_blank" rel="noopener noreferrer" className={btn.act}><FileText size={14} /> Open CV</a>
                <a href={whatsappUrl(a.mobile, `Hello ${a.name}, this is KrisluxECO about your job application (${a.jobTitle}).`)} target="_blank" rel="noopener noreferrer" className={btn.small}><MessageCircle size={14} /> WhatsApp</a>
                <button onClick={() => window.confirm(`Delete the application from ${a.name}?`) && act(() => api(`/api/admin/job-applications/${a._id}`, "DELETE"), "Application deleted")} className={btn.danger}><Trash2 size={14} /> Delete</button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Eye, Mail, MessageCircle, Phone, RefreshCw, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, fmtDay, periodDates, td, useToast, useUrlFilters, whatsappUrl } from "@/components/admin/ui";

const LIMIT = 20;
const FILTERS = { q: "", status: "", source: "", period: "", from: "", to: "", sort: "newest", page: "1" };
const STATUS = { new: "New", contacted: "Contacted", qualified: "Interested", converted: "Won", lost: "Lost" };
const TONE = { new: "bg-amber-50 border-amber-300 text-amber-900", contacted: "bg-blue-50 border-blue-200 text-blue-900", qualified: "bg-purple-50 border-purple-200 text-purple-900", converted: "bg-emerald-50 border-emerald-200 text-emerald-900", lost: "bg-gray-50 border-gray-200 text-gray-700" };
const SOURCE = { indiamart: "IndiaMART", exportindia: "ExportIndia", website: "Website", other: "Other" };
// An older version of "Get new leads" saved example leads when IndiaMART was not connected.
const isSample = (l) => /_mock_/.test(l.externalLeadId || "");
const place = (l) => [l.city, l.state, l.country].filter(Boolean).join(", ");

export default function LeadsDashboardClient() {
  const [f, set] = useUrlFilters(FILTERS);
  const [data, setData] = useState(null);
  const [reload, setReload] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [openId, setOpenId] = useState("");
  const [toast, say] = useToast();
  const page = Math.max(1, parseInt(f.page, 10) || 1);
  const query = new URLSearchParams({ page, limit: LIMIT, q: f.q, status: f.status, source: f.source, sort: f.sort, ...periodDates(f) }).toString();

  useEffect(() => {
    let ignore = false;
    api(`/api/admin/leads?${query}`).then((d) => !ignore && setData(d)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [query, reload, say]);

  const sync = async () => {
    setSyncing(true);
    try {
      say((await api("/api/admin/leads/sync", "POST")).message);
      setReload((n) => n + 1);
    } catch (e) {
      say(e.message, true);
    } finally {
      setSyncing(false);
    }
  };
  const setStatus = async (lead, status) => {
    try {
      await api(`/api/admin/leads/${lead._id}`, "PATCH", { status });
      setReload((n) => n + 1);
      say(`${lead.buyerName}: ${STATUS[status]}`);
    } catch (e) {
      say(e.message, true);
    }
  };
  const remove = async (l) => {
    if (!window.confirm(`Delete the lead from ${l.buyerName}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/leads/${l._id}`, "DELETE");
      setOpenId("");
      setReload((n) => n + 1);
      say("Lead deleted");
    } catch (e) {
      say(e.message, true);
    }
  };

  const picker = (l) => (
    <select value={l.status} onChange={(e) => setStatus(l, e.target.value)} aria-label={`Status of ${l.buyerName}`} className={`h-8 px-2 rounded-lg border text-xs font-semibold ${TONE[l.status] || ""}`}>
      {Object.entries(STATUS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
  const contact = (l, words) => (
    <>
      {l.phone && <a href={whatsappUrl(l.phone, `Hello ${l.buyerName}, this is KrisluxECO about your enquiry${l.subject ? `: ${l.subject}` : ""}.`)} target="_blank" rel="noopener noreferrer" className={btn.act}><MessageCircle size={14} /> WhatsApp</a>}
      {l.phone && <a href={`tel:${l.phone}`} className={btn.small} aria-label={`Call ${l.buyerName}`} title="Call"><Phone size={14} /> {words && "Call"}</a>}
      {l.email && <a href={`mailto:${l.email}`} className={btn.small} aria-label={`Email ${l.buyerName}`} title="Email"><Mail size={14} /> {words && "Email"}</a>}
    </>
  );

  const counts = data?.counts || {};
  const total = data?.pagination?.total || 0;
  const open = data?.data.find((l) => l._id === openId);
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="B2B Leads" text="Enquiries from IndiaMART and other places. Contact them, then set the status.">
        <button onClick={sync} disabled={syncing} className={btn.primary}><RefreshCw size={15} className={syncing ? "animate-spin" : ""} /> Get new leads</button>
      </PageHead>
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", Object.values(counts).reduce((a, b) => a + b, 0)], ...Object.entries(STATUS).map(([k, label]) => [k, label, counts[k] || 0, k === "new"])]} />
      <FilterBar f={f} set={set} dates total={data ? total : undefined} search="Name, company, phone, email, city or subject"
        selects={[["source", "Source", [["", "All sources"], ...Object.entries(SOURCE)]]]} sort={[["newest", "Newest first"], ["oldest", "Oldest first"]]} />
      <DataTable cols={[["Buyer"], ["Enquiry"], ["Source"], ["Date"], ["Status"], ["Actions", "right"]]} loading={!data} minWidth={920} empty="No leads match these filters." footer={<Pager page={page} total={total} limit={LIMIT} onPage={(n) => set({ page: n })} />}>
        {(data?.data || []).map((l) => (
          <tr key={l._id} className="hover:bg-[#FCFAF7]">
            <td className={td}><p className="font-medium">{l.buyerName}{isSample(l) && <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-xs font-semibold">Example, not real</span>}</p><p className="text-xs text-[#6B6560]">{[l.companyName, place(l)].filter(Boolean).join(" · ")}</p></td>
            <td className={`${td} max-w-xs`}><p className="line-clamp-2">{l.subject || l.queryMessage || "-"}</p></td>
            <td className={td}>{SOURCE[l.source] || l.source}</td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(l.createdAt)}</td>
            <td className={td}>{picker(l)}</td>
            <td className={td}><div className="flex justify-end gap-1.5">{contact(l)}<button onClick={() => setOpenId(l._id)} className={btn.small} aria-label={`View ${l.buyerName}`} title="View"><Eye size={14} /></button><button onClick={() => remove(l)} className={btn.danger} aria-label={`Delete ${l.buyerName}`} title="Delete"><Trash2 size={14} /></button></div></td>
          </tr>
        ))}
      </DataTable>
      {open && (
        <Modal title={open.buyerName} onClose={() => setOpenId("")}>
          <div className="p-5 space-y-3 text-sm">
            <p>{[open.companyName, place(open)].filter(Boolean).join(" · ")}<span className="block text-[#6B6560]">{[open.phone, open.email].filter(Boolean).join(" · ")}</span></p>
            <div className="p-3 rounded-lg bg-[#FAF7F2]"><p className="font-semibold">{open.subject}</p><p className="whitespace-pre-wrap mt-1">{open.queryMessage || "No message."}</p></div>
            <div className="flex flex-wrap items-center gap-1.5">{contact(open, true)}<span className="ml-auto">{picker(open)}</span></div>
          </div>
        </Modal>
      )}
    </div>
  );
}

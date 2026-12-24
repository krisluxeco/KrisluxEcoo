"use client";

import { useEffect, useState } from "react";
import { Check, FileText, MessageCircle, Trash2, X } from "lucide-react";
import { Chips, DataTable, FilterBar, PageHead, Pager, api, btn, fmtDay, hasText, inPeriod, pageOf, td, useToast, useUrlFilters, whatsappUrl } from "@/components/admin/ui";

const FILTERS = { q: "", status: "", period: "", from: "", to: "", sort: "newest", page: "1" };
const TONE = { Pending: "bg-amber-100 text-amber-900", Approved: "bg-emerald-100 text-emerald-900", Rejected: "bg-rose-100 text-rose-900" };
const LABEL = { Pending: "To review", Approved: "Approved", Rejected: "Rejected" };

export default function AdminCatalogs() {
  const [f, set] = useUrlFilters(FILTERS);
  const [catalogs, setCatalogs] = useState(null);
  const [toast, say] = useToast();

  useEffect(() => {
    let ignore = false;
    api("/api/catalogs").then((d) => !ignore && setCatalogs(d.catalogs)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [say]);

  const setStatus = async (c, status) => {
    try {
      await api(`/api/catalogs/${c._id}`, "PUT", { status });
      setCatalogs((prev) => prev.map((x) => (x._id === c._id ? { ...x, status } : x)));
      say(`${c.organisationName}: ${LABEL[status].toLowerCase()}`);
    } catch (e) {
      say(e.message, true);
    }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete the catalogue from ${c.organisationName}? This cannot be undone.`)) return;
    try {
      await api(`/api/catalogs/${c._id}`, "DELETE");
      setCatalogs((prev) => prev.filter((x) => x._id !== c._id));
      say("Catalogue deleted");
    } catch (e) {
      say(e.message, true);
    }
  };

  const all = (catalogs || []).filter((c) => hasText(f.q, c.organisationName, c.ownerName, c.email, c.phone, c.location, c.productType, c.sustainableMaterial) && inPeriod(c.createdAt, f));
  const rows = all.filter((c) => !f.status || c.status === f.status);
  if (f.sort === "oldest") rows.reverse();
  if (f.sort === "name") rows.sort((a, b) => a.organisationName.localeCompare(b.organisationName));
  const p = pageOf(rows, f);
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Older Catalogues" text="PDFs sent before partner applications started. New ones arrive in Partner Applications." />
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", all.length], ...Object.keys(LABEL).map((k) => [k, LABEL[k], all.filter((c) => c.status === k).length, k === "Pending"])]} />
      <FilterBar f={f} set={set} dates total={rows.length} search="Company, owner, place, product or phone" sort={[["newest", "Newest first"], ["oldest", "Oldest first"], ["name", "Company A to Z"]]} />
      <DataTable cols={[["Company"], ["Makes"], ["Status"], ["Sent"], ["Actions", "right"]]} loading={!catalogs} minWidth={920} empty="No catalogues match these filters." footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((c) => (
          <tr key={c._id} className="hover:bg-[#FCFAF7]">
            <td className={td}><p className="font-medium">{c.organisationName}</p><p className="text-xs text-[#6B6560]">{[c.ownerName, c.location].filter(Boolean).join(" · ")}</p><p className="text-xs text-[#6B6560]">{[c.phone, c.email].filter(Boolean).join(" · ")}</p></td>
            <td className={td}><p>{[c.productType, c.sustainableMaterial].filter(Boolean).join(" · ") || "-"}</p><p className="text-xs text-[#6B6560]">{[c.moq && `Minimum order ${c.moq}`, c.collaborationModel].filter(Boolean).join(" · ")}</p></td>
            <td className={td}><span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${TONE[c.status]}`}>{LABEL[c.status] || c.status}</span></td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(c.createdAt)}</td>
            <td className={td}>
              <div className="flex justify-end gap-1.5">
                {/^https:\/\//.test(c.pdfUrl || "") && <a href={c.pdfUrl} target="_blank" rel="noopener noreferrer" className={btn.small}><FileText size={14} /> Open PDF</a>}
                {c.status !== "Approved" && <button onClick={() => setStatus(c, "Approved")} className={btn.act}><Check size={14} /> Approve</button>}
                {c.status !== "Rejected" && <button onClick={() => setStatus(c, "Rejected")} className={btn.danger}><X size={14} /> Reject</button>}
                <a href={whatsappUrl(c.phone, `Hello ${c.ownerName}, this is KrisluxECO about the catalogue you sent for ${c.organisationName}.`)} target="_blank" rel="noopener noreferrer" className={btn.small} aria-label={`WhatsApp ${c.organisationName}`} title="WhatsApp"><MessageCircle size={14} className="text-[#1f7a43]" /></a>
                <button onClick={() => remove(c)} className={btn.danger} aria-label={`Delete ${c.organisationName}`} title="Delete"><Trash2 size={14} /></button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}

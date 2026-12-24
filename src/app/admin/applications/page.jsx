"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Link2, Loader2, MessageCircle, RefreshCw, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, fmtDay, hasText, inPeriod, input, pageOf, td, useToast, useUrlFilters, whatsappUrl } from "@/components/admin/ui";
import InviteResult from "@/components/admin/InviteResult";
import { APPLICATION_LABELS, APPLICATION_STATUSES, NEXT_STATUSES, NOTE_REQUIRED, PARTNER_TYPES } from "@/lib/partnerApplication";
import { ROLE_LABELS } from "@/lib/roles";

const FILTERS = { q: "", status: "", type: "", period: "", from: "", to: "", sort: "newest", page: "1" };
const TONE = {
  applied: "bg-amber-100 text-amber-900",
  shortlisted: "bg-sky-100 text-sky-900",
  sample_testing: "bg-sky-100 text-sky-900",
  passed: "bg-amber-100 text-amber-900",
  invited: "bg-sky-100 text-sky-900",
  approved: "bg-emerald-100 text-emerald-900",
  rejected: "bg-rose-100 text-rose-900",
};
const ACTION = { shortlisted: "Shortlist", sample_testing: "Samples received", passed: "Samples passed", rejected: "Reject", applied: "Reopen" };
const ASK = {
  shortlisted: ["Which samples should they send, and where?", "For example: 2 pieces of each basket, courier to our QC address ..."],
  rejected: ["Why are you rejecting this application?", "This is emailed to the partner"],
};
const Badge = ({ status }) => <span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${TONE[status]}`}>{APPLICATION_LABELS[status]}</span>;

export default function AdminApplications() {
  const [f, set] = useUrlFilters(FILTERS);
  const [items, setItems] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [toast, say] = useToast();

  const load = useCallback(() => api("/api/admin/applications").then((d) => setItems(d.applications)).catch((e) => say(e.message, true)), [say]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const remove = async (a) => {
    if (!window.confirm(`Delete the application from ${a.organisationName}? Its catalogue file is deleted too. This cannot be undone.`)) return;
    try {
      await api(`/api/admin/applications?id=${a._id}`, "DELETE");
      setOpenId(null);
      setItems((prev) => prev.filter((x) => x._id !== a._id));
      say("Application deleted");
    } catch (e) {
      say(e.message, true);
    }
  };

  const all = (items || []).filter((a) => hasText(f.q, a.reference, a.organisationName, a.contactPerson, a.email, a.mobile, a.district, a.state, ...a.fibres) && (!f.type || a.partnerType === f.type) && inPeriod(a.createdAt, f));
  const rows = all.filter((a) => !f.status || a.status === f.status);
  if (f.sort === "oldest") rows.reverse();
  if (f.sort === "name") rows.sort((a, b) => a.organisationName.localeCompare(b.organisationName));
  const p = pageOf(rows, f);
  const open = items?.find((a) => a._id === openId);

  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Partner Applications" text="Screen, test samples, then send the private KYC invite.">
        <button onClick={load} className={btn.ghost} aria-label="Refresh"><RefreshCw size={16} /></button>
      </PageHead>
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", all.length], ...APPLICATION_STATUSES.map((k) => [k, APPLICATION_LABELS[k], all.filter((a) => a.status === k).length, ["applied", "passed"].includes(k)])]} />
      <FilterBar f={f} set={set} dates total={rows.length} search="Name, phone, place, material or reference"
        selects={[["type", "Partner type", [["", "All partner types"], ...PARTNER_TYPES.map(([k, label]) => [k, label])]]]}
        sort={[["newest", "Newest first"], ["oldest", "Waiting longest"], ["name", "Name A to Z"]]} />
      <DataTable cols={[["Applicant"], ["Type"], ["Makes"], ["Stage"], ["Applied"], ["Actions", "right"]]} loading={!items} minWidth={900} empty="No applications match these filters." footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((a) => (
          <tr key={a._id} className="hover:bg-[#FCFAF7]">
            <td className={td}><p className="font-medium">{a.organisationName}</p><p className="text-xs text-[#6B6560]">{a.contactPerson} · {a.district}, {a.state}</p><p className="text-xs text-[#6B6560] font-mono">{a.reference}</p></td>
            <td className={td}><p>{ROLE_LABELS[a.partnerType]}</p><p className="text-xs text-[#6B6560]">{a.entityType}</p></td>
            <td className={td}><p>{a.fibres.join(", ")}</p><p className="text-xs text-[#6B6560]">{a.monthlyCapacity.toLocaleString("en-IN")} units a month</p></td>
            <td className={td}><Badge status={a.status} /></td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(a.createdAt)}</td>
            <td className={td}><div className="flex justify-end gap-1.5"><button onClick={() => setOpenId(a._id)} className={["applied", "passed"].includes(a.status) ? btn.act : btn.small}>{a.status === "applied" ? "Review" : a.status === "passed" ? "Send KYC invite" : "Open"}</button><a href={whatsappUrl(a.mobile, `Hello ${a.contactPerson}, this is KrisluxECO about your application ${a.reference}.`)} target="_blank" rel="noopener noreferrer" className={btn.small} aria-label={`WhatsApp ${a.organisationName}`} title="WhatsApp"><MessageCircle size={14} className="text-[#1f7a43]" /></a>{!["invited", "approved"].includes(a.status) && <button onClick={() => remove(a)} className={btn.danger} aria-label={`Delete ${a.organisationName}`} title="Delete"><Trash2 size={14} /></button>}</div></td>
          </tr>
        ))}
      </DataTable>
      {open && <Details key={open._id} a={open} onClose={() => setOpenId(null)} onSaved={(x) => setItems((prev) => prev.map((i) => (i._id === x._id ? x : i)))} />}
    </div>
  );
}

function Details({ a, onClose, onSaved }) {
  const [asking, setAsking] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState(a.email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invite, setInvite] = useState(null);

  const send = async (body) => {
    setBusy(true);
    setError("");
    setNotice("");
    setInvite(null);
    try {
      const d = await api("/api/admin/applications", "PATCH", { id: a._id, ...body });
      onSaved(d.application);
      setAsking("");
      setNote("");
      if (d.inviteUrl) setInvite({ ...d, email: body.email });
      else setNotice(d.emailed === null ? "Saved." : d.emailed ? "Saved. The partner has been emailed." : "Saved, but the email could not be sent. Please tell the partner directly.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const move = (status) => (NOTE_REQUIRED.includes(status) ? setAsking(status) : send({ action: "move", status }));

  const facts = [
    ["Reference", a.reference], ["Type", `${ROLE_LABELS[a.partnerType]}, ${a.entityType}`], ["Contact", a.contactPerson], ["Mobile", a.mobile], ["Email", a.email],
    ["Place", `${a.district}, ${a.state}`], ["Materials", a.fibres.join(", ")], ["Products", a.categories.join(", ")], ["Monthly capacity", `${a.monthlyCapacity.toLocaleString("en-IN")} units`],
    ["Minimum order", `${a.moq.toLocaleString("en-IN")} units`], ["Can send samples", a.canSample ? `Yes, ${a.dispatchTime.toLowerCase()}` : "No"],
  ];
  const canInvite = ["passed", "invited"].includes(a.status);
  return (
    <Modal title={a.organisationName} onClose={onClose} wide>
      <div className="p-5 space-y-5 text-sm">
        <p><Badge status={a.status} /></p>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
          {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-[#6B6560]">{k}</dt><dd className="font-medium break-words">{v}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-2">
          {a.catalogueFile && <a href={`/api/admin/applications/file?id=${a._id}`} target="_blank" rel="noopener noreferrer" className={btn.ghost}><FileText size={15} /> Open catalogue</a>}
          {a.catalogueLink && <a href={a.catalogueLink} target="_blank" rel="noopener noreferrer" className={btn.ghost}><Link2 size={15} /> Catalogue link</a>}
          {a.website && <a href={a.website} target="_blank" rel="noopener noreferrer" className={btn.ghost}><Link2 size={15} /> Website</a>}
          <a href={whatsappUrl(a.mobile, `Hello ${a.contactPerson}, this is KrisluxECO about your application ${a.reference}.`)} target="_blank" rel="noopener noreferrer" className={btn.ghost}><MessageCircle size={15} className="text-[#1f7a43]" /> WhatsApp</a>
        </div>

        <section>
          <h3 className="font-semibold mb-1">Record</h3>
          <ol className="divide-y divide-[#F0E9DF] border-y border-[#F0E9DF]">
            {[...a.log].reverse().map((e, i) => (
              <li key={i} className="py-2"><p><strong>{e.status === "applied" && i === a.log.length - 1 ? "Applied" : APPLICATION_LABELS[e.status]}</strong> by {e.by}, {fmtDay(e.at)}</p>{e.note && <p className="text-[#6B6560] whitespace-pre-line break-words">{e.note}</p>}</li>
            ))}
          </ol>
        </section>

        {notice && <p role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">{notice}</p>}
        {invite && <InviteResult {...invite} />}
        {error && <p role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}

        {asking ? (
          <div className="space-y-2">
            <label className="block font-medium space-y-1.5"><span>{ASK[asking][0]}</span>
              <textarea autoFocus rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={ASK[asking][1]} className="w-full border border-[#E8DDD0] rounded-lg p-2.5 font-normal" />
            </label>
            <div className="flex gap-2">
              <button onClick={() => setAsking("")} className={btn.ghost}>Cancel</button>
              <button disabled={busy || !note.trim()} onClick={() => send({ action: "move", status: asking, note })} className={btn.primary}>{busy && <Loader2 size={15} className="animate-spin" />} {ACTION[asking]} and send email</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {canInvite && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex-1 min-w-[220px] font-medium space-y-1"><span>Send the KYC invite to</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} w-full font-normal`} /></label>
                <button disabled={busy} onClick={() => send({ action: "invite", email })} className={btn.primary}>{busy && <Loader2 size={15} className="animate-spin" />} {a.status === "invited" ? "Send invite again" : "Send KYC invite"}</button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {NEXT_STATUSES[a.status].map((s) => (
                <button key={s} disabled={busy} onClick={() => move(s)} className={s === "rejected" ? `${btn.ghost} !text-rose-700 !border-rose-200` : btn.primary}>{ACTION[s]}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

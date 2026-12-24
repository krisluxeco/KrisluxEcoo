"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, MessageCircle, RefreshCw, Send, Trash2, X } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, input, hasText, inPeriod, pageOf, td, useUrlFilters, whatsappUrl } from "@/components/admin/ui";
import InviteResult from "@/components/admin/InviteResult";
import { DOC_KINDS } from "@/lib/kycValidation";
import { PARTNER_ROLES, ROLE_LABELS } from "@/lib/roles";

const TABS = [
  ["review", "To review"],
  ["approved", "Approved"],
  ["rejected", "Sent back"],
  ["suspended", "Suspended"],
  ["not_submitted", "Not submitted"],
];
const FILTERS = { state: "review", q: "", role: "", period: "", from: "", to: "", sort: "newest", page: "1" };
const TONE = {
  review: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-rose-50 text-rose-800 border-rose-200",
  suspended: "bg-rose-50 text-rose-800 border-rose-200",
  not_submitted: "bg-gray-50 text-gray-700 border-gray-200",
};
const nameOf = (u) => u.companyName || u.workshopDetails?.workshopName || `${u.firstName} ${u.lastName}`;
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-");

export default function AdminKycPage() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [f, set] = useUrlFilters(FILTERS);
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState("");
  const [inviting, setInviting] = useState(null); // {} for a new partner, or the invited account

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/kyc", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || d.message);
      setUsers(d.users);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load accounts.");
    }
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const remove = async (u) => {
    if (!window.confirm(`Delete the account of ${nameOf(u)} (${u.email})? Their KYC documents are deleted too. This cannot be undone.`)) return;
    setNotice("");
    setError("");
    try {
      await api(`/api/admin/customers/${u._id}`, "DELETE");
      setUsers((prev) => prev.filter((x) => x._id !== u._id));
      setNotice(`${nameOf(u)} deleted.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const found = (users || []).filter(
    (u) => hasText(f.q, nameOf(u), u.firstName, u.lastName, u.email, u.mobile, u.maskedCode, u.kycDocs?.gstin) && (!f.role || u.role === f.role) && inPeriod(u.kycDocs?.submittedAt || u.createdAt, f)
  );
  const counts = {};
  found.forEach((u) => (counts[u.state] = (counts[u.state] || 0) + 1));
  const rows = found.filter((u) => f.state === "all" || u.state === f.state);
  if (f.sort === "oldest") rows.reverse();
  if (f.sort === "name") rows.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const p = pageOf(rows, f);
  const open = users?.find((u) => u._id === openId);

  return (
    <div className="w-full space-y-3 text-[#1C1C1A]">
      <PageHead title="KYC Approvals" text="Partners cannot see orders, payments or shipments until you approve them.">
        <button onClick={load} className={btn.ghost} aria-label="Refresh"><RefreshCw size={16} /></button>
        <button onClick={() => setInviting({})} className={btn.primary}><Send size={15} /> Invite logistics partner</button>
      </PageHead>

      {notice && <p role="status" className="text-sm p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">{notice} {notice.includes("approved as") && <a href="/admin/production" className="font-semibold underline">Give them an order</a>}</p>}
      {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}

      <Chips value={f.state} onChange={(state) => set({ state })} items={[["all", "All", found.length], ...TABS.map(([key, label]) => [key, label, counts[key] || 0, key === "review"])]} />
      <FilterBar f={f} set={set} dates total={rows.length} search="Name, email, phone, GSTIN or partner code"
        selects={[["role", "Partner type", [["", "All partner types"], ...PARTNER_ROLES.map((r) => [r, ROLE_LABELS[r]])]]]}
        sort={[["newest", "Newest first"], ["oldest", "Waiting longest"], ["name", "Name A to Z"]]} />

      <DataTable cols={[["Partner"], ["Type"], ["Partner code"], ["Submitted"], ["Status"], ["Actions", "right"]]} loading={!users && !error} minWidth={860} empty={f.state === "review" ? "Nothing to review." : "No partners match these filters."} footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((u) => (
          <tr key={u._id} className="hover:bg-[#FCFAF7]">
            <td className={td}><p className="font-medium">{nameOf(u)}</p><p className="text-xs text-[#6B6560]">{[u.email, u.mobile].filter(Boolean).join(" · ")}</p></td>
            <td className={td}>{ROLE_LABELS[u.role]}</td>
            <td className={`${td} font-mono`}>{u.maskedCode || "-"}</td>
            <td className={`${td} whitespace-nowrap`}>{u.kycDocs?.submittedAt ? fmt(u.kycDocs.submittedAt) : "-"}</td>
            <td className={td}><span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${TONE[u.state]}`}>{TABS.find((t) => t[0] === u.state)?.[1]}</span>{u.invited && <span className="block text-xs text-[#6B6560] mt-0.5">Invite not accepted yet</span>}{u.missing?.length > 0 && <span className="block text-xs text-amber-800 mt-0.5">{u.missing.length} document{u.missing.length > 1 ? "s" : ""} missing</span>}</td>
            <td className={td}>
              <div className="flex justify-end gap-1.5">
                {u.invited && u.role === "3pl" && <button onClick={() => setInviting(u)} className={btn.small}><Send size={14} /> Send invite again</button>}
                {u.mobile && !u.invited && <a href={whatsappUrl(u.mobile, u.state === "approved" ? `Hello ${u.firstName}, this is KrisluxECO.` : `Hello ${u.firstName}, please complete your KrisluxECO business KYC here: ${window.location.origin}/onboarding/kyc`)} target="_blank" rel="noopener noreferrer" className={btn.small}><MessageCircle size={14} className="text-[#1f7a43]" /> {["rejected", "not_submitted"].includes(u.state) ? "Remind" : "WhatsApp"}</a>}
                <button onClick={() => { setOpenId(u._id); setNotice(""); }} className={u.state === "review" ? btn.act : btn.small}>{u.state === "review" ? "Review and approve" : "View"}</button>
                <button onClick={() => remove(u)} className={btn.danger} aria-label={`Delete ${nameOf(u)}`} title="Delete"><Trash2 size={14} /></button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      {inviting && <InviteModal account={inviting} onClose={() => setInviting(null)} onSent={load} />}
      {open && (
        <ReviewPanel key={open._id} user={open} onClose={() => setOpenId(null)}
          onDone={(updated, msg) => { setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u))); setOpenId(null); setNotice(msg); }} />
      )}
    </div>
  );
}

/** Logistics partners cannot sign up on the website. */
function InviteModal({ account, onClose, onSent }) {
  const again = Boolean(account._id);
  const [form, setForm] = useState({ companyName: account.companyName || "", firstName: account.firstName || "", lastName: account.lastName || "", email: account.email || "", mobile: account.mobile || "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setSent(await api("/api/admin/partner-invite", "POST", form));
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const field = (key, label, props = {}) => (
    <label className="block text-sm font-medium space-y-1"><span>{label}</span><input {...props} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={`${input} w-full font-normal read-only:bg-[#FAF7F2]`} /></label>
  );
  return (
    <Modal title={again ? "Send the invite again" : "Invite a logistics partner"} onClose={onClose}>
      {sent ? (
        <div className="p-5 space-y-3 text-sm">
          <InviteResult {...sent} email={form.email} />
          <button onClick={onClose} className={btn.primary}>Done</button>
        </div>
      ) : (
        <form onSubmit={submit} className="p-5 space-y-3">
          <p className="text-sm text-[#6B6560]">They get a private link to set a password and complete the logistics KYC.</p>
          {field("companyName", "Company name", { required: true })}
          <div className="grid sm:grid-cols-2 gap-3">{field("firstName", "First name", { required: true })}{field("lastName", "Last name")}</div>
          {field("email", "Email", { type: "email", required: true, readOnly: again })}
          {field("mobile", "Mobile", { type: "tel" })}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button disabled={busy} className={btn.primary}>{busy && <Loader2 size={15} className="animate-spin" />} Send invite</button>
        </form>
      )}
    </Modal>
  );
}

function ReviewPanel({ user, onClose, onDone }) {
  const [role, setRole] = useState(user.role === "user" ? "buyer" : user.role);
  const [asking, setAsking] = useState(""); // REJECTED | SUSPENDED
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const k = user.kycDocs || {};

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const decide = async (kycStatus) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/kyc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user._id, kycStatus, rejectionReason: reason, ...(kycStatus === "APPROVED" ? { role } : {}) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || d.message);
      const what = { APPROVED: `approved as ${d.user.maskedCode}`, REJECTED: "sent back for changes", SUSPENDED: "suspended" }[kycStatus];
      onDone(d.user, `${nameOf(d.user)} ${what}. ${d.emailed ? "They have been emailed." : "The email could not be sent, so please tell them directly."}`);
    } catch (err) {
      setError(err.message || "Could not save. Please try again.");
      setBusy(false);
    }
  };

  const facts = [
    ["Contact", `${user.firstName} ${user.lastName}`], ["Account email", user.email], ["Business email", k.email], ["Mobile", user.mobile], ["Country", k.country], ["GSTIN / tax ID", k.gstin], ["PAN", k.pan], ["IEC", k.iecCode],
    ["Partner code", user.maskedCode], ["Trust score", user.state === "approved" ? `${user.trustScore ?? 100} of 100` : ""], ["Address", k.address],
    ["Bank account", k.bank?.accountNumber && `${k.bank.accountName}, ${k.bank.accountNumber}, IFSC ${k.bank.ifsc}`],
  ].filter(([, v]) => v);

  return (
    <div className="fixed inset-0 z-[70] bg-black/40 flex justify-end" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`KYC for ${nameOf(user)}`} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white h-full overflow-y-auto flex flex-col" data-lenis-prevent>
        <header className="sticky top-0 bg-white border-b border-[#F0E9DF] px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-lg">{nameOf(user)}</h2>
            <span className={`inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full border ${TONE[user.state]}`}>{TABS.find((t) => t[0] === user.state)[1]}</span>
          </div>
          <button onClick={onClose} className="p-1.5" aria-label="Close"><X size={18} /></button>
        </header>

        <div className="p-5 space-y-6 flex-1">
          {k.rejectionReason && user.state !== "approved" && <p className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">Reason sent: {k.rejectionReason}</p>}
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="contents"><dt className="text-[#6B6560]">{label}</dt><dd className="font-medium break-words">{value}</dd></div>
            ))}
          </dl>

          <section className="space-y-2">
            <h3 className="font-semibold text-sm">Documents</h3>
            {(k.files || []).length === 0 && <p className="text-sm text-[#6B6560]">Nothing uploaded yet.</p>}
            {(k.files || []).map((f) => (
              <a key={f.kind} href={`/api/admin/kyc/documents?userId=${user._id}&kind=${f.kind}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 p-3 border border-[#E8DDD0] rounded-lg text-sm hover:bg-[#FAF7F2]">
                <span className="min-w-0"><span className="block font-medium">{DOC_KINDS[f.kind] || f.kind}</span><span className="block text-xs text-[#6B6560] truncate">{f.name}</span></span>
                <ExternalLink size={15} className="text-[#4A6741] shrink-0" />
              </a>
            ))}
            {user.missing?.length > 0 && <p className="text-sm text-amber-800 flex gap-2"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> Missing: {user.missing.join(", ")}</p>}
          </section>

          {user.kycLog?.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-semibold text-sm">Record</h3>
              <ol className="text-sm divide-y divide-[#F0E9DF] border-y border-[#F0E9DF]">
                {[...user.kycLog].reverse().map((e, i) => (
                  <li key={i} className="py-2">
                    <p><strong>{{ SUBMITTED: "Submitted", APPROVED: "Approved", REJECTED: "Sent back", SUSPENDED: "Suspended" }[e.action]}</strong> by {e.by}</p>
                    <p className="text-[#6B6560]">{new Date(e.at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}{e.reason && `. ${e.reason}`}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {user.state === "review" && (
            <p className="text-sm text-[#6B6560] bg-[#FAF7F2] rounded-lg p-3">
              GSTIN format, check digit and PAN match are checked automatically. Confirm the business is active on the{" "}
              <a href="https://services.gst.gov.in/services/searchtp" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#4A6741] underline">GST portal</a> before approving.
            </p>
          )}
        </div>

        <footer className="sticky bottom-0 bg-white border-t border-[#F0E9DF] p-5 space-y-3">
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {asking ? (
            <>
              <label className="block text-sm font-medium space-y-1.5">
                <span>{asking === "REJECTED" ? "What should they fix?" : "Why are you suspending this account?"}</span>
                <textarea autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full border border-[#E8DDD0] rounded-lg p-2.5 text-sm font-normal" placeholder="This is emailed to the partner" />
              </label>
              <div className="flex gap-2">
                <button onClick={() => setAsking("")} className="px-4 py-2.5 text-sm font-medium border border-[#E8DDD0] rounded-lg">Cancel</button>
                <button disabled={busy || !reason.trim()} onClick={() => decide(asking)} className="flex-1 px-4 py-2.5 text-sm font-semibold bg-rose-700 text-white rounded-lg disabled:opacity-50">{asking === "REJECTED" ? "Send back" : "Suspend account"}</button>
              </div>
            </>
          ) : (
            <>
              {["review", "suspended", "rejected"].includes(user.state) && k.submittedAt && (
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#6B6560]">Approve as</span>
                  <select value={role} onChange={(e) => setRole(e.target.value)} className="border border-[#E8DDD0] rounded-lg px-3 py-2">
                    {PARTNER_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                </label>
              )}
              <div className="flex gap-2">
                {user.state !== "suspended" && <button onClick={() => setAsking("SUSPENDED")} className="px-4 py-2.5 text-sm font-medium text-rose-700 border border-rose-200 rounded-lg">Suspend</button>}
                {user.state === "review" && <button onClick={() => setAsking("REJECTED")} className="px-4 py-2.5 text-sm font-medium border border-[#E8DDD0] rounded-lg">Send back</button>}
                {["review", "suspended", "rejected"].includes(user.state) && k.submittedAt && (
                  <button disabled={busy || user.missing?.length > 0} onClick={() => decide("APPROVED")} className="flex-1 px-4 py-2.5 text-sm font-semibold bg-[#4A6741] text-white rounded-lg disabled:opacity-50 inline-flex justify-center items-center gap-2">
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} {user.state === "suspended" ? "Restore access" : "Approve"}
                  </button>
                )}
              </div>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

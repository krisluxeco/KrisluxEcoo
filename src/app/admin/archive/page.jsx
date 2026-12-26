"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, fmtDay, hasText, inPeriod, pageOf, td, useToast, useUrlFilters } from "@/components/admin/ui";
import { downloadOrderZip } from "@/lib/orderZip";

const FILTERS = { state: "all", q: "", period: "", from: "", to: "", sort: "newest", page: "1" };
const stateOf = (o) => (o.deletedAt && !o.files ? "deleted" : o.downloadedAt ? "downloaded" : "new");
const LABEL = { new: "Not downloaded", downloaded: "Downloaded", deleted: "Files deleted" };
const TONE = { new: "bg-amber-50 text-amber-800 border-amber-200", downloaded: "bg-emerald-50 text-emerald-800 border-emerald-200", deleted: "bg-gray-50 text-gray-700 border-gray-200" };

export default function CompletedOrdersPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [f, set] = useUrlFilters(FILTERS);
  const [work, setWork] = useState(null); // { id, text } while a ZIP is being made
  const [removing, setRemoving] = useState(null);
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    try {
      setData(await api("/api/admin/archive"));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const download = async (o) => {
    setWork({ id: o._id, text: "Starting" });
    try {
      const missing = await downloadOrderZip(o._id, (done, total) => setWork({ id: o._id, text: `${done} of ${total}` }));
      say(missing ? `Downloaded. ${missing} files were already missing from storage. They are listed in the ZIP.` : `${o.code}.zip downloaded.`);
      await load();
    } catch (err) {
      say(err.message, true);
    } finally {
      setWork(null);
    }
  };

  const found = (data?.orders || []).filter((o) => hasText(f.q, o.code, o.customer, o.contact, o.items, o.invoiceNumber) && inPeriod(o.completedAt, f));
  const count = (s) => found.filter((o) => stateOf(o) === s).length;
  const rows = found.filter((o) => f.state === "all" || stateOf(o) === f.state);
  if (f.sort === "oldest") rows.reverse();
  const p = pageOf(rows, f);

  return (
    <div className="w-full space-y-3 text-[#1C1C1A]">
      {toast}
      <PageHead title="Completed Orders" text="Download everything about a finished order, keep it safe, then delete its photos and videos to free up space.">
        <button onClick={load} className={btn.ghost} aria-label="Refresh"><RefreshCw size={16} /></button>
      </PageHead>
      {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
      {data?.waitingForPayment > 0 && <p className="text-sm p-3 rounded-lg bg-[#FAF7F2] border border-[#E8DDD0] text-[#6B6560]">{data.waitingForPayment} delivered {data.waitingForPayment === 1 ? "order is" : "orders are"} not shown yet because a payment to the manufacturer is still open.</p>}

      <Chips value={f.state} onChange={(state) => set({ state })} items={[["all", "All", found.length], ...Object.entries(LABEL).map(([k, label]) => [k, label, count(k)])]} />
      <FilterBar f={f} set={set} dates total={rows.length} search="Order, customer, product or invoice" sort={[["newest", "Newest first"], ["oldest", "Oldest first"]]} />

      <DataTable cols={[["Order"], ["Customer"], ["Completed"], ["Photos and videos"], ["Status"], ["Actions", "right"]]} loading={!data && !error} minWidth={900} empty="No completed orders here yet." footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((o) => {
          const s = stateOf(o);
          const busy = work?.id === o._id;
          return (
            <tr key={o._id} className="hover:bg-[#FCFAF7]">
              <td className={td}><p className="font-mono font-medium">{o.code}</p><p className="text-xs text-[#6B6560] max-w-xs truncate" title={o.items}>{o.items}</p></td>
              <td className={td}><p>{o.customer}</p><p className="text-xs text-[#6B6560]">{o.contact}</p></td>
              <td className={`${td} whitespace-nowrap`}>{fmtDay(o.completedAt)}</td>
              <td className={`${td} tabular-nums`}>{o.files || (o.deletedFiles ? `${o.deletedFiles} deleted` : "None")}</td>
              <td className={td}><span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${TONE[s]}`}>{LABEL[s]}</span>{(o.deletedAt || o.downloadedAt) && <span className="block text-xs text-[#6B6560] mt-0.5">{fmtDay(s === "deleted" ? o.deletedAt : o.downloadedAt)}</span>}</td>
              <td className={td}>
                <div className="flex justify-end gap-1.5">
                  <button disabled={!!work} onClick={() => download(o)} className={s === "new" ? btn.act : btn.small}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} {busy ? work.text : s === "deleted" ? "Download documents" : "Download ZIP"}</button>
                  {o.files > 0 && <button disabled={!!work || !o.downloadedAt} title={o.downloadedAt ? undefined : "Download the ZIP first"} onClick={() => setRemoving(o)} className={btn.danger}><Trash2 size={14} /> Delete files</button>}
                </div>
              </td>
            </tr>
          );
        })}
      </DataTable>

      {removing && <DeleteModal order={removing} onClose={() => setRemoving(null)} onDone={(text) => { setRemoving(null); say(text); load(); }} />}
    </div>
  );
}

function DeleteModal({ order: o, onClose, onDone }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      onDone((await api(`/api/admin/archive/${o._id}`, "DELETE")).message);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <Modal title={`Delete files of ${o.code}`} onClose={busy ? () => {} : onClose}>
      <div className="p-5 space-y-4 text-sm">
        <p><strong>{o.files} photos and videos</strong> will be deleted from storage. This cannot be undone.</p>
        <p className="text-[#6B6560]">The order, customer, payments, history and invoice are kept. The customer&apos;s tracking page will say that the photos are archived.</p>
        <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#4A6741]" /> <span>I opened the ZIP downloaded on {fmtDay(o.downloadedAt)}, checked it and saved it somewhere safe.</span></label>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className={btn.ghost}>Cancel</button>
          <button type="button" disabled={busy || !sure} onClick={remove} className={`${btn.danger} !h-9`}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete files</button>
        </div>
      </div>
    </Modal>
  );
}

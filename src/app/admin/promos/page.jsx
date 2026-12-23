"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Loader2, Pause, Play, Plus, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, Modal, PageHead, Pager, api, btn, fmtDay, hasText, input, pageOf, td, useToast, useUrlFilters } from "@/components/admin/ui";

const FILTERS = { q: "", status: "", sort: "newest", page: "1" };
const EMPTY = { code: "", discountPercentage: "" };

export default function AdminPromosPage() {
  const [f, set] = useUrlFilters(FILTERS);
  const [promos, setPromos] = useState(null);
  const [form, setForm] = useState(null);
  const [state, setState] = useState({ busy: false, error: "" });
  const [toast, say] = useToast();

  const load = useCallback(() => api("/api/admin/promos").then(setPromos).catch((e) => say(e.message, true)), [say]);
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
  const create = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: "" });
    try {
      await api("/api/admin/promos", "POST", { code: form.code.trim(), discountPercentage: Number(form.discountPercentage) });
      setForm(null);
      setState({ busy: false, error: "" });
      await load();
      say("Promo code added");
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  const all = (promos || []).filter((p) => hasText(f.q, p.code));
  const rows = all.filter((p) => !f.status || p.isActive === (f.status === "on"));
  if (f.sort === "discount") rows.sort((a, b) => b.discountPercentage - a.discountPercentage);
  const page = pageOf(rows, f);
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Promo Codes" text="Discount codes for customers."><button onClick={() => setForm(EMPTY)} className={btn.primary}><Plus size={15} /> New code</button></PageHead>
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", all.length], ["on", "Active", all.filter((p) => p.isActive).length], ["off", "Paused", all.filter((p) => !p.isActive).length]]} />
      <FilterBar f={f} set={set} total={rows.length} search="Promo code" sort={[["newest", "Newest first"], ["discount", "Biggest discount"]]} />
      <DataTable cols={[["Code"], ["Discount"], ["Status"], ["Added"], ["Actions", "right"]]} loading={!promos} minWidth={640} empty="No promo codes here." footer={<Pager {...page} onPage={(n) => set({ page: n })} />}>
        {page.rows.map((p) => (
          <tr key={p._id} className="hover:bg-[#FCFAF7]">
            <td className={`${td} font-mono font-semibold`}>{p.code}</td>
            <td className={td}>{p.discountPercentage}% off</td>
            <td className={td}><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${p.isActive ? "bg-emerald-100 text-emerald-900" : "bg-gray-100 text-gray-700"}`}>{p.isActive ? "Active" : "Paused"}</span></td>
            <td className={td}>{fmtDay(p.createdAt)}</td>
            <td className={td}>
              <div className="flex justify-end gap-1.5">
                <button onClick={() => navigator.clipboard.writeText(p.code).then(() => say("Code copied"), () => say("Could not copy", true))} className={btn.small}><Copy size={14} /> Copy</button>
                <button onClick={() => act(() => api(`/api/admin/promos/${p._id}`, "PUT", { isActive: !p.isActive }), p.isActive ? "Code paused" : "Code is active")} className={btn.small}>{p.isActive ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Activate</>}</button>
                <button onClick={() => window.confirm(`Delete the code ${p.code}?`) && act(() => api(`/api/admin/promos/${p._id}`, "DELETE"), "Code deleted")} className={btn.danger}><Trash2 size={14} /> Delete</button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
      {form && (
        <Modal title="New promo code" onClose={() => setForm(null)}>
          <form onSubmit={create} className="p-5 space-y-3 text-sm">
            <label className="block font-medium">Code<input autoFocus required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="SUMMER20" className={`${input} w-full mt-1 font-mono`} /></label>
            <label className="block font-medium">Discount (%)<input required type="number" min="1" max="100" value={form.discountPercentage} onChange={(e) => setForm({ ...form, discountPercentage: e.target.value })} className={`${input} w-full mt-1`} /></label>
            {state.error && <p role="alert" className="text-rose-700">{state.error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setForm(null)} className={btn.ghost}>Cancel</button><button disabled={state.busy} className={btn.primary}>{state.busy && <Loader2 size={15} className="animate-spin" />} Add code</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

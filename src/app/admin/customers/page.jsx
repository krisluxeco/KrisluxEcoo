"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Ban, MessageCircle, ShoppingCart, Trash2, Unlock } from "lucide-react";
import { DataTable, FilterBar, PageHead, Pager, api, btn, fmtDay, td, useToast, useUrlFilters, whatsappUrl } from "@/components/admin/ui";
import { PARTNER_ROLES, ROLE_LABELS } from "@/lib/roles";

const LIMIT = 20;
const FILTERS = { q: "", role: "", access: "", orders: "", sort: "newest", page: "1" };

export default function CustomersList() {
  const { data: session } = useSession();
  const [f, set] = useUrlFilters(FILTERS);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [toast, say] = useToast();
  const page = Math.max(1, parseInt(f.page, 10) || 1);
  const query = new URLSearchParams({ page, limit: LIMIT, search: f.q, role: f.role, access: f.access, orders: f.orders, sort: f.sort }).toString();

  useEffect(() => {
    let ignore = false;
    api(`/api/admin/customers?${query}`).then((d) => !ignore && setData(d)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [query, say]);

  const toggle = async (u) => {
    const block = !u.isBlocked;
    if (!window.confirm(block ? `Block ${u.firstName}? They cannot sign in until you unblock them.` : `Unblock ${u.firstName}?`)) return;
    setBusy(u._id);
    try {
      await api(`/api/admin/customers/${u._id}`, "PUT", { isBlocked: block });
      setData((d) => ({ ...d, users: d.users.map((x) => (x._id === u._id ? { ...x, isBlocked: block } : x)) }));
      say(block ? "Account blocked" : "Account unblocked");
    } catch (e) {
      say(e.message, true);
    } finally {
      setBusy("");
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Delete the account of ${u.firstName} ${u.lastName} (${u.email})? Their KYC documents are deleted too. This cannot be undone. To only stop them signing in, use Block.`)) return;
    setBusy(u._id);
    try {
      await api(`/api/admin/customers/${u._id}`, "DELETE");
      setData((d) => ({ ...d, users: d.users.filter((x) => x._id !== u._id), pagination: { ...d.pagination, total: d.pagination.total - 1 } }));
      say("Account deleted");
    } catch (e) {
      say(e.message, true);
    } finally {
      setBusy("");
    }
  };

  const total = data?.pagination?.total || 0;
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Customers" text="Everyone with an account: buyers, manufacturers, logistics partners and admins." />
      <FilterBar f={f} set={set} total={data ? total : undefined} search="Name, email, phone, company or partner code"
        selects={[
          ["role", "Account type", [["", "All account types"], ...Object.entries(ROLE_LABELS)]],
          ["access", "Access", [["", "Active and blocked"], ["active", "Active only"], ["blocked", "Blocked only"]]],
          ["orders", "Orders", [["", "With or without orders"], ["yes", "Has ordered"], ["no", "No orders yet"]]],
        ]}
        sort={[["newest", "Newest first"], ["login", "Last sign-in"], ["orders", "Most orders"], ["name", "Name A to Z"]]} />
      <DataTable cols={[["Name"], ["Type"], ["Company"], ["Orders"], ["Joined"], ["Last sign-in"], ["Actions", "right"]]} loading={!data} minWidth={960} empty="No accounts match these filters." footer={<Pager page={page} total={total} limit={LIMIT} onPage={(n) => set({ page: n })} />}>
        {(data?.users || []).map((u) => (
          <tr key={u._id} className={u.isBlocked ? "bg-rose-50/60" : "hover:bg-[#FCFAF7]"}>
            <td className={td}>
              <div className="flex items-center gap-2.5">
                {u.image ? <Image width={64} height={64} src={u.image} className="w-8 h-8 rounded-full object-cover" alt="" /> : <span className="w-8 h-8 shrink-0 rounded-full bg-[#4A6741] text-white flex items-center justify-center font-bold text-xs">{u.firstName?.charAt(0) || "U"}</span>}
                <span className="min-w-0"><span className="block font-medium">{u.firstName} {u.lastName}{u.isBlocked && <span className="ml-2 text-xs font-semibold text-rose-700">Blocked</span>}</span><span className="block text-xs text-[#6B6560]">{[u.email, u.mobile].filter(Boolean).join(" · ")}</span></span>
              </div>
            </td>
            <td className={td}>{ROLE_LABELS[u.role] || u.role}{u.maskedCode && <span className="block text-xs font-mono text-[#6B6560]">{u.maskedCode}</span>}</td>
            <td className={td}>{u.companyName || "-"}{(u.taxId || u.kycDocs?.gstin) && <span className="block text-xs text-[#6B6560]">GSTIN {u.taxId || u.kycDocs.gstin}</span>}</td>
            <td className={`${td} tabular-nums`}>{u.quotesRequested || 0}</td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(u.createdAt)}</td>
            <td className={`${td} whitespace-nowrap`}>{u.lastLogin ? fmtDay(u.lastLogin) : "Never"}</td>
            <td className={td}>
              <div className="flex justify-end gap-1.5">
                <Link href={`/admin/orders?customer=${encodeURIComponent(u.email)}`} className={btn.small}><ShoppingCart size={14} /> Orders</Link>
                {PARTNER_ROLES.includes(u.role) && <Link href={`/admin/kyc?q=${encodeURIComponent(u.email)}&state=all`} className={btn.small}>KYC</Link>}
                {u.mobile && <a href={whatsappUrl(u.mobile, `Hello ${u.firstName}, this is KrisluxECO.`)} target="_blank" rel="noopener noreferrer" className={btn.small} aria-label={`WhatsApp ${u.firstName}`} title="WhatsApp"><MessageCircle size={14} className="text-[#1f7a43]" /></a>}
                {session?.user?.id !== u._id && <button disabled={busy === u._id} onClick={() => toggle(u)} className={u.isBlocked ? btn.small : btn.danger}>{u.isBlocked ? <><Unlock size={14} /> Unblock</> : <><Ban size={14} /> Block</>}</button>}
                {session?.user?.id !== u._id && u.role !== "admin" && <button disabled={busy === u._id} onClick={() => remove(u)} className={btn.danger} aria-label={`Delete ${u.firstName}`} title="Delete"><Trash2 size={14} /></button>}
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}

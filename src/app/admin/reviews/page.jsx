"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Star, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, PageHead, Pager, api, btn, fmtDay, hasText, inPeriod, pageOf, td, useToast, useUrlFilters } from "@/components/admin/ui";

const FILTERS = { q: "", rating: "", period: "", from: "", to: "", sort: "newest", page: "1" };

export default function AdminReviewsPage() {
  const [f, set] = useUrlFilters(FILTERS);
  const [reviews, setReviews] = useState(null);
  const [toast, say] = useToast();

  useEffect(() => {
    let ignore = false;
    api("/api/admin/reviews").then((d) => !ignore && setReviews(d)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [say]);

  const remove = async (r) => {
    if (!window.confirm(`Delete the review by ${r.userName}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/reviews/${r._id}`, "DELETE");
      setReviews((prev) => prev.filter((x) => x._id !== r._id));
      say("Review deleted");
    } catch (e) {
      say(e.message, true);
    }
  };

  const all = (reviews || []).filter((r) => hasText(f.q, r.userName, r.comment, r.productId?.name) && inPeriod(r.createdAt, f));
  const rows = all.filter((r) => !f.rating || String(r.rating) === f.rating);
  if (f.sort === "low") rows.sort((a, b) => a.rating - b.rating);
  if (f.sort === "high") rows.sort((a, b) => b.rating - a.rating);
  const p = pageOf(rows, f);
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Reviews" text="What customers wrote about your products. Reviews show on the website right away." />
      <Chips label="Stars" value={f.rating} onChange={(rating) => set({ rating })} items={[["", "All", all.length], ...[5, 4, 3, 2, 1].map((n) => [String(n), `${n} star`, all.filter((r) => r.rating === n).length])]} />
      <FilterBar f={f} set={set} dates total={rows.length} search="Reviewer, product or comment" sort={[["newest", "Newest first"], ["low", "Lowest rating"], ["high", "Highest rating"]]} />
      <DataTable cols={[["Reviewer"], ["Product"], ["Rating"], ["Comment"], ["Date"], ["Actions", "right"]]} loading={!reviews} empty="No reviews match these filters." footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((r) => (
          <tr key={r._id} className="hover:bg-[#FCFAF7]">
            <td className={`${td} font-medium`}>{r.userName}</td>
            <td className={td}>{r.productId ? <Link href={`/user/products/${r.productId._id}`} target="_blank" className="text-[#4A6741] font-medium hover:underline inline-flex items-center gap-1">{r.productId.name} <ExternalLink size={12} /></Link> : <span className="text-[#6B6560]">Product deleted</span>}</td>
            <td className={td}><span className="inline-flex items-center gap-1 font-semibold tabular-nums"><Star size={14} className="fill-[#C29B5D] text-[#C29B5D]" /> {r.rating}</span></td>
            <td className={`${td} max-w-md whitespace-pre-line`}>{r.comment}</td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(r.createdAt)}</td>
            <td className={`${td} text-right`}><button onClick={() => remove(r)} className={btn.danger}><Trash2 size={14} /> Delete</button></td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}

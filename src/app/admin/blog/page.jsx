"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { Chips, DataTable, FilterBar, PageHead, Pager, api, btn, fmtDay, hasText, inPeriod, pageOf, td, useToast, useUrlFilters } from "@/components/admin/ui";

const FILTERS = { q: "", status: "", period: "", from: "", to: "", sort: "newest", page: "1" };

export default function BlogList() {
  const [f, set] = useUrlFilters(FILTERS);
  const [blogs, setBlogs] = useState(null);
  const [toast, say] = useToast();

  useEffect(() => {
    let ignore = false;
    api("/api/admin/blog?limit=1000").then((d) => !ignore && setBlogs(d.blogs)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [say]);

  const remove = async (b) => {
    if (!window.confirm(`Delete “${b.title}”? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/blog/${b._id}`, "DELETE");
      setBlogs((prev) => prev.filter((x) => x._id !== b._id));
      say("Post deleted");
    } catch (e) {
      say(e.message, true);
    }
  };

  const all = (blogs || []).filter((b) => hasText(f.q, b.title, b.slug) && inPeriod(b.createdAt, f));
  const rows = all.filter((b) => !f.status || (b.status === "published") === (f.status === "published"));
  if (f.sort === "oldest") rows.reverse();
  if (f.sort === "title") rows.sort((a, b) => a.title.localeCompare(b.title));
  const p = pageOf(rows, f);
  const live = all.filter((b) => b.status === "published").length;
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Blog Posts"><Link href="/admin/blog/add" className={btn.primary}><Plus size={15} /> New post</Link></PageHead>
      <Chips value={f.status} onChange={(status) => set({ status })} items={[["", "All", all.length], ["published", "Published", live], ["draft", "Draft", all.length - live]]} />
      <FilterBar f={f} set={set} dates total={rows.length} search="Post title" sort={[["newest", "Newest first"], ["oldest", "Oldest first"], ["title", "Title A to Z"]]} />
      <DataTable cols={[["Title"], ["Status"], ["Date"], ["Actions", "right"]]} loading={!blogs} minWidth={640} empty="No posts match these filters." footer={<Pager {...p} onPage={(page) => set({ page })} />}>
        {p.rows.map((b) => (
          <tr key={b._id} className="hover:bg-[#FCFAF7]">
            <td className={td}><p className="font-medium">{b.title}</p><p className="text-xs text-[#6B6560]">{b.slug}</p></td>
            <td className={td}><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${b.status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-gray-100 text-gray-700"}`}>{b.status === "published" ? "Published" : "Draft"}</span></td>
            <td className={`${td} whitespace-nowrap`}>{fmtDay(b.createdAt)}</td>
            <td className={td}><div className="flex justify-end gap-1.5"><Link href={`/admin/blog/edit/${b._id}`} className={btn.small}><Edit2 size={14} /> Edit</Link><button onClick={() => remove(b)} className={btn.danger}><Trash2 size={14} /> Delete</button></div></td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}

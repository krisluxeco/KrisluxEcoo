"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import imageCompression from "browser-image-compression";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { DataTable, Modal, PageHead, api, btn, input, td, useToast } from "@/components/admin/ui";

const URL_ = "/api/admin/team";
const EMPTY = { name: "", role: "", university: "", badge: "", image: "", photoTop: false, linkedin: "", instagram: "", email: "" };

export default function TeamPage() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null); // { type: "edit" | "delete", item } (no item = new)
  const [toast, say] = useToast();

  useEffect(() => {
    let ignore = false;
    api(URL_).then((d) => !ignore && setData(d)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [say]);

  const items = data?.items || [];
  const saveAll = async (next, done) => {
    setBusy(true);
    try {
      setData(await api(URL_, "PUT", { version: data.version, items: next }));
      say(done);
      setOpen(null);
    } catch (e) {
      say(e.message, true);
      api(URL_).then(setData).catch(() => {}); // someone else may have changed the list
    } finally {
      setBusy(false);
    }
  };
  // By name, because the list may have been refreshed while the form was open.
  const change = (name, patch, done) => saveAll(items.map((x) => (x.name === name ? { ...x, ...patch } : x)), done);
  const move = (i, by) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    saveAll(next, "Order saved");
  };
  const save = (values) => {
    if (!open.item) return saveAll([...items, { ...values, active: true }], `${values.name} added`);
    if (!items.some((x) => x.name === open.item.name)) return say("Someone else renamed or deleted this person. Close this form and check the list.", true);
    return change(open.item.name, values, "Saved");
  };

  const icon = `${btn.small} !px-2`;
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Team" text="The team on your About page. The first person is shown alone in the top row. Changes show on the website right away.">
        <button type="button" onClick={() => setOpen({ type: "edit" })} disabled={!data} className={btn.primary}><Plus size={16} /> Add member</button>
      </PageHead>
      <DataTable cols={[["Order"], ["Member"], ["College"], ["Status"], ["Actions", "right"]]} loading={!data} empty="No team members. This section is hidden on the website until you add one.">
        {items.map((m, i) => (
          <tr key={m.name} className="hover:bg-[#FCFAF7]">
            <td className={td}>
              <span className="flex gap-1">
                <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${m.name} up`} className={icon}><ArrowUp size={14} /></button>
                <button type="button" disabled={busy || i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${m.name} down`} className={icon}><ArrowDown size={14} /></button>
              </span>
            </td>
            <td className={td}>
              <span className="flex items-center gap-3">
                <span className="relative w-12 h-16 shrink-0 rounded-md overflow-hidden bg-[#F4EFE6]"><Image src={m.image} alt="" fill sizes="48px" className={`object-cover ${m.photoTop ? "object-top" : ""}`} /></span>
                <span><span className="block font-semibold">{m.name}</span><span className="block text-xs text-[#6B6560]">{m.role}</span></span>
              </span>
            </td>
            <td className={td}>{m.university || "-"}</td>
            <td className={td}><span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${m.active ? "bg-emerald-50 text-emerald-800" : "bg-[#F0E9DF] text-[#5C5650]"}`}>{m.active ? "On the website" : "Hidden"}</span></td>
            <td className={td}>
              <span className="flex justify-end gap-1.5">
                <button type="button" disabled={busy} onClick={() => change(m.name, { active: !m.active }, m.active ? `${m.name} is hidden` : `${m.name} is shown`)} className={btn.small}>{m.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}</button>
                <button type="button" disabled={busy} onClick={() => setOpen({ type: "edit", item: m })} className={btn.small}><Pencil size={14} /> Edit</button>
                <button type="button" disabled={busy} onClick={() => setOpen({ type: "delete", item: m })} className={btn.danger}><Trash2 size={14} /> Delete</button>
              </span>
            </td>
          </tr>
        ))}
      </DataTable>
      {open?.type === "edit" && <EditForm item={open.item} busy={busy} onSave={save} onClose={() => setOpen(null)} />}
      {open?.type === "delete" && (
        <Modal title={`Delete ${open.item.name}?`} onClose={() => setOpen(null)}>
          <div className="p-5 space-y-4 text-sm">
            <p>This cannot be undone. To take this person off the website for now, use Hide instead.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(null)} className={btn.ghost}>Cancel</button>
              <button type="button" disabled={busy} onClick={() => saveAll(items.filter((x) => x.name !== open.item.name), `${open.item.name} deleted`)} className={btn.danger.replace("h-8", "h-9")}>{busy && <Loader2 size={15} className="animate-spin" />} Delete</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

const Field = ({ text, ...props }) => <label className="block text-sm font-medium space-y-1"><span className="block">{text}</span><input maxLength={60} {...props} className={`${input} w-full`} /></label>;

function EditForm({ item, busy, onSave, onClose }) {
  const [v, setV] = useState(() => Object.fromEntries(Object.entries(EMPTY).map(([k, d]) => [k, item?.[k] ?? d])));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const field = (k) => ({ value: v[k], onChange: (e) => setV({ ...v, [k]: e.target.value }) });

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const small = await imageCompression(file, { maxSizeMB: 0.5, maxWidthOrHeight: 1280, useWebWorker: true });
      const body = new FormData();
      body.append("file", small, file.name);
      const res = await fetch("/api/admin/home-sections/upload", { method: "POST", body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      setV((x) => ({ ...x, image: d.url }));
    } catch (err) {
      setError(err?.message || "The photo did not upload. Use a JPG, PNG or WEBP picture.");
    } finally {
      setUploading(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    if (!v.image) return setError("Add a photo.");
    onSave({ ...v, name: v.name.trim() });
  };

  return (
    <Modal title={`${item ? "Edit" : "Add"} member`} onClose={onClose}>
      <form onSubmit={submit} className="p-5 space-y-4">
        <div className="flex items-center gap-4">
          <span className="relative w-24 h-32 shrink-0 rounded-lg overflow-hidden bg-[#F4EFE6]">{v.image && <Image src={v.image} alt="" fill sizes="96px" className={`object-cover ${v.photoTop ? "object-top" : ""}`} />}</span>
          <div className="space-y-2">
            <label className={`${btn.ghost} cursor-pointer focus-within:ring-2 focus-within:ring-[#4A6741]/40`}>{uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {uploading ? "Uploading…" : "Upload photo"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={uploading} className="sr-only" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.photoTop} onChange={(e) => setV({ ...v, photoTop: e.target.checked })} /> Keep the top of the photo (if the head is cut off)</label>
          </div>
        </div>
        <Field text="Name" required {...field("name")} />
        <Field text="Role" required placeholder="Marketing Associate" {...field("role")} />
        <Field text="College (optional)" placeholder="IIT Patna" {...field("university")} />
        <Field text="Badge (optional)" {...field("badge")} />
        <Field text="LinkedIn link (optional)" type="url" placeholder="https://" {...field("linkedin")} maxLength={500} />
        <Field text="Instagram link (optional)" type="url" placeholder="https://" {...field("instagram")} maxLength={500} />
        <Field text="Email (optional, shown publicly)" type="email" {...field("email")} maxLength={120} />
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button><button disabled={busy || uploading} className={btn.primary}>{busy && <Loader2 size={15} className="animate-spin" />} Save</button></div>
      </form>
    </Modal>
  );
}

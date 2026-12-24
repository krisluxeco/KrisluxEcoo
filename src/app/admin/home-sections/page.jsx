"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import imageCompression from "browser-image-compression";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Chips, DataTable, Modal, PageHead, api, btn, input, td, useToast, useUrlFilters } from "@/components/admin/ui";

const URL_ = "/api/admin/home-sections";
const FILTERS = { tab: "categories" };
const plural = (n) => `${n} ${n === 1 ? "product" : "products"}`;

export default function HomeSectionsPage() {
  const [f, set] = useUrlFilters(FILTERS);
  const key = f.tab === "fibers" ? "fibers" : "categories";
  const fibers = key === "fibers";
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null); // { type: "edit" | "delete", item } (no item = new)
  const [toast, say] = useToast();

  useEffect(() => {
    let ignore = false;
    api(URL_).then((d) => !ignore && setData(d)).catch((e) => !ignore && say(e.message, true));
    return () => { ignore = true; };
  }, [say]);

  const list = data?.[key];
  const items = list?.items || [];

  /** Returns true when saved. */
  const run = async (method, body, done) => {
    setBusy(true);
    try {
      setData(await api(URL_, method, { version: list.version, ...body }));
      say(done);
      setOpen(null);
      return true;
    } catch (e) {
      say(e.message, true);
      api(URL_).then(setData).catch(() => {}); // someone else may have changed the list
      return false;
    } finally {
      setBusy(false);
    }
  };
  const saveAll = (next, done) => run("PUT", { key, items: next }, done);
  const change = (item, patch, done) => saveAll(items.map((x) => (x === item ? { ...x, ...patch } : x)), done);
  const move = (i, by) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    saveAll(next, "Order saved");
  };

  const save = async (values) => {
    const old = open.item && items.find((x) => x.name === open.item.name);
    if (!old) return saveAll([...items, { ...values, active: true }], `${values.name} added`);
    if (fibers || values.name === old.name) return change(old, values, "Saved");
    // A new category name must reach its products too. Save the picture first, so one failure cannot lose it.
    if (values.image !== old.image) {
      setBusy(true);
      try {
        const d = await api(URL_, "PUT", { key, version: list.version, items: items.map((x) => (x === old ? { ...x, image: values.image } : x)) });
        setData(d);
        return await run("PATCH", { action: "rename", name: old.name, to: values.name, version: d.categories.version }, "Saved");
      } catch (e) {
        say(e.message, true);
        return false;
      } finally {
        setBusy(false);
      }
    }
    return run("PATCH", { action: "rename", name: old.name, to: values.name }, old.total ? `Renamed, with ${plural(old.total)}` : "Renamed");
  };

  const where = (c) => (!c.active ? "Hidden" : !fibers && !c.live ? "Waiting for products" : "On the website");
  const icon = `${btn.small} !px-2`;
  return (
    <div className="space-y-3">
      {toast}
      <PageHead title="Home Sections" text="The Product Categories and Natural Fibers rows on your home page. Changes show on the website right away.">
        <button type="button" onClick={() => setOpen({ type: "edit" })} disabled={!data} className={btn.primary}><Plus size={16} /> {fibers ? "Add fiber" : "Add category"}</button>
      </PageHead>
      <Chips label="Section" value={key} onChange={(tab) => set({ tab })} items={[["categories", "Product Categories", data?.categories.items.length], ["fibers", "Natural Fibers", data?.fibers.items.length]]} />
      <DataTable cols={[["Order"], [fibers ? "Fiber" : "Category"], [fibers ? "Used for" : "Products"], ["Status"], ["Actions", "right"]]} loading={!data} empty={fibers ? "No fibers. This section is hidden on the website until you add one." : "No categories yet."}>
        {items.map((c, i) => (
          <tr key={c.name} className="hover:bg-[#FCFAF7]">
            <td className={td}>
              <span className="flex gap-1">
                <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${c.name} up`} className={icon}><ArrowUp size={14} /></button>
                <button type="button" disabled={busy || i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${c.name} down`} className={icon}><ArrowDown size={14} /></button>
              </span>
            </td>
            <td className={td}>
              <span className="flex items-center gap-3">
                <span className="relative w-16 h-12 shrink-0 rounded-md overflow-hidden bg-[#F4EFE6]">{(c.image || c.photo) && <Image src={c.image || c.photo} alt="" fill sizes="64px" className="object-cover" />}</span>
                <span><span className="block font-semibold">{c.name}</span>{fibers && <span className="block text-xs text-[#6B6560]">{c.localName}</span>}</span>
              </span>
            </td>
            <td className={`${td} max-w-xs`}>{fibers ? c.applications || "-" : <>{c.live}{c.total > c.live && <span className="text-[#6B6560]"> + {c.total - c.live} draft</span>}</>}</td>
            <td className={td}><span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${where(c) === "On the website" ? "bg-emerald-50 text-emerald-800" : where(c) === "Hidden" ? "bg-[#F0E9DF] text-[#5C5650]" : "bg-amber-50 text-amber-900"}`}>{where(c)}</span></td>
            <td className={td}>
              <span className="flex justify-end gap-1.5">
                <button type="button" disabled={busy} onClick={() => change(c, { active: !c.active }, c.active ? `${c.name} is hidden` : `${c.name} is shown`)} className={btn.small}>{c.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}</button>
                <button type="button" disabled={busy} onClick={() => setOpen({ type: "edit", item: c })} className={btn.small}><Pencil size={14} /> Edit</button>
                <button type="button" disabled={busy} onClick={() => setOpen({ type: "delete", item: c })} className={btn.danger}><Trash2 size={14} /> Delete</button>
              </span>
            </td>
          </tr>
        ))}
      </DataTable>
      {open?.type === "edit" && <EditForm fibers={fibers} item={open.item} busy={busy} onSave={save} onClose={() => setOpen(null)} />}
      {open?.type === "delete" && (
        <DeleteForm fibers={fibers} item={open.item} others={items.filter((x) => x.name !== open.item.name)} busy={busy} onClose={() => setOpen(null)}
          onDelete={(moveTo) => (fibers ? saveAll(items.filter((x) => x.name !== open.item.name), `${open.item.name} deleted`) : run("PATCH", { action: "delete", name: open.item.name, moveTo }, `${open.item.name} deleted`))} />
      )}
    </div>
  );
}

const Label = ({ text, hint, children }) => <label className="block text-sm font-medium space-y-1"><span className="block">{text}</span>{children}{hint && <span className="block text-xs font-normal text-[#6B6560]">{hint}</span>}</label>;

function EditForm({ fibers, item, busy, onSave, onClose }) {
  const [v, setV] = useState({ name: item?.name || "", image: item?.image || "", ...(fibers ? { localName: item?.localName || "", description: item?.description || "", applications: item?.applications || "" } : {}) });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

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
      const res = await fetch(`${URL_}/upload`, { method: "POST", body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      setV((x) => ({ ...x, image: d.url }));
    } catch (err) {
      setError(err?.message || "The picture did not upload. Use a JPG, PNG or WEBP picture.");
    } finally {
      setUploading(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    if (fibers && !v.image) return setError("Add a picture.");
    onSave({ ...v, name: v.name.trim() });
  };

  const picture = v.image || item?.photo;
  return (
    <Modal title={`${item ? "Edit" : "Add"} ${fibers ? "fiber" : "category"}`} onClose={onClose}>
      <form onSubmit={submit} className="p-5 space-y-4">
        <Label text="Name" hint={!fibers && item?.total ? `${plural(item.total)} will get the new name too.` : undefined}><input required maxLength={60} value={v.name} onChange={set("name")} className={`${input} w-full`} /></Label>
        <div>
          <p className="text-sm font-medium mb-1">Picture</p>
          <div className="flex items-center gap-3">
            <span className="relative w-28 h-20 shrink-0 rounded-lg overflow-hidden bg-[#F4EFE6]">{picture && <Image src={picture} alt="" fill sizes="112px" className="object-cover" />}</span>
            <div className="flex flex-wrap gap-2">
              <label className={`${btn.ghost} cursor-pointer focus-within:ring-2 focus-within:ring-[#4A6741]/40`}>{uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {uploading ? "Uploading…" : "Upload picture"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={uploading} className="sr-only" /></label>
              {!fibers && v.image && <button type="button" onClick={() => setV({ ...v, image: "" })} className={btn.ghost}>Use product photo</button>}
            </div>
          </div>
          {!fibers && <p className="text-xs text-[#6B6560] mt-1">Without your own picture, the newest product&apos;s photo is used.</p>}
        </div>
        {fibers && (
          <>
            <Label text="Local name (optional)"><input maxLength={60} value={v.localName} onChange={set("localName")} className={`${input} w-full`} /></Label>
            <Label text="Description"><textarea required rows={4} maxLength={400} value={v.description} onChange={set("description")} className={`${input} w-full !h-auto py-2`} /></Label>
            <Label text="Used for (optional)" hint="For example: Baskets, Planters & Homeware"><input maxLength={120} value={v.applications} onChange={set("applications")} className={`${input} w-full`} /></Label>
          </>
        )}
        {!fibers && !item && <p className="text-sm text-[#6B6560]">It shows on the home page after you add a product to it. You can pick it in the product form.</p>}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button><button disabled={busy || uploading} className={btn.primary}>{busy && <Loader2 size={15} className="animate-spin" />} Save</button></div>
      </form>
    </Modal>
  );
}

function DeleteForm({ fibers, item, others, busy, onDelete, onClose }) {
  const [moveTo, setMoveTo] = useState("");
  const needsMove = !fibers && item.total > 0;
  return (
    <Modal title={`Delete ${item.name}?`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onDelete(moveTo); }} className="p-5 space-y-4 text-sm">
        {needsMove ? (
          <>
            <p>{plural(item.total)} {item.total === 1 ? "is" : "are"} in this category. No product is deleted. Choose their new category.</p>
            <Label text="Move products to"><select required value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={`${input} w-full`}><option value="">Choose</option>{others.map((c) => <option key={c.name}>{c.name}</option>)}</select></Label>
          </>
        ) : <p>This cannot be undone. To take it off the website for now, use Hide instead.</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button><button disabled={busy} className={btn.danger.replace("h-8", "h-9")}>{busy && <Loader2 size={15} className="animate-spin" />} {needsMove ? "Move products and delete" : "Delete"}</button></div>
      </form>
    </Modal>
  );
}

"use client";

import { useState } from "react";
import { Camera, Loader2, X } from "lucide-react";
import imageCompression from "browser-image-compression";
import { MAX_PHOTOS_PER_PRODUCT } from "@/lib/progressPhotos";

const uploaded = new WeakMap(); // file -> stored photo, so a retry does not upload it twice

async function uploadOne(orderId, p) {
  if (!p.file) return { item: p.item, url: p.url };
  if (!uploaded.has(p.file)) {
    const fd = new FormData();
    fd.append("quoteId", orderId);
    fd.append("photo", p.file, "photo.jpg");
    const res = await fetch("/api/manufacturer/photos", { method: "POST", body: fd });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.message || "A photo could not be uploaded. Please try again.");
    uploaded.set(p.file, { url: d.url, ticket: d.ticket });
  }
  return { item: p.item, ...uploaded.get(p.file) };
}

/** Uploads the new photos, two at a time, and returns the list to save with the step. */
export async function uploadPhotos(orderId, photos) {
  const done = [];
  for (let i = 0; i < photos.length; i += 2) {
    done.push(...(await Promise.all(photos.slice(i, i + 2).map((p) => uploadOne(orderId, p)))));
  }
  return done;
}

/**
 * Up to four photos for each product. Tap a photo to change it, or the cross to remove it.
 * `photos` = [{ item, url }] already saved, or [{ item, url, file }] just chosen (url is then a local preview).
 */
export default function ProgressPhotoPicker({ items, photos, onChange, disabled }) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const locked = disabled || reading;

  // `old` is the photo being replaced, or null when adding.
  const choose = (item, old) => async (e) => {
    const room = old ? 1 : MAX_PHOTOS_PER_PRODUCT - photos.filter((p) => p.item === item).length;
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    if (!picked.length) return;
    setError(picked.length > room ? `Only ${MAX_PHOTOS_PER_PRODUCT} photos are allowed for each product, so the extra ones were not added.` : "");
    setReading(true);
    const added = [];
    for (const file of picked.slice(0, room)) {
      try {
        // Phone photos are often larger than the 4 MB limit, so shrink them first.
        const small = await imageCompression(file, { maxSizeMB: 1.5, maxWidthOrHeight: 1920, useWebWorker: false, fileType: "image/jpeg" });
        added.push({ item, file: small, url: URL.createObjectURL(small) });
      } catch {
        setError("A photo could not be opened. Try a JPG or PNG.");
      }
    }
    setReading(false);
    if (added.length) onChange(old ? photos.map((p) => (p === old ? added[0] : p)) : [...photos, ...added]);
  };

  return (
    <div className="space-y-4">
      {items.map((it, item) => {
        const mine = photos.filter((p) => p.item === item);
        return (
          <fieldset key={item}>
            <legend className="text-sm font-medium mb-1.5">{it.productName} <span className="font-normal text-[#6B6560]">{mine.length} of {MAX_PHOTOS_PER_PRODUCT} photos</span></legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {mine.map((p, n) => (
                <div key={p.url} className="relative">
                  <label className="block cursor-pointer rounded-lg overflow-hidden border border-[#4A6741] bg-white focus-within:ring-2 focus-within:ring-[#4A6741]/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`${it.productName}, photo ${n + 1}`} className="w-full h-24 object-cover" />
                    <span className="block py-1.5 text-center text-xs font-semibold text-[#4A6741]">Change</span>
                    <input type="file" accept="image/*" aria-label={`Change photo ${n + 1} of ${it.productName}`} className="sr-only" disabled={locked} onChange={choose(item, p)} />
                  </label>
                  <button type="button" disabled={locked} onClick={() => onChange(photos.filter((x) => x !== p))} aria-label={`Remove photo ${n + 1} of ${it.productName}`} className="absolute top-1 right-1 w-9 h-9 rounded-full bg-[#1C1C1A]/80 text-white flex items-center justify-center disabled:opacity-50"><X size={16} /></button>
                </div>
              ))}
              {mine.length < MAX_PHOTOS_PER_PRODUCT && (
                <label className="min-h-[7.5rem] rounded-lg border-2 border-dashed border-[#C29B5D] bg-white flex flex-col items-center justify-center gap-1 text-[#8C6422] text-xs font-semibold cursor-pointer focus-within:ring-2 focus-within:ring-[#4A6741]/40">
                  {reading ? <Loader2 size={22} className="animate-spin" /> : <Camera size={22} />} Add photo
                  <input type="file" accept="image/*" multiple aria-label={`Add photos of ${it.productName}`} className="sr-only" disabled={locked} onChange={choose(item, null)} />
                </label>
              )}
            </div>
          </fieldset>
        );
      })}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}

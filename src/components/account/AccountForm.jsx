"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Camera, Loader2 } from "lucide-react";
import imageCompression from "browser-image-compression";
import { Avatar, Card, field, primary } from "./ui";

/** Contact details for every kind of account. Vendors also get their workshop details. */
export default function AccountForm({ user, onSaved, title = "Contact details" }) {
  const { update } = useSession();
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, mobile: user.mobile, ...user.workshop });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);

  const input = (key, label, props = {}) => (
    <label className="block text-sm font-medium space-y-1.5">
      <span>{label}</span>
      <input value={form[key] ?? ""} onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setMessage(null); }} className={field} {...props} />
    </label>
  );

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMessage(null);
    setBusy("photo");
    try {
      const small = await imageCompression(file, { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: false, fileType: "image/jpeg" });
      setPhoto(small);
      setPreview(URL.createObjectURL(small));
    } catch {
      setMessage({ bad: true, text: "This photo could not be opened. Try a JPG or PNG." });
    } finally {
      setBusy("");
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy("save");
    setMessage(null);
    try {
      const body = new FormData();
      Object.entries(form).forEach(([k, v]) => body.append(k, v ?? ""));
      if (photo) body.append("image", photo, "photo.jpg");
      const res = await fetch("/api/user/profile", { method: "PUT", body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "Could not save. Please try again.");
      setPhoto(null);
      setPreview("");
      setMessage({ text: "Your details are saved." });
      onSaved?.(d.user);
      await update({ name: `${d.user.firstName} ${d.user.lastName}`, image: d.user.image });
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setBusy("");
    }
  };

  return (
    <Card title={title}>
      <form onSubmit={save} className="space-y-4">
        <label className="inline-flex items-center gap-4 cursor-pointer rounded-lg focus-within:ring-2 focus-within:ring-[#4A6741]/30">
          <Avatar src={preview || user.image} name={`${user.firstName} ${user.lastName}`} size={64} />
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#4A6741]">
            {busy === "photo" ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />} {photo ? "Photo chosen. Save to use it" : "Change photo"}
          </span>
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={pick} />
        </label>

        <div className="grid sm:grid-cols-2 gap-4">
          {input("firstName", "First name", { required: true, maxLength: 60, autoComplete: "given-name" })}
          {input("lastName", "Last name", { required: true, maxLength: 60, autoComplete: "family-name" })}
          {input("mobile", "Mobile number", { type: "tel", maxLength: 20, placeholder: "+91 98765 43210", autoComplete: "tel" })}
          <label className="block text-sm font-medium space-y-1.5">
            <span>Email (cannot be changed)</span>
            <input value={user.email} disabled className={field} />
          </label>
        </div>

        {user.workshop && (
          <fieldset className="border-t border-[#F0E9DF] pt-4 space-y-4">
            <legend className="sr-only">Workshop</legend>
            <h3 className="text-sm font-semibold">About your workshop</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {input("artisanCluster", "Workshop location", { maxLength: 120, placeholder: "City, State" })}
              {input("activeWeavers", "People working with you", { type: "number", min: 0, max: 100000, inputMode: "numeric" })}
            </div>
            {input("specialization", "What you make best", { maxLength: 200, placeholder: "Baskets, mats, lampshades" })}
          </fieldset>
        )}

        {message && <p role={message.bad ? "alert" : "status"} className={`text-sm p-3 rounded-lg border ${message.bad ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"}`}>{message.text}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button disabled={!!busy} className={primary}>{busy === "save" && <Loader2 size={15} className="animate-spin" />} Save changes</button>
          <Link href="/forgot-password" className="text-sm font-semibold text-[#4A6741] hover:underline">Change password</Link>
        </div>
      </form>
    </Card>
  );
}

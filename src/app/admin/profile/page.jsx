"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import AccountForm from "@/components/account/AccountForm";
import { Card, field, primary } from "@/components/account/ui";

export default function AdminProfilePage() {
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/user/profile", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      setUser(d.user);
    } catch (err) {
      setError(err.message || "Could not load your profile. Please refresh.");
    }
  }, []);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  return (
    <div className="w-full space-y-4 text-[#1C1C1A]">
      <h1 className="text-2xl font-serif font-bold">My profile</h1>
      {error && <p role="alert" className="text-sm p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}
      {!user && !error && <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>}
      {user && (
        <div className="grid xl:grid-cols-2 gap-4 items-start">
          <AccountForm user={user} onSaved={setUser} />
          <div className="space-y-4"><ArtisanCount /><CompanyDetails /><StoreContact /></div>
        </div>
      )}
    </div>
  );
}

const COMPANY = [
  ["legalName", "Legal company name", "Krisluxeco Private Limited"], ["gstin", "GSTIN", "15 characters"], ["address", "Address with state and PIN code", ""], ["hubAddress", "Hub address for drivers", "Where workshops send the cartons"], ["hsn", "Usual HSN code", "Ask your accountant"],
  ["accountName", "Bank account name", ""], ["bankName", "Bank and branch", ""], ["accountNumber", "Account number", ""], ["ifsc", "IFSC", "SBIN0001234"], ["upi", "UPI ID (optional)", ""], ["lut", "LUT number (only for exports)", ""],
];

/** Printed on every invoice, purchase order and packing list. */
function CompanyDetails() {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetch("/api/admin/site-settings", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok || !d.settings) throw new Error();
        setForm(Object.fromEntries(COMPANY.map(([k]) => [k, d.settings.company?.[k] || ""])));
      })
      .catch(() => setMessage({ bad: true, text: "Could not load the company details. Please refresh." }));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/site-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company: form }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save. Please try again.");
      setMessage({ text: "Company details saved." });
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Company details for invoices">
      {form && (
        <form onSubmit={save} className="space-y-4">
          <p className="text-sm text-[#6B6560]">These are printed on your documents. Invoices you already issued do not change.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            {COMPANY.map(([key, label, hint]) => (
              <label key={key} className={`block text-sm font-medium space-y-1.5 ${key === "address" ? "sm:col-span-2" : ""}`}><span>{label}</span>
                <input value={form[key]} placeholder={hint} onChange={(e) => { setForm({ ...form, [key]: ["gstin", "ifsc"].includes(key) ? e.target.value.toUpperCase() : e.target.value }); setMessage(null); }} className={field} />
              </label>
            ))}
          </div>
          <button disabled={busy} className={primary}>{busy && <Loader2 size={15} className="animate-spin" />} Save company details</button>
        </form>
      )}
      {message && <p role={message.bad ? "alert" : "status"} className={`text-sm ${message.bad ? "text-rose-700" : "text-emerald-800"}`}>{message.text}</p>}
    </Card>
  );
}

/** One number, shown on every page that mentions our women artisans. */
function ArtisanCount() {
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetch("/api/admin/site-settings", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok || !d.settings) throw new Error();
        setValue(String(d.settings.artisans || 210));
      })
      .catch(() => setMessage({ bad: true, text: "Could not load the number. Please refresh." }));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/site-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ artisans: Number(value) }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save. Please try again.");
      setMessage({ text: "Saved. Every page now shows this number." });
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Rural women artisans">
      {value !== null && (
        <form onSubmit={save} className="space-y-4">
          <label className="block text-sm font-medium space-y-1.5"><span>Number of women artisans (direct cluster)</span>
            <input type="number" min="1" max="1000000" step="1" required value={value} onChange={(e) => { setValue(e.target.value); setMessage(null); }} className={field} />
          </label>
          <p className="text-sm text-[#6B6560]">Shown on the home, about, sustainability, bulk order, partners, login and sign up pages.</p>
          <button disabled={busy} className={primary}>{busy && <Loader2 size={15} className="animate-spin" />} Save number</button>
        </form>
      )}
      {message && <p role={message.bad ? "alert" : "status"} className={`text-sm ${message.bad ? "text-rose-700" : "text-emerald-800"}`}>{message.text}</p>}
    </Card>
  );
}

/** Phone and email shown to visitors across the store. */
function StoreContact() {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetch("/api/admin/site-settings", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok || !d.settings) throw new Error();
        const s = d.settings;
        setForm({
          showContact: s.showContact !== false,
          showSupport: s.showSupport !== false,
          contactPhone: s.contactPhone || "+91 8893460358",
          contactEmail: s.contactEmail || "info@krisluxeco.com",
          claimsEmail: s.claimsEmail || "",
        });
      })
      .catch(() => setMessage({ bad: true, text: "Could not load the store contact settings. Please refresh." }));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/site-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not save. Please try again.");
      setMessage({ text: "Store contact saved." });
    } catch (err) {
      setMessage({ bad: true, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const toggle = (key, label, text) => (
    <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
      <span><span className="block text-sm font-medium">{label}</span><span className="block text-sm text-[#6B6560]">{text}</span></span>
      <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} className="w-5 h-5 shrink-0 accent-[#4A6741]" />
    </label>
  );
  const input = (key, label, type) => (
    <label className="block text-sm font-medium space-y-1.5"><span>{label}</span>
      <input type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={field} />
    </label>
  );

  return (
    <Card title="Store contact">
      {form && (
        <form onSubmit={save} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            {input("contactPhone", "Phone customers see", "tel")}
            {input("contactEmail", "Email customers see", "email")}
            <div className="sm:col-span-2">
              {input("claimsEmail", "Email for damage and return claims", "email")}
              <p className="mt-1.5 text-sm text-[#6B6560]">Shown in the claims and returns policy. Leave empty to use the email above.</p>
            </div>
          </div>
          <div className="divide-y divide-[#F0E9DF] border-y border-[#F0E9DF]">
            {toggle("showContact", "Show phone and email", "On the login, sign up and menu screens")}
            {toggle("showSupport", "Show the support form", "On the login, sign up and mobile menu screens")}
          </div>
          <button disabled={busy} className={primary}>{busy && <Loader2 size={15} className="animate-spin" />} Save store contact</button>
        </form>
      )}
      {message && <p role={message.bad ? "alert" : "status"} className={`text-sm ${message.bad ? "text-rose-700" : "text-emerald-800"}`}>{message.text}</p>}
    </Card>
  );
}

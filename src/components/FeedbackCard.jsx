"use client";

import { useState } from "react";
import { Loader2, MessageSquareHeart, Star } from "lucide-react";
import StatusScreen from "@/components/StatusScreen";

const field = "w-full px-3 py-2.5 text-base sm:text-sm bg-white border border-[#D8CFBF] rounded-lg text-[#1C1C1A] placeholder:text-[#7A7369]";
const EMPTY = { rating: 0, message: "", name: "", email: "", website_url: "" };
const WORDS = ["", "Very poor", "Poor", "Okay", "Good", "Excellent"];

/** Goes to the admin inbox (Emails). */
export default function FeedbackCard() {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.rating) return setError("Choose a star rating.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setSent(true);
      setForm(EMPTY);
    } catch (err) {
      setError(err instanceof TypeError ? "No internet connection. Please try again." : err.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <StatusScreen title="Thank you for your feedback" className="w-full h-full" actions={[{ label: "Browse products", href: "/user/products" }, { label: "Send more feedback", onClick: () => setSent(false) }]}>
        <p>Our team reads every message. If you left your email, we may write back.</p>
      </StatusScreen>
    );
  }

  return (
    <form onSubmit={submit} aria-label="Give feedback" className="@container w-full h-full bg-white border border-[#E8DDD0] rounded-2xl p-5 sm:p-8 text-[#1C1C1A] text-left">
      <div className="grid @xl:grid-cols-[1fr_1.4fr] gap-6">
      <div>
        <h2 className="flex items-center gap-2.5 text-2xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}><MessageSquareHeart size={24} className="text-[#4A6741] shrink-0" aria-hidden="true" /> Your feedback</h2>
        <p className="mt-2 text-sm text-[#5C5650]">Tell us about your order, our products or this website.</p>
        <fieldset className="mt-5">
          <legend className="text-sm font-medium">How was your experience?</legend>
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="p-1 cursor-pointer rounded focus-within:ring-2 focus-within:ring-[#4A6741]">
                <input type="radio" name="rating" value={n} checked={form.rating === n} onChange={() => { setForm({ ...form, rating: n }); setError(""); }} className="sr-only" />
                <span className="sr-only">{n} star{n > 1 && "s"}, {WORDS[n]}</span>
                <Star size={30} aria-hidden="true" className={n <= form.rating ? "fill-[#C29B5D] text-[#C29B5D]" : "text-[#B9AE9C]"} />
              </label>
            ))}
          </div>
          <p className="h-5 mt-1 text-sm text-[#5C5650]" aria-hidden="true">{WORDS[form.rating]}</p>
        </fieldset>
      </div>
      <div className="space-y-3">
        <label className="block text-sm font-medium space-y-1.5"><span className="block">Your message</span>
          <textarea required rows={3} maxLength={2000} value={form.message} onChange={set("message")} className={field} />
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block text-sm font-medium space-y-1.5"><span className="block">Name (optional)</span><input value={form.name} maxLength={80} onChange={set("name")} autoComplete="name" className={field} /></label>
          <label className="block text-sm font-medium space-y-1.5"><span className="block">Email (optional)</span><input type="email" value={form.email} maxLength={120} onChange={set("email")} autoComplete="email" className={field} /></label>
        </div>
        <div className="hidden" aria-hidden="true"><input tabIndex={-1} autoComplete="off" name="website_url" value={form.website_url} onChange={set("website_url")} /></div>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <button disabled={busy} className="min-h-11 w-full sm:w-auto px-7 inline-flex items-center justify-center gap-2 rounded-lg bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-semibold disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />} Send feedback</button>
      </div>
      </div>
    </form>
  );
}

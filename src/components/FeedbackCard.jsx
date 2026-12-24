"use client";

import { useState } from "react";
import { Loader2, MessageSquareHeart, Star } from "lucide-react";
import StatusScreen from "@/components/StatusScreen";

const field = "w-full px-3 py-2.5 text-base sm:text-sm bg-white border border-[#D8CFBF] rounded-lg text-[#1C1C1A] placeholder:text-[#7A7369]";
const EMPTY = { rating: 0, message: "", name: "", email: "", website_url: "" };
const WORDS = ["", "Very poor", "Poor", "Okay", "Good", "Excellent"];

/** Goes to the admin inbox (Emails). */
export default function FeedbackCard({ compact = false }) {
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

  if (compact) {
    if (sent) {
      return (
        <div className="bg-white/[0.03] border border-white/10 rounded-lg p-3.5 text-xs text-white/80 flex items-center justify-between gap-3">
          <span>Thank you for your feedback!</span>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-[#C8A97A] hover:underline font-medium cursor-pointer whitespace-nowrap"
          >
            Send again
          </button>
        </div>
      );
    }

    return (
      <form
        onSubmit={submit}
        aria-label="Give feedback"
        className="bg-white/[0.03] border border-white/10 rounded-lg p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-[#C8A97A]">
            <MessageSquareHeart size={14} aria-hidden="true" />
            Your feedback
          </span>
          <div className="flex items-center gap-0.5" role="group" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="p-0.5 cursor-pointer">
                <input
                  type="radio"
                  name="footer-rating"
                  value={n}
                  checked={form.rating === n}
                  onChange={() => {
                    setForm({ ...form, rating: n });
                    setError("");
                  }}
                  className="sr-only"
                />
                <span className="sr-only">{n} star{n > 1 && "s"}, {WORDS[n]}</span>
                <Star
                  size={16}
                  aria-hidden="true"
                  className={n <= form.rating ? "fill-[#C8A97A] text-[#C8A97A]" : "text-white/30 hover:text-white/60"}
                />
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            required
            maxLength={2000}
            value={form.message}
            onChange={set("message")}
            placeholder="Share a quick thought or suggestion..."
            aria-label="Your feedback message"
            className="flex-1 min-w-0 h-9 px-3 text-xs bg-[#141E17] border border-white/15 focus:border-[#C8A97A] outline-none rounded text-white placeholder:text-white/40 transition-colors"
          />
          <div className="hidden" aria-hidden="true">
            <input tabIndex={-1} autoComplete="off" name="website_url" value={form.website_url} onChange={set("website_url")} />
          </div>
          <button
            disabled={busy}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-[#C8A97A] hover:bg-[#d8bb8f] text-[#1C1C1A] text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {busy && <Loader2 size={13} className="animate-spin" />}
            Send
          </button>
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
      </form>
    );
  }

  if (sent) {
    return (
      <StatusScreen title="Thank you for your feedback" className="w-full h-full" actions={[{ label: "Browse products", href: "/user/products" }, { label: "Send more feedback", onClick: () => setSent(false) }]}>
        <p>Our team reads every message. If you left your email, we may write back.</p>
      </StatusScreen>
    );
  }

  return (
    <form onSubmit={submit} aria-label="Give feedback" className="@container w-full h-full bg-white border border-[#E0D6C5] border-t-2 border-t-[#C29B5D] rounded-xl shadow-[0_12px_32px_rgba(13,20,15,0.06)] p-5 sm:p-6 text-[#141E17] text-left flex flex-col justify-between">
      <div className="grid @xl:grid-cols-[1fr_1.45fr] gap-5 items-start">
      <div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C29B5D] font-semibold mb-1.5">
          <MessageSquareHeart size={14} className="text-[#C29B5D] shrink-0" aria-hidden="true" />
          Share Your Voice
        </span>
        <h2 className="text-xl sm:text-2xl text-[#141E17] leading-tight" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
          Your <span className="italic text-[#C29B5D]">feedback</span>
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-[#5C665F]">Tell us about your order, our products or this website.</p>
        <fieldset className="mt-3.5">
          <legend className="text-xs font-medium text-[#141E17]">How was your experience?</legend>
          <div className="mt-1.5 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="p-0.5 cursor-pointer rounded focus-within:ring-2 focus-within:ring-[#C29B5D]">
                <input type="radio" name="rating" value={n} checked={form.rating === n} onChange={() => { setForm({ ...form, rating: n }); setError(""); }} className="sr-only" />
                <span className="sr-only">{n} star{n > 1 && "s"}, {WORDS[n]}</span>
                <Star size={24} aria-hidden="true" className={n <= form.rating ? "fill-[#C29B5D] text-[#C29B5D]" : "text-[#CFC6B7] hover:text-[#C29B5D]"} />
              </label>
            ))}
          </div>
          <p className="h-4 mt-0.5 text-xs text-[#5C665F]" aria-hidden="true">{WORDS[form.rating]}</p>
        </fieldset>
      </div>
      <div className="space-y-2.5">
        <label className="block text-[11px] font-medium text-[#141E17] space-y-1"><span className="block uppercase tracking-wider">Your message</span>
          <textarea required rows={2} maxLength={2000} value={form.message} onChange={set("message")} placeholder="Write your message..." className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D8CFBF] focus:border-[#C29B5D] outline-none rounded-lg text-[#141E17] placeholder:text-[#8C8478] transition-colors" />
        </label>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <label className="block text-[11px] font-medium text-[#141E17] space-y-1"><span className="block uppercase tracking-wider">Name (optional)</span><input value={form.name} maxLength={80} onChange={set("name")} autoComplete="name" className="w-full h-9 px-3 text-sm bg-[#FAF8F5] border border-[#D8CFBF] focus:border-[#C29B5D] outline-none rounded-lg text-[#141E17] placeholder:text-[#8C8478] transition-colors" /></label>
          <label className="block text-[11px] font-medium text-[#141E17] space-y-1"><span className="block uppercase tracking-wider">Email (optional)</span><input type="email" value={form.email} maxLength={120} onChange={set("email")} autoComplete="email" className="w-full h-9 px-3 text-sm bg-[#FAF8F5] border border-[#D8CFBF] focus:border-[#C29B5D] outline-none rounded-lg text-[#141E17] placeholder:text-[#8C8478] transition-colors" /></label>
        </div>
        <div className="hidden" aria-hidden="true"><input tabIndex={-1} autoComplete="off" name="website_url" value={form.website_url} onChange={set("website_url")} /></div>
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <button disabled={busy} className="h-10 w-full sm:w-auto px-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#141E17] hover:bg-[#1E2E23] text-[#FAF8F5] text-xs uppercase tracking-[0.14em] font-semibold transition-colors disabled:opacity-60 cursor-pointer">{busy && <Loader2 size={14} className="animate-spin" />} Send Feedback</button>
      </div>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import StatusScreen from "@/components/StatusScreen";

const STEPS = ["Application", "Screening", "Sample testing", "E-KYC by private invite", "Final approval"];
const HELP = { label: "Contact us", href: "/user/contact-support" };

// status: [tone, title, text, number of finished steps]
const VIEW = {
  applied: ["waiting", "We are reviewing your application", "Our team is checking your products and catalogue. We will email you the result.", 1],
  shortlisted: ["success", "You are shortlisted", "Your products are a good fit. Please send your samples as explained in our message.", 2],
  sample_testing: ["waiting", "Your samples are being tested", "Our quality team is checking finish, durability, moisture resistance and packaging.", 2],
  passed: ["success", "Your samples passed", "We will email you a private link for E-KYC next.", 3],
  invited: ["success", "You are invited to E-KYC", "Check your email for a private link from us. After you send your details, our team checks them.", 3],
  approved: ["welcome", "Welcome to KrisluxECO", "You are now an approved partner. Sign in to see your partner code and orders.", 5],
  rejected: ["problem", "We cannot go forward right now", "Thank you for your interest in KrisluxECO.", null],
};

const field = "w-full h-12 px-3 text-base bg-white border border-[#CFC4B4] rounded-lg text-[#1C1C1A]";

export default function ApplicationStatus({ initialReference }) {
  const [form, setForm] = useState({ reference: initialReference, email: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/partners/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setResult(d);
    } catch (err) {
      setError(err instanceof TypeError ? "No internet connection. Please try again." : err.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const [tone, title, about, finished] = (result && VIEW[result.status]) || [];
  return (
    <main className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A] px-4 pt-32 lg:pt-48 pb-20">
      <div className="max-w-xl mx-auto">
        {result ? (
          <StatusScreen
            tone={tone}
            title={title}
            steps={finished === null ? undefined : STEPS.map((s, i) => [s, i < finished ? "done" : i === finished ? "now" : "next"])}
            actions={[result.status === "approved" ? { label: "Sign in", href: "/login" } : HELP, { label: "Check another", onClick: () => setResult(null) }]}
          >
            <p className="font-semibold text-[#1C1C1A]">{result.organisation}</p>
            <p>{about}</p>
            {result.note && <p className="mt-4 p-4 rounded-lg bg-[#FAF7F2] text-left whitespace-pre-line"><strong className="block text-[#1C1C1A]">Message from our team</strong>{result.note}</p>}
          </StatusScreen>
        ) : (
          <form onSubmit={submit} className="bg-white border border-[#CFC4B4] rounded-2xl p-6 sm:p-8 space-y-5">
            <div>
              <h1 className="text-3xl leading-tight" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>Check your partner application</h1>
              <p className="mt-2 text-[#4A4540]">Your reference ID is in the email we sent when you applied.</p>
            </div>
            <label className="block font-medium space-y-1.5"><span className="block">Reference ID</span><input required value={form.reference} onChange={set("reference")} placeholder="KLX-APP-7QH4M2" autoCapitalize="characters" autoComplete="off" spellCheck={false} className={`${field} font-mono`} /></label>
            <label className="block font-medium space-y-1.5"><span className="block">Email you applied with</span><input required type="email" value={form.email} onChange={set("email")} autoComplete="email" className={field} /></label>
            {error && <p role="alert" className="text-rose-700">{error}</p>}
            <button disabled={busy} className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E4632] hover:bg-[#16362a] text-white font-semibold disabled:opacity-60">{busy && <Loader2 size={17} className="animate-spin" />} See my status</button>
          </form>
        )}
      </div>
    </main>
  );
}

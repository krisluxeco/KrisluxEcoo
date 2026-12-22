"use client";

import { useState, useEffect } from "react";
import { Phone, Mail, LifeBuoy, Send, CheckCircle2, Loader2, ChevronDown } from "lucide-react";

const DEFAULT_SETTINGS = {
  showContact: true,
  showSupport: true,
  contactPhone: "+91 8893460358",
  contactEmail: "infokrisluxeco@gmail.com",
};

export default function ContactSupportWidget({ variant = "auth", settings: externalSettings = null }) {
  const [fetchedSettings, setFetchedSettings] = useState(DEFAULT_SETTINGS);
  const [supportOpen, setSupportOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "Account & Access Support",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (externalSettings) return;
    let ignore = false;
    fetch("/api/site-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!ignore && data) setFetchedSettings(data);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [externalSettings]);

  const settings = externalSettings || fetchedSettings;

  const showContact = settings?.showContact !== false;
  const showSupport = settings?.showSupport !== false;

  if (!showContact && !showSupport) return null;

  const phone = settings?.contactPhone || DEFAULT_SETTINGS.contactPhone;
  const email = settings?.contactEmail || DEFAULT_SETTINGS.contactEmail;
  const cleanTel = phone.replace(/\s+/g, "");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send support request.");
      setSubmitted(true);
      setForm({
        name: "",
        email: "",
        phone: "",
        subject: "Account & Access Support",
        message: "",
      });
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const containerCls =
    variant === "mobile"
      ? "mt-4 p-4 bg-white border border-[#EAE3D6] rounded-[2px] shadow-sm"
      : "mt-4 p-3.5 bg-white/85 backdrop-blur-sm border border-[#E8DDD0] rounded-xl shadow-xs";

  return (
    <div className={containerCls}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[10px] tracking-[0.18em] uppercase font-bold text-[#C29B5D]">
          {showContact && showSupport
            ? "Contact & Support"
            : showContact
            ? "Direct Contact"
            : "Customer Support"}
        </p>
        {showSupport && (
          <button
            type="button"
            onClick={() => {
              setSupportOpen((v) => !v);
              setSubmitted(false);
              setError("");
            }}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#4A6741] hover:text-[#1C1C1A] transition-colors cursor-pointer"
          >
            <LifeBuoy size={14} className="text-[#C29B5D]" />
            <span>{supportOpen ? "Hide Support Form" : "Support Form"}</span>
            <ChevronDown
              size={13}
              className={`transition-transform duration-200 ${supportOpen ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>

      {showContact && (
        <div
          className={
            variant === "mobile"
              ? "flex flex-col gap-2 text-xs text-[#1C1C1A]"
              : "flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-[#1C1C1A]"
          }
        >
          <a
            href={`tel:${cleanTel}`}
            className="flex items-center gap-2 font-semibold hover:text-[#C29B5D] transition-colors"
          >
            <Phone size={13} className="text-[#C29B5D] flex-shrink-0" />
            <span>{phone}</span>
          </a>
          <a
            href={`mailto:${email}`}
            className="flex items-center gap-2 text-[#424843] hover:text-[#C29B5D] transition-colors"
          >
            <Mail size={13} className="text-[#C29B5D] flex-shrink-0" />
            <span className="truncate">{email}</span>
          </a>
        </div>
      )}

      {showSupport && supportOpen && (
        <div className={showContact ? "mt-4 pt-4 border-t border-[#EAE3D6]" : "mt-1"}>
          {submitted ? (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#4A6741]/10 border border-[#4A6741]/25 text-xs text-[#1C1C1A]">
              <CheckCircle2 size={16} className="text-[#4A6741] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#4A6741]">Support request sent</p>
                <p className="text-[#6B6560] mt-0.5">
                  Our team has received your message and will reply shortly.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your Name *"
                  className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg text-[#1C1C1A] placeholder:text-[#9E9088] focus:outline-none focus:border-[#C29B5D]"
                />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Email Address *"
                  className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg text-[#1C1C1A] placeholder:text-[#9E9088] focus:outline-none focus:border-[#C29B5D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Phone / WhatsApp (Optional)"
                  className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg text-[#1C1C1A] placeholder:text-[#9E9088] focus:outline-none focus:border-[#C29B5D]"
                />
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Subject *"
                  className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg text-[#1C1C1A] placeholder:text-[#9E9088] focus:outline-none focus:border-[#C29B5D]"
                />
              </div>

              <textarea
                required
                rows={3}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="How can we help you? *"
                className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg text-[#1C1C1A] placeholder:text-[#9E9088] focus:outline-none focus:border-[#C29B5D] resize-none"
              />

              {error && <p className="text-[11px] text-rose-600">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#1C1C1A] hover:bg-[#333] text-white text-[11px] font-semibold uppercase tracking-wider py-2.5 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send size={13} className="text-[#C8A97A]" />
                    Submit Support Request
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

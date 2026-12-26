"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  Loader2,
  MessageCircle,
  ArrowRight,
  LifeBuoy,
} from "lucide-react";
import StatusScreen from "@/components/StatusScreen";

const serif = "var(--font-playfair), Georgia, serif";
const sans = "var(--font-montserrat), sans-serif";

export default function ContactSupportPage() {
  const [settings, setSettings] = useState({
    showContact: true,
    showSupport: true,
    contactPhone: "+91 8893460358",
    contactEmail: "info@krisluxeco.com",
  });
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "General & Order Support",
    customSubject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    fetch("/api/site-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!ignore && data) setSettings(data);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  const phone = settings.contactPhone || "+91 8893460358";
  const email = settings.contactEmail || "info@krisluxeco.com";
  const cleanTel = phone.replace(/\s+/g, "");
  const waNumber = cleanTel.replace(/^\+/, "");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, subject: form.subject === "Others" ? form.customSubject : form.subject }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit support request.");
      setSubmitted(true);
      setForm({
        name: "",
        email: "",
        phone: "",
        subject: "General & Order Support",
    customSubject: "",
        message: "",
      });
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF8F5] text-[#141E17]" style={{ fontFamily: sans }}>
      {/* Hero Banner */}
      <section className="bg-[#0D140F] text-[#FAF8F5] pt-36 pb-16 px-6 border-b border-[#C29B5D]/20">
        <div className="max-w-5xl mx-auto text-center">
          <span className="inline-block text-[10px] font-mono tracking-[0.24em] uppercase text-[#C29B5D] font-bold mb-3">
            KrisluxECO Concierge &amp; Help Desk
          </span>
          <h1
            className="text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-tight"
            style={{ fontFamily: serif }}
          >
            Contact &amp; <span className="italic text-[#C29B5D]">Support</span>
          </h1>
          <div className="h-[1.5px] w-16 bg-gradient-to-r from-transparent via-[#C29B5D] to-transparent mx-auto my-5" />
          <p className="text-xs sm:text-sm text-[#FAF8F5]/75 max-w-2xl mx-auto leading-relaxed font-light">
            Reach our artisan partnerships team, track shipments, request custom commissions, or submit a support ticket directly to our operations desk.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16 px-4 sm:px-8 lg:px-12 max-w-[1440px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Direct Contact Channels & Atelier Info */}
          <div className="contents lg:block lg:col-span-5 lg:space-y-6">
            {settings.showContact && (
              <div className="bg-white border border-[#EAE3D6] border-t-2 border-t-[#C29B5D] rounded-[2px] p-6 sm:p-8 shadow-sm space-y-5 order-1">
                <div>
                  <span className="text-[10px] font-mono tracking-[0.2em] uppercase text-[#C29B5D] font-bold block mb-1">
                    Direct Channels
                  </span>
                  <h2 className="text-2xl font-normal text-[#141E17]" style={{ fontFamily: serif }}>
                    Speak With Our Team
                  </h2>
                </div>

                <div className="space-y-3 text-xs">
                  <a
                    href={`tel:${cleanTel}`}
                    className="flex items-center gap-3.5 p-3.5 bg-[#FAF8F5] border border-[#EAE3D6] hover:border-[#C29B5D] rounded-[2px] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#141E17] text-[#C29B5D] flex items-center justify-center shrink-0">
                      <Phone size={15} />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#7A7369] block">
                        Helpline / Phone
                      </span>
                      <span className="font-bold text-sm text-[#141E17]">{phone}</span>
                    </div>
                  </a>

                  <a
                    href={`mailto:${email}`}
                    className="flex items-center gap-3.5 p-3.5 bg-[#FAF8F5] border border-[#EAE3D6] hover:border-[#C29B5D] rounded-[2px] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#141E17] text-[#C29B5D] flex items-center justify-center shrink-0">
                      <Mail size={15} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#7A7369] block">
                        Support Email
                      </span>
                      <span className="font-bold text-sm text-[#141E17] truncate block">{email}</span>
                    </div>
                  </a>

                  <a
                    href={`https://wa.me/${waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3.5 p-3.5 bg-[#25D366]/10 border border-[#25D366]/30 hover:bg-[#25D366]/15 rounded-[2px] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0">
                      <MessageCircle size={15} />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#3E634A] block">
                        WhatsApp Business
                      </span>
                      <span className="font-bold text-sm text-[#141E17]">Chat on WhatsApp →</span>
                    </div>
                  </a>

                  <a
                    href="https://whatsapp.com/channel/0029Vb9dvrxAInPqWKbImU0Y"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3.5 p-3.5 bg-[#FAF8F5] border border-[#EAE3D6] hover:border-[#25D366] rounded-[2px] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#141E17] text-[#25D366] flex items-center justify-center shrink-0">
                      <MessageCircle size={15} />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#7A7369] block">
                        Updates &amp; New Drops
                      </span>
                      <span className="font-bold text-sm text-[#141E17]">Follow WhatsApp Channel →</span>
                    </div>
                  </a>
                </div>
              </div>
            )}

            <div className="bg-white border border-[#EAE3D6] rounded-[2px] p-6 sm:p-8 shadow-sm space-y-4 text-xs text-[#424843] order-3">
              <div className="flex items-start gap-3">
                <MapPin size={16} className="text-[#C29B5D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#141E17] uppercase tracking-wider text-[11px] mb-1">
                    Registered Atelier &amp; Hub
                  </p>
                  <p>Teghra, Begusarai, Bihar, India — 851113</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-3 border-t border-[#F4EFE6]">
                <Clock size={16} className="text-[#C29B5D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#141E17] uppercase tracking-wider text-[11px] mb-1">
                    Support Hours
                  </p>
                  <p>Monday – Saturday · 9:30 AM – 6:30 PM IST</p>
                </div>
              </div>
            </div>

            <div className="bg-[#0D140F] text-[#FAF8F5] rounded-[2px] p-6 border border-[#C29B5D]/25 space-y-3 order-4">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C29B5D] font-bold">
                Quick Self-Service
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <Link href="/track" className="flex items-center justify-between p-2.5 bg-white/5 hover:bg-white/10 rounded-[2px]">
                  <span>Track Order</span>
                  <ArrowRight size={13} className="text-[#C29B5D]" />
                </Link>
                <Link href="/user/bulk-order" className="flex items-center justify-between p-2.5 bg-white/5 hover:bg-white/10 rounded-[2px]">
                  <span>Bulk Order</span>
                  <ArrowRight size={13} className="text-[#C29B5D]" />
                </Link>
                <Link href="/user/custom-design" className="flex items-center justify-between p-2.5 bg-white/5 hover:bg-white/10 rounded-[2px]">
                  <span>Custom Design</span>
                  <ArrowRight size={13} className="text-[#C29B5D]" />
                </Link>
                <Link href="/faq" className="flex items-center justify-between p-2.5 bg-white/5 hover:bg-white/10 rounded-[2px]">
                  <span>FAQs</span>
                  <ArrowRight size={13} className="text-[#C29B5D]" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Support Ticket Form */}
          <div className="order-2 lg:order-none lg:col-span-7">
            <div className="bg-white border border-[#EAE3D6] border-t-2 border-t-[#C29B5D] rounded-[2px] p-6 sm:p-10 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#F4EFE6] pb-4 mb-6">
                <div>
                  <h2 className="text-2xl font-normal text-[#141E17]" style={{ fontFamily: serif }}>
                    Send a Support Request
                  </h2>
                  <p className="text-xs text-[#7A7369] mt-0.5">
                    Our concierge team responds to all inquiries within 24 business hours.
                  </p>
                </div>
                <LifeBuoy size={22} className="text-[#C29B5D]" />
              </div>

              {!settings.showSupport ? (
                <p className="text-sm text-[#6B6560] py-8 text-center">
                  Online support form is currently disabled by Admin. Please use our direct phone or email channels.
                </p>
              ) : submitted ? (
                <StatusScreen
                  plain
                  title="Message received"
                  steps={[["Message sent", "done"], ["Our team reads it", "now"], ["Reply by email within 24 business hours", "next"]]}
                  actions={[{ label: "Back to home", href: "/" }, { label: "Send another message", onClick: () => setSubmitted(false) }]}
                >
                  <p>Thank you for writing to us. We also emailed you a copy.</p>
                </StatusScreen>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#7A7369] font-bold mb-1.5">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Ananya Roy"
                        className="w-full text-xs bg-[#FAF8F5] border border-[#EAE3D6] rounded-[2px] px-3.5 py-3 focus:outline-none focus:border-[#C29B5D]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#7A7369] font-bold mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="you@company.com"
                        className="w-full text-xs bg-[#FAF8F5] border border-[#EAE3D6] rounded-[2px] px-3.5 py-3 focus:outline-none focus:border-[#C29B5D]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#7A7369] font-bold mb-1.5">
                        Phone / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 8893460358"
                        className="w-full text-xs bg-[#FAF8F5] border border-[#EAE3D6] rounded-[2px] px-3.5 py-3 focus:outline-none focus:border-[#C29B5D]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#7A7369] font-bold mb-1.5">
                        Topic / Subject *
                      </label>
                      <select
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                        className="w-full text-xs bg-[#FAF8F5] border border-[#EAE3D6] rounded-[2px] px-3.5 py-3 focus:outline-none focus:border-[#C29B5D]"
                      >
                        <option>General &amp; Order Support</option>
                        <option>Bulk / Wholesale Inquiry</option>
                        <option>Custom Design Consultation</option>
                        <option>Shipment Tracking &amp; Delivery</option>
                        <option>Account &amp; KYC Verification</option>
                        <option>Partner &amp; Manufacturer Onboarding</option>
                        <option value="Others">Others (type your own)</option>
                      </select>
                      {form.subject === "Others" && (
                        <input
                          type="text"
                          required
                          maxLength={150}
                          aria-label="Type your subject"
                          value={form.customSubject}
                          onChange={(e) => setForm({ ...form, customSubject: e.target.value })}
                          placeholder="Type your subject"
                          className="mt-2 w-full text-xs bg-[#FAF8F5] border border-[#EAE3D6] rounded-[2px] px-3.5 py-3 focus:outline-none focus:border-[#C29B5D]"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#7A7369] font-bold mb-1.5">
                      Message *
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder="Describe how we can assist you..."
                      className="w-full text-xs bg-[#FAF8F5] border border-[#EAE3D6] rounded-[2px] px-3.5 py-3 focus:outline-none focus:border-[#C29B5D] resize-none"
                    />
                  </div>

                  {error && <p className="text-xs text-rose-600">{error}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#C29B5D] hover:bg-[#D4AD6F] text-[#0D140F] font-bold text-xs uppercase tracking-[0.18em] py-4 rounded-[2px] transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        Submit Support Request
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

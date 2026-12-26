"use client";

import { useArtisans } from "@/context/ArtisansContext";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import { signIn } from "next-auth/react";
import StatusScreen from "@/components/StatusScreen";
import AccountTypePicker, { SupplierNote } from "@/components/AccountTypePicker";
import ContactSupportWidget from "@/components/ContactSupportWidget";

// ─── Shared Typography Helpers ─────────────────────────────────────────────────
const serif = "var(--font-playfair), Georgia, serif";
const sans = "var(--font-montserrat), sans-serif";

// ─── Floating Leaf Particle (reused from home) ─────────────────────────────────
function Leaf({ style }) {
  return (
    <motion.div
      className="absolute pointer-events-none select-none text-[#4A6741]"
      style={style}
      animate={{
        y: ["0%", "-120vh"],
        rotate: [0, 360],
        x: [0, style.drift ?? 30, 0],
        opacity: [0, 0.16, 0.09, 0],
      }}
      transition={{
        duration: style.dur ?? 14,
        repeat: Infinity,
        delay: style.delay ?? 0,
        ease: "linear",
      }}
    >
      <svg
        width={style.size ?? 16}
        height={style.size ?? 16}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 4-8 4 .83-.83 3-2.67 4-5-2.5 1-5.33 2.5-7 4.5C9 8 8.5 11 9 14c-1-1.5-1.5-4-1-6-2 2-3 6-3 8a8 8 0 0 0 8 8c4-2 5-9 4-16z" />
      </svg>
    </motion.div>
  );
}

const leaves = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  style: {
    left: `${(i * 9.7 + 4) % 100}%`,
    bottom: "-5%",
    size: 11 + (i % 5) * 4,
    dur: 11 + (i % 6) * 2,
    delay: i * 1.1,
    drift: -18 + (i % 4) * 16,
  },
}));

// ─── Eyebrow (matches home) ─────────────────────────────────────────────────────
function Eyebrow({ children, light = false }) {
  return (
    <div className="flex items-center justify-center gap-3 mb-3">
      <span
        className={`h-px w-8 ${light ? "bg-[#C8A97A]/50" : "bg-[#C8A97A]/60"}`}
      />
      <p
        className="text-xs tracking-[0.25em] uppercase text-[#C8A97A]"
        style={{ fontFamily: sans }}
      >
        {children}
      </p>
      <span
        className={`h-px w-8 ${light ? "bg-[#C8A97A]/50" : "bg-[#C8A97A]/60"}`}
      />
    </div>
  );
}

// ─── Floating label input ──────────────────────────────────────────────────────
function FloatField({ label, type = "text", icon, name, autoComplete }) {
  const [focused, setFocused] = useState(false);
  const [value, setValue] = useState("");

  return (
    <div
      className={`relative flex items-end gap-3 border-b pb-2 transition-all duration-300 ${focused ? "border-[#1C1C1A]" : "border-[#E8DDD0]"}`}
      style={{ height: 58 }}
    >
      <span className={`shrink-0 mb-1 transition-colors duration-300 ${focused ? "text-[#1C1C1A]" : "text-[#9E9088]"}`}>
        {icon}
      </span>

      <div className="relative flex-1 h-full flex items-end">
        <input
          id={name}
          name={name}
          type={type}
          autoComplete={autoComplete}
          placeholder=" "
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setValue(e.target.value)}
          className="peer w-full bg-transparent outline-none text-[#1C1C1A] text-[15px]"
          style={{ fontFamily: sans }}
        />
        <label
          htmlFor={name}
          className="absolute left-0 bottom-1 origin-left select-none pointer-events-none transition-all duration-200 ease-out text-[#9E9088] uppercase tracking-[0.15em] text-[10px] peer-focus:-translate-y-[24px] peer-focus:scale-100 peer-focus:text-[#1C1C1A] peer-[:not(:placeholder-shown)]:-translate-y-[24px] peer-[:not(:placeholder-shown)]:scale-100"
          style={{ fontFamily: sans }}
        >
          {label}
        </label>
      </div>
    </div>
  );
}

// ─── Password field with visibility toggle ─────────────────────────────────────
function PasswordField({ label, name }) {
  const [focused, setFocused] = useState(false);
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);

  return (
    <div
      className={`relative flex items-end gap-3 border-b pb-2 transition-all duration-300 ${focused ? "border-[#1C1C1A]" : "border-[#E8DDD0]"}`}
      style={{ height: 58 }}
    >
      <span className={`shrink-0 mb-1 transition-colors duration-300 ${focused ? "text-[#1C1C1A]" : "text-[#9E9088]"}`}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="4" y="11" width="16" height="9" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </span>

      <div className="relative flex-1 h-full flex items-end">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          placeholder=" "
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setValue(e.target.value)}
          className="peer w-full bg-transparent outline-none text-[#1C1C1A] text-[15px]"
          style={{ fontFamily: sans }}
        />
        <label
          htmlFor={name}
          className="absolute left-0 bottom-1 origin-left select-none pointer-events-none transition-all duration-200 ease-out text-[#9E9088] uppercase tracking-[0.15em] text-[10px] peer-focus:-translate-y-[24px] peer-focus:scale-100 peer-focus:text-[#1C1C1A] peer-[:not(:placeholder-shown)]:-translate-y-[24px] peer-[:not(:placeholder-shown)]:scale-100"
          style={{ fontFamily: sans }}
        >
          {label}
        </label>
      </div>

      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="shrink-0 mb-1 text-[#9E9088] hover:text-[#1C1C1A] transition-colors duration-200"
        aria-label="Toggle password visibility"
      >
        {visible ? (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
        ) : (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
        )}
      </button>
    </div>
  );
}

// ─── Password strength meter ───────────────────────────────────────────────────
function StrengthMeter() {
  // Purely decorative UI state for the design — no validation logic wired up
  const [level] = useState(2); // 0–4
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"];
  const colors = ["#E8DDD0", "#D98C5F", "#C8A97A", "#8FBD84", "#4A6741"];

  return (
    <div className="flex items-center gap-3 px-1">
      <div className="flex gap-1.5 flex-1">
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={i}
            className="h-1 flex-1 rounded-full bg-[#E8DDD0] overflow-hidden"
          >
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: colors[level] }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: i < level ? 1 : 0 }}
              transition={{ duration: 0.4, delay: i * 0.08, ease: "easeOut" }}
            />
          </motion.div>
        ))}
      </div>
      <span
        className="text-[11px] tracking-wide uppercase shrink-0"
        style={{ fontFamily: sans, color: colors[level] }}
      >
        {labels[level]}
      </span>
    </div>
  );
}

// ─── Eco Jokes Component ────────────────────────────────────────────────────────
const ecoJokes = [
  "Why did the eco-friendly product break up with plastic? It just wasn't sustainable. 💔♻️",
  "Logging you in... faster than our products biodegrade! ⏳🍃",
  "Don't worry, your password is as secure as our commitment to the earth. 🌍🔒",
  "Zero plastic, 100% Eco-Luxury... and a 0% chance we'd sell your data. 🤫✨",
  "Why are sustainable products so calm? Because they have a lot of inner peace! 🧘‍♀️🌿",
];

function EcoJokeAnimation() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % ecoJokes.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mt-8 p-5 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 relative overflow-hidden min-h-[140px] flex flex-col items-center justify-center gap-4">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#8FBD84] to-transparent opacity-50" />
      
      {/* Humorous Eco Meme Illustration */}
      <motion.div
        initial={{ rotate: -5, scale: 0.9 }}
        animate={{ rotate: 5, scale: 1 }}
        transition={{ duration: 2, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
      >
        <img 
          src="/images/eco-meme.png" 
          alt="Eco friendly meme" 
          className="w-16 h-16 rounded-full object-cover border-2 border-[#8FBD84]/40"
        />
      </motion.div>

      <AnimatePresence mode="wait">
        <motion.p
          key={index}
          initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
          transition={{ duration: 0.5 }}
          className="text-[#E8DDD0] text-sm text-center leading-relaxed font-medium"
          style={{ fontFamily: sans }}
        >
          {ecoJokes[index]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

// ─── Google Button ──────────────────────────────────────────────────────────────
function GoogleButton({ type }) {
  return (
    <motion.button
      onClick={() => signIn("google", { callbackUrl: `/post-login${type ? `?type=${type}` : ""}` })}
      type="button"
      whileHover={{
        scale: 1.015,
        y: -1,
        boxShadow: "0 10px 30px rgba(28,28,26,0.08)",
      }}
      whileTap={{ scale: 0.98 }}
      className="w-full flex items-center justify-center gap-3 rounded-2xl border border-[#E8DDD0] bg-white px-5 py-4 text-sm font-medium text-[#1C1C1A] transition-all"
      style={{ fontFamily: sans }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.69-2.26 1.1-3.71 1.1-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.14A6.96 6.96 0 0 1 5.43 12c0-.74.13-1.46.36-2.14V7.02H2.18A11.93 11.93 0 0 0 1 12c0 1.92.46 3.74 1.18 5.34l3.66-2.84z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.02l3.66 2.84c.87-2.6 3.3-4.48 6.16-4.48z"
        />
      </svg>
      Continue with Google
    </motion.button>
  );
}

// ─── Main Register Page ────────────────────────────────────────────────────────
export default function RegisterPage() {
  const artisans = useArtisans();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const [type, setType] = useState("buyer"); // most people signing up here are buyers

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const body = {
      firstName: formData.get("firstName")?.toString().trim() ?? "",
      lastName: formData.get("lastName")?.toString().trim() ?? "",
      email: formData.get("email")?.toString().trim() ?? "",
      password: formData.get("password")?.toString() ?? "",
      accountType: type,
    };

    if (!type) {
      setError("Choose what describes you.");
      setLoading(false);
      return;
    }

    if (!body.firstName || !body.lastName || !body.email || !body.password) {
      setError("Please fill in all fields.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post("/api/auth/register", body);
      const data = response.data;
      setLoading(false);

      if (!(response.status >= 200 && response.status < 300)) {
        setError(data.message || "Unable to register. Please try again.");
        return;
      }

      setCreated(body.firstName);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      setLoading(false);
      const message =
        err && err.response && err.response.data && err.response.data.message
          ? err.response.data.message
          : err instanceof Error
            ? err.message
            : "Unable to register. Please try again.";
      setError(message);
    }
  };
  if (created) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] flex items-center justify-center px-4 py-28" style={{ fontFamily: sans }}>
        <StatusScreen
          tone="welcome"
          title={`Welcome, ${created}`}
          className="w-full max-w-lg"
          steps={type === "buyer" ? [["Account created", "done"], ["Sign in", "now"], ["Verify your business, any time before your first delivery", "next"]] : undefined}
          actions={[{ label: "Sign in", href: type === "buyer" ? "/login?callbackUrl=/user/profile" : "/login" }]}
        >
          <p>Your KrisluxECO account is ready. Sign in to save products, ask for prices and follow your orders.</p>
        </StatusScreen>
      </main>
    );
  }
  return (
    <main
      className="relative min-h-screen bg-[#FAF7F2] text-[#1C1C1A] overflow-hidden"
      style={{ fontFamily: sans }}
    >
      {/* Google Fonts */}
      <style>{`
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500&family=DM+Sans:wght@300;400;500;600&display=swap');

  input:-webkit-autofill,
  input:-webkit-autofill:hover,
  input:-webkit-autofill:focus,
  input:-webkit-autofill:active {
    -webkit-text-fill-color: #1C1C1A !important;
    caret-color: #1C1C1A !important;
    transition: background-color 5000s ease-in-out 0s;
    box-shadow: 0 0 0px 1000px transparent inset !important;
  }
`}</style>

      <div className="relative min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
        {/* ─────────────────────────────────────────────────────────────────────
            LEFT — Editorial / brand panel
        ───────────────────────────────────────────────────────────────────── */}
        <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#1C1C1A] px-14 py-12">
          {/* Background image with overlay, matching hero treatment */}
          <div className="absolute inset-0">
            <motion.div
              initial={{ scale: 1.08, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 1.8, ease: "easeOut" }}
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage:
                  "url(/images/sustainability_hero_2.png)",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C1C1A] via-[#1C1C1A]/60 to-transparent" />
            <div className="absolute inset-0 bg-black/30" />
          </div>

          {/* Ambient floating leaves */}
          <div className="absolute inset-0 z-[1]">
            {leaves.map((l) => (
              <Leaf key={l.id} style={l.style} />
            ))}
          </div>

          {/* Soft glow */}
          <motion.div
            animate={{ x: [0, 40, 0], y: [0, -25, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-32 -left-32 w-[420px] h-[420px] rounded-full blur-[140px] opacity-25"
            style={{
              background:
                "radial-gradient(circle, #8FBD84 0%, transparent 70%)",
            }}
          />

          {/* Spacer where logo used to be so bottom/middle content stays balanced */}
          <div className="relative z-10" />

          {/* Editorial copy block */}
          <div className="relative z-10 max-w-md">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 text-white text-xs tracking-widest uppercase px-4 py-2 rounded-full mb-7"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#8FBD84] animate-pulse" />
              Join the circle
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: 0.25,
                ease: [0.25, 0.46, 0.45, 0.94],
              }}
              className="leading-[1.08] text-white mb-6"
              style={{
                fontFamily: serif,
                fontSize: "clamp(2.4rem, 4vw, 3.2rem)",
              }}
            >
              <span className="block font-light">
                Begin your{" "}
                <span className="italic font-normal text-[#C8A97A]">
                  sustainable
                </span>
              </span>
              <span className="block font-semibold">story with us</span>
            </motion.h1>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.6, delay: 0.55 }}
              className="h-[2px] w-14 bg-[#C8A97A] mb-6 origin-left"
            />

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.5 }}
              className="text-white/70 text-[15px] leading-relaxed"
            >
              Create an account to track orders, save your favourite pieces, and
              unlock B2B pricing on every handcrafted collection.
            </motion.p>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.6 }}
            >
              <EcoJokeAnimation />
            </motion.div>
          </div>

          {/* Bottom trust strip */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.8 }}
            className="relative z-10 flex items-center gap-6 flex-wrap"
          >
            {[`${artisans} Women Artisans`, "10 Natural Fibers", "Zero Plastic"].map(
              (item, i) => (
                <div key={item} className="flex items-center gap-2">
                  {i !== 0 && (
                    <span className="h-1 w-1 rounded-full bg-white/30" />
                  )}
                  <span className="text-[11px] uppercase tracking-[0.18em] text-white/55">
                    {item}
                  </span>
                </div>
              ),
            )}
          </motion.div>
        </section>

        {/* ─────────────────────────────────────────────────────────────────────
            RIGHT — Form panel
        ───────────────────────────────────────────────────────────────────── */}
        <section className="relative flex items-center justify-center px-6 sm:px-10 py-8 lg:py-5">
          {/* Faint ambient leaves for mobile/full-width too */}
          <div className="absolute inset-0 z-0 lg:hidden opacity-60">
            {leaves.slice(0, 6).map((l) => (
              <Leaf key={l.id} style={l.style} />
            ))}
          </div>

          {/* Subtle radial glow behind the card */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-[520px] h-[520px] rounded-full blur-[120px] opacity-[0.06] bg-[#4A6741]" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="relative z-10 w-full max-w-[440px]"
          >
            {/* Brand logo on top, KrisluxECO below (replaces Create Account eyebrow) */}
            <div className="flex flex-col items-center justify-center gap-1.5 mb-3">
              <div className="relative w-14 h-11 flex-shrink-0">
                <Image
                  src="/logotrans.png"
                  alt="KrisluxECO Logo"
                  width={120}
                  height={90}
                  className="w-full h-full object-contain drop-shadow-[0_2px_10px_rgba(218,165,32,0.35)]"
                />
              </div>
              <span
                className="font-semibold text-[#1C1C1A] tracking-wide"
                style={{ fontFamily: serif, fontSize: "1.2rem" }}
              >
                Krislux<span className="text-[#4A6741]">ECO</span>
              </span>
            </div>

            {/* Heading */}
            <h2
              className="text-center text-[clamp(1.9rem,4vw,2.5rem)] leading-tight font-light mb-2"
              style={{ fontFamily: serif }}
            >
              <span className="text-[#1C1C1A]">Join the </span>
              <span className="italic text-[#4A6741]">community</span>
            </h2>
            <p className="text-center text-[13.5px] text-[#9E9088] mb-5">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-[#4A6741] font-medium hover:underline underline-offset-2"
              >
                Sign in
              </Link>
            </p>

            <div className="mb-5">
              <AccountTypePicker value={type} onChange={(t) => { setType(t); setError(""); }} disabled={loading} />
              {type === "supplier" && (
                <SupplierNote>
                  <Link href="/partners#apply" className="flex items-center justify-center min-h-11 px-4 rounded-lg bg-[#4A6741] hover:bg-[#3d5636] text-white font-semibold">
                    Start partner application
                  </Link>
                </SupplierNote>
              )}
            </div>

            {type !== "supplier" && (<>
            {/* Google Sign-up */}
            <GoogleButton type={type} />

            {/* Divider */}
            <div className="flex items-center gap-4 my-4">
              <span className="h-px flex-1 bg-[#E8DDD0]" />
              <span
                className="text-[11px] tracking-[0.2em] uppercase text-[#B7AFA4]"
                style={{ fontFamily: sans }}
              >
                or sign up with email
              </span>
              <span className="h-px flex-1 bg-[#E8DDD0]" />
            </div>

            {/* Form */}
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid grid-cols-2 gap-4">
                <FloatField
                  label="First name"
                  name="firstName"
                  autoComplete="given-name"
                  icon={
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
                    </svg>
                  }
                />
                <FloatField
                  label="Last name"
                  name="lastName"
                  autoComplete="family-name"
                  icon={
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
                    </svg>
                  }
                />
              </div>

              <FloatField
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                icon={
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                }
              />

              <div>
                <PasswordField label="Password" name="password" />
                <div className="mt-3">
                  <StrengthMeter />
                </div>
              </div>

              {error ? (
                <div className="rounded-2xl bg-[#FAD4D6] px-4 py-3 text-sm text-[#8B1C1C]">
                  {error}
                </div>
              ) : null}

              {/* Terms checkbox */}
              <label className="flex items-start gap-3 pt-2 cursor-pointer select-none">
                <span className="relative mt-0.5 shrink-0">
                  <input type="checkbox" className="peer sr-only" />
                  <span className="flex items-center justify-center w-[18px] h-[18px] rounded-md border-2 border-[#D8CFC2] bg-white peer-checked:bg-[#4A6741] peer-checked:border-[#4A6741] transition-all duration-200">
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="white"
                      strokeWidth="3"
                      className="opacity-0 peer-checked:opacity-100"
                    >
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                </span>
                <span
                  className="text-[13px] text-[#6B6560] leading-relaxed"
                  style={{ fontFamily: sans }}
                >
                  I agree to the{" "}
                  <Link
                    href="/terms-and-conditions"
                    className="text-[#4A6741] font-medium hover:underline underline-offset-2"
                  >
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/privacy-policy"
                    className="text-[#4A6741] font-medium hover:underline underline-offset-2"
                  >
                    Privacy Policy
                  </Link>
                </span>
              </label>

              {/* Submit */}
              <motion.button
                type="submit"
                disabled={loading}
                className="group relative w-full flex items-center justify-center gap-4 bg-[#1C1C1A] text-white px-8 py-3.5 overflow-hidden transition-all hover:bg-[#333] mt-5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="relative z-10 text-[11px] uppercase tracking-[0.3em] font-medium" style={{ fontFamily: sans }}>
                  {loading ? "Creating account..." : "Create Account"}
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="relative z-10 text-[#C8A97A] transform group-hover:translate-x-1 transition-transform">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </motion.button>
            </form>
            </>)}

            {/* Bottom gold rule, mirrors home section underlines */}
            <div className="flex items-center justify-center gap-3 mt-5">
              <span className="h-px w-8 bg-[#C8A97A]/50" />
              <span className="text-[10px] tracking-[0.25em] uppercase text-[#C8A97A]">
                Handcrafted · Sustainable
              </span>
              <span className="h-px w-8 bg-[#C8A97A]/50" />
            </div>

            <ContactSupportWidget variant="auth" />
          </motion.div>
        </section>
      </div>
    </main>
  );
}

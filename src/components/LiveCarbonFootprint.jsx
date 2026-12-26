"use client";

import Link from "next/link";
import { Leaf, Trees, Users, Repeat, Activity, Sparkles, Info, ArrowUpRight } from "lucide-react";
import { useArtisans } from "@/context/ArtisansContext";

const serif = "var(--font-playfair), Georgia, serif";
const sans = "var(--font-montserrat), sans-serif";

const oneDecimal = (n) => Number(n).toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Estimated impact section. `impact` comes from getImpact() so every page shows the same numbers. */
export default function LiveCarbonFootprint({ impact }) {
  const artisans = useArtisans();
  if (!impact) return null;

  const cards = [
    { icon: Activity, label: "Methane Prevented", value: impact.methaneKg, unit: "KG CH₄", accent: "text-[#8FBD84]", border: "border-[#8FBD84]/30", note: "Estimated methane avoided by removing hyacinth before it decays in water." },
    { icon: Sparkles, label: "CO₂e Avoided", value: impact.co2Kg, unit: "KG CO₂e", accent: "text-[#C29B5D]", border: "border-[#C29B5D]/30", note: "Estimated saving from using natural fibers in place of plastic." },
  ];
  const metrics = [
    { icon: Leaf, label: "Biomass Upcycled", value: oneDecimal(impact.biomassTons), unit: "Tons (est.)" },
    { icon: Repeat, label: "Plastic Replaced", value: oneDecimal(impact.plasticTons), unit: "Tons (est.)" },
    { icon: Trees, label: "Equivalent Trees", value: impact.trees.toLocaleString("en-IN"), unit: "Trees (est.)" },
    { icon: Users, label: "Rural Women Artisans", value: artisans, unit: "Direct cluster" },
  ];

  return (
    <section
      className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-12 bg-gradient-to-b from-[#08100B] via-[#0D1811] to-[#060B08] text-white border-t border-[#C29B5D]/25 overflow-hidden"
      style={{ fontFamily: sans }}
    >
      <div className="absolute -top-32 left-1/4 w-[600px] h-[600px] bg-[#1E3B29]/35 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/2 -right-40 w-[550px] h-[550px] bg-[#C29B5D]/15 rounded-full blur-[160px] pointer-events-none" />

      <div className="relative z-10 max-w-[1520px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-7">
          <span className="inline-flex items-center gap-2 px-3 py-1 mb-6 rounded-[2px] bg-[#8FBD84]/15 border border-[#8FBD84]/30 text-[#8FBD84] text-[10px] font-mono tracking-[0.25em] uppercase">
            <Info className="w-3 h-3" />
            Estimated · Self-Reported
          </span>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-light leading-[1.08] tracking-tight mb-5" style={{ fontFamily: serif }}>
            Our Impact, <br />
            <span className="italic text-[#C29B5D]">Product by Product.</span>
          </h2>
          <p className="max-w-xl text-white/70 text-sm sm:text-base leading-relaxed font-light mb-10">
            Every order turns invasive aquatic plants and agricultural waste into handcrafted goods. These figures are our own estimates, modelled on a starting baseline plus requested order quantities. They are not third-party audited.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
            {cards.map(({ icon: Icon, label, value, unit, accent, border, note }) => (
              <div key={label} className={`bg-white/[0.04] border ${border} rounded-[2px] p-6 sm:p-7`}>
                <span className={`text-[10px] uppercase font-mono tracking-[0.2em] font-semibold flex items-center gap-1.5 mb-5 ${accent}`}>
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </span>
                <div className="flex flex-wrap items-baseline gap-2.5 mb-3">
                  <span className="text-4xl sm:text-5xl font-light tabular-nums tracking-tight" style={{ fontFamily: serif }}>
                    {oneDecimal(value)}
                  </span>
                  <span className="text-[#C29B5D] text-sm font-bold font-mono tracking-widest">{unit}</span>
                </div>
                <p className="pt-3 border-t border-white/10 text-[11px] text-white/55 leading-relaxed">{note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0D1711]/90 border border-white/15 rounded-[2px] p-6 sm:p-8 shadow-[0_30px_70px_rgba(0,0,0,0.5)]">
          <h3 className="text-[10px] uppercase font-mono tracking-[0.25em] text-[#C29B5D] font-bold pb-5 border-b border-white/10">
            Impact Summary
          </h3>
          <dl className="divide-y divide-white/10">
            {metrics.map(({ icon: Icon, label, value, unit }) => (
              <div key={label} className="flex justify-between items-center gap-4 py-4">
                <dt className="text-white/70 uppercase font-mono tracking-wider text-[11px] flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-[#8FBD84]" />
                  {label}
                </dt>
                <dd className="font-mono font-semibold text-sm text-right">
                  {value} <span className="text-white/50 text-[10px]">{unit}</span>
                </dd>
              </div>
            ))}
          </dl>

          {impact.recentItems.length > 0 && (
            <div className="pt-5 border-t border-white/10">
              <h4 className="text-[10px] uppercase font-mono tracking-[0.25em] text-[#C29B5D] font-bold mb-3">Recent Requests</h4>
              <ul className="space-y-2">
                {impact.recentItems.map((item, i) => (
                  <li key={i} className="p-2.5 rounded-[2px] bg-white/[0.03] border border-white/5 flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-white/80 truncate">{item.name}</span>
                    <span className="text-[#8FBD84] font-mono font-bold whitespace-nowrap">{item.co2} kg CO₂e (est.)</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Link
            href="/user/contact-support"
            className="mt-6 w-full py-3 px-4 rounded-[2px] bg-[#C29B5D] hover:bg-[#D4AC6E] text-[#0D140F] font-bold text-[10px] tracking-[0.2em] uppercase transition-colors flex items-center justify-center gap-2"
          >
            Ask About Impact Data
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

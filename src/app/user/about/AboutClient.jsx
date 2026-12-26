"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import TeamSection from "@/components/TeamSection";
import NaturalFibersShowcase from "@/components/NaturalFibersShowcase";
import { FACTS } from "@/content/facts";
import { useArtisans } from "@/context/ArtisansContext";

const serif = "var(--font-playfair), Georgia, serif";
const sans = "var(--font-montserrat), sans-serif";

const archetypes = [
  {
    id: "home-storage",
    title: "Home & Living Storage",
    category: "Interior Architecture",
    description:
      "Sculptural laundry hampers, bread trays, vanity organizers, and nesting baskets woven in tight herringbone and coiled patterns. Naturally moisture-resistant and breathable.",
    image: "/images/home_storage.png",
    objectPosition: "object-center",
    specs: ["Water hyacinth, sabai & kauna grass", "Zero synthetics or plastics", "Natural sun-cured finish"],
    link: "/user/products?category=Storage",
  },
  {
    id: "fashion-bags",
    title: "Fashion & Tote Bags",
    category: "Sustainable Apparel",
    description:
      "Ergonomic everyday shoulder totes, clutches, and structured weekenders crafted from natural reeds, hemp, jute, and banana fiber with vegetable-tanned accents.",
    image: "/images/fashion_bags.png",
    objectPosition: "object-center",
    specs: ["Kauna, jute, hemp & hyacinth weaves", "Up to 12kg tensile capacity", "Naturally lightweight"],
    link: "/user/products?category=Fashion",
  },
  {
    id: "furniture-decor",
    title: "Furniture & Statement Décor",
    category: "Lounge & Hospitality",
    description:
      "Solid reclaimed teak, seasoned bamboo, and cane (rattan) frames hand-wrapped in natural cordage. Ideal for five-star eco-resorts and luxury residences.",
    image: "/images/hero/hero_hover_quality.jpg",
    objectPosition: "object-center",
    specs: ["Bamboo, cane, rattan & natural cordage", "Commercial durability rating", "Non-toxic natural finish"],
    link: "/user/custom-design",
  },
  {
    id: "corporate-gifting",
    title: "Bespoke Corporate Gifting",
    category: "Institutional & ESG",
    description:
      "Sustainable desk organizers, sitalpati wraps, bamboo tableware, and festive hampers customized with discreet debossed logos for global ESG alignment.",
    image: "/images/hero/hero_quality.jpg",
    objectPosition: "object-center",
    specs: ["Sitalpati, bamboo, jute & milkweed fills", "Estimated impact summary", "Zero single-use packaging"],
    link: "/user/bulk-order",
  },
];

const getMilestones = (artisans) => [
  {
    year: "April 2025",
    title: "Pilot Training & River Sourcing (GHC)",
    desc: `Gramin Hyacinth Craft (GHC), an MSME venture founded by Krishna Kumar Singh (IIT Patna), launched a pilot training program with ${artisans} rural women artisans (Direct Artisan Cluster). Sourcing began directly from the Balan River in Begusarai, Bihar, establishing the foundation for handcrafted water hyacinth product manufacturing.`,
  },
  {
    year: "September 2025",
    title: "State-Level Recognition, Launch & Institutional Alignment",
    desc: "Awarded State-Level Recognition—functioning as a state-level launch milestone—by then Industries Minister of Bihar, Nitish Mishra, honoring the founder of Gramin Hyacinth Craft. Executed with Ministry of Textiles and Export Council alignment, this phase strengthened artisan-led manufacturing and export readiness.",
  },
  {
    year: "Jan – July 2026",
    title: "R&D, Tech Transfer & DC Kunj Product Launch",
    desc: "Focused R&D for KrisluxECO alongside technology transfer from GHC to build B2B e-commerce channels, supply chain systems, and traceability. In July 2026, KrisluxECO products were officially launched by the Union Minister of Textiles at DC Kunj (India's first premium handicraft mall).",
  },
  {
    year: "2026–2027",
    title: "Pan-India & Tier-1 Expansion",
    desc: `Expanding beyond our ${artisans}-artisan direct cluster, with a goal of reaching 1,500–2,000+ empowered women artisans across partner-led manufacturing channels, export agencies, and collaborative brands. We have expanded our material library to 10 sustainable natural & biodegradable fibers, formed art and institutional collaborations, and launched across Noida, Delhi, Udaipur, Lucknow, Bengaluru, and key Tier-1 cities & markets.`,
  },
];

const getPillars = (artisans) => [
  {
    number: "01",
    title: "Ecological Regeneration & Circular Fibers",
    desc: "From clearing invasive water hyacinth in Bihar wetlands to upcycling banana pseudostems and harvesting renewable bamboo, kauna, sabai, sitalpati, cane, hemp, jute, and milkweed, every piece replaces synthetic waste.",
    metric: "10 Natural & Upcycled Fibers",
  },
  {
    number: "02",
    title: "Artisan Sovereignty",
    desc: "We disintermediate traditional middlemen, ensuring our female craftswomen receive 3.2x standard regional wages, official Pehchan identity cards, and safe cooperative workspaces.",
    metric: `${artisans} Women Artisans`,
  },
  {
    number: "03",
    title: "Zero Synthetic Chemistry",
    desc: "From harvest to dispatch, no toxic varnishes, formaldehyde, or synthetic glues are ever used. Our pieces are 100% biodegradable, returning safely to the soil at the end of their lifecycle.",
    metric: "100% Biodegradable & Safe",
  },
];

export default function AboutPage({ team }) {
  const [activeTab, setActiveTab] = useState(0);
  const artisans = useArtisans();
  const milestones = getMilestones(artisans);
  const pillars = getPillars(artisans);

  return (
    <main className="min-h-screen bg-[#FAF8F5] text-[#0D140F] selection:bg-[#C29B5D]/20 selection:text-[#0D140F]">

      {/* 1. EDITORIAL HERO SECTION */}
      <section className="relative bg-[#0D140F] text-[#FAF8F5] pt-32 pb-24 lg:pt-40 lg:pb-32 px-6 lg:px-16 overflow-hidden">
        {/* Subtle architectural background texture */}
        <div
          className="absolute inset-0 opacity-[0.035] pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(#C29B5D 1px, transparent 1px), linear-gradient(to right, #ffffff 1px, transparent 1px)",
            backgroundSize: "40px 40px, 80px 80px",
          }}
        />

        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="max-w-4xl"
          >
            {/* Monospace Eyebrow Tag */}
            <div className="inline-flex items-center gap-3 px-3.5 py-1.5 bg-white/5 border border-white/10 rounded-[2px] mb-8">
              <span className="w-2 h-2 rounded-full bg-[#C29B5D] animate-pulse" />
              <span
                className="text-[11px] font-mono tracking-[0.2em] text-[#C29B5D] uppercase"
              >
                FOUNDED AT IIT PATNA · RURAL ARTISAN ENTERPRISE
              </span>
            </div>

            <h1
              className="text-4xl sm:text-6xl lg:text-7xl font-light tracking-tight leading-[1.08] text-white mb-8"
              style={{ fontFamily: serif }}
            >
              Transforming Natural Fibers into <br className="hidden sm:block" />
              <span className="text-[#C29B5D] italic font-serif">Collectible Eco-Luxury</span>.
            </h1>

            <p
              className="text-white/75 text-lg sm:text-xl font-light leading-relaxed max-w-3xl mb-12"
              style={{ fontFamily: sans }}
            >
              KrisluxECO began at IIT Patna rescuing invasive water hyacinth from Bihar&apos;s wetlands — and grew into a ten-fiber artisan house working with Kauna Grass, Sitalpati, Bamboo, Cane, Hemp, Sabai Grass, Jute, Banana Fiber, and Milkweed to craft heirloom homeware and B2B corporate artifacts.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/user/products"
                className="px-8 py-4 bg-[#C29B5D] text-[#0D140F] text-xs uppercase tracking-[0.2em] font-semibold rounded-[2px] hover:bg-[#d6af70] transition-colors shadow-sm"
                style={{ fontFamily: sans }}
              >
                Explore Handcrafted Catalog
              </Link>
              <Link
                href="/user/partners"
                className="px-8 py-4 border border-white/20 text-white text-xs uppercase tracking-[0.2em] font-medium rounded-[2px] hover:bg-white/5 hover:border-white/40 transition-colors"
                style={{ fontFamily: sans }}
              >
                Institutional Partnerships
              </Link>
            </div>
          </motion.div>
        </div>

        {/* 4-Stat Metric Ribbon */}
        <div className="max-w-7xl mx-auto mt-20 pt-12 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="text-3xl lg:text-4xl font-serif text-[#C29B5D] mb-1">{artisans}</div>
            <div className="text-xs uppercase tracking-wider text-white/80 font-medium">Rural Women Artisans</div>
            <div className="text-[11px] text-white/50 mt-1">Direct artisan cluster, Bihar</div>
          </div>
          <div>
            <div className="text-3xl lg:text-4xl font-serif text-[#C29B5D] mb-1">{FACTS.fibers}</div>
            <div className="text-xs uppercase tracking-wider text-white/80 font-medium">Natural Fibers</div>
            <div className="text-[11px] text-white/50 mt-1">From water hyacinth to milkweed</div>
          </div>
          <div>
            <div className="text-3xl lg:text-4xl font-serif text-[#C29B5D] mb-1">{FACTS.wage}</div>
            <div className="text-xs uppercase tracking-wider text-white/80 font-medium">Wage Multiplier</div>
            <div className="text-[11px] text-white/50 mt-1">Above regional agricultural benchmarks</div>
          </div>
          <div>
            <div className="text-3xl lg:text-4xl font-serif text-[#C29B5D] mb-1">100%</div>
            <div className="text-xs uppercase tracking-wider text-white/80 font-medium">Circular Material</div>
            <div className="text-[11px] text-white/50 mt-1">Zero synthetic glues, plastics, or dyes</div>
          </div>
        </div>
      </section>

      {/* 2. FOUNDER'S GENESIS & PHILOSOPHY */}
      <section className="py-24 lg:py-32 px-6 lg:px-16 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Text Narrative */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-3 mb-6">
              <span className="h-[1px] w-8 bg-[#C29B5D]" />
              <span className="text-[11px] tracking-[0.25em] uppercase text-[#C29B5D] font-mono">
                THE GENESIS STORY
              </span>
            </div>

            <h2
              className="text-3xl sm:text-4xl lg:text-5xl font-light leading-tight text-[#0D140F] mb-8"
              style={{ fontFamily: serif }}
            >
              When an ecological nuisance becomes a <span className="text-[#C29B5D] italic">beacon of rural dignity</span>.
            </h2>

            <div className="space-y-6 text-[#0D140F]/75 text-base sm:text-lg font-light leading-relaxed">
              <p>
                In the floodplains of Bihar, water hyacinth (<em>Eichhornia crassipes</em>) has long been regarded as an environmental scourge. Over 2.5 lakh hectares of wetlands choked under dense green canopies, blocking sunlight, decimating freshwater fisheries, and releasing methane as rotting vegetation sank to lakebeds.
              </p>
              <p>
                During his engineering tenure at <strong className="text-[#0D140F] font-semibold">IIT Patna</strong>, founder <strong className="text-[#0D140F] font-semibold">{FACTS.founder}</strong>, born and raised in Begusarai, recognized that the fibrous stalk of this plant possessed extraordinary tensile strength, natural moisture resilience, and an organic tactile warmth akin to natural wicker.
              </p>
              <p>
                What was missing was institutional design, rigorous quality control, and direct market pipelines. By uniting engineering innovation from IIT Patna with the indigenous weaving traditions of local artisans, KrisluxECO was born—an enterprise where every artifact produced clears freshwater and generates dignity.
              </p>
            </div>

            {/* Quote block */}
            <div className="mt-8 p-6 bg-[#F4EFE6] border-l-2 border-[#C29B5D] rounded-[2px]">
              <p className="text-[#0D140F] font-serif italic text-lg mb-2">
                &ldquo;True luxury is never built on depletion. When you purchase a KrisluxECO creation, you are directly investing in Bihar&apos;s wetland rejuvenation and the financial autonomy of rural women.&rdquo;
              </p>
              <div className="text-xs uppercase tracking-widest text-[#C29B5D] font-semibold">
                — {FACTS.founder}, Founder &amp; CEO (IIT Patna)
              </div>
            </div>
          </div>

          {/* Right Visual Collage */}
          <div className="lg:col-span-5 space-y-6">
            <div className="relative aspect-[4/5] bg-white border border-[#EAE3D6] p-3 rounded-[2px] shadow-[0_12px_40px_rgba(13,20,15,0.06)]">
              <div className="relative w-full h-full overflow-hidden rounded-[2px]">
                <Image
                  src="/walloffame/fame-15.jpeg"
                  alt="Rural female master weavers hand-weaving water hyacinth baskets"
                  fill
                  className="object-cover object-[center_62%]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D140F]/80 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#C29B5D] block mb-1">
                    BEGUSARAI COOPERATIVE
                  </span>
                  <p className="text-sm font-medium leading-snug">
                    Master weavers transforming sun-cured botanical stems into precision herringbone homeware.
                  </p>
                </div>
              </div>
            </div>

            {/* Secondary Badge Card */}
            <div className="bg-white border border-[#EAE3D6] p-6 rounded-[2px] flex items-center gap-5">
              <div className="w-14 h-14 bg-[#3E634A]/10 border border-[#3E634A]/25 rounded-[2px] flex items-center justify-center flex-shrink-0 text-[#3E634A]">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#0D140F] uppercase tracking-wider">
                  Student Innovation &amp; Artisan Craft
                </h4>
                <p className="text-xs text-[#0D140F]/65 mt-1 leading-relaxed">
                  Founded by innovators from IIT Patna, working directly with local women weavers across Bihar to craft circular, zero-plastic homeware.
                </p>
              </div>
            </div>
          </div>

        </div>
      </section>

      <NaturalFibersShowcase />

      {/* 3. THE 3-PILLAR REGENERATION EQUATION */}
      <section className="py-24 bg-[#F4EFE6] border-y border-[#EAE3D6] px-6 lg:px-16">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-3 mb-4">
              <span className="h-[1px] w-8 bg-[#C29B5D]" />
              <span className="text-[11px] tracking-[0.25em] uppercase text-[#C29B5D] font-mono">
                CIRCULAR METHODOLOGY
              </span>
              <span className="h-[1px] w-8 bg-[#C29B5D]" />
            </div>
            <h2
              className="text-3xl sm:text-5xl font-light text-[#0D140F] mb-6 leading-tight"
              style={{ fontFamily: serif }}
            >
              The Three Pillars of <span className="text-[#C29B5D] italic">KrisluxECO</span>
            </h2>
            <p className="text-base sm:text-lg text-[#0D140F]/70 font-light leading-relaxed">
              Our triple-bottom-line operational model guarantees measurable positive outcomes for ecosystems, artisans, and design connoisseurs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {pillars.map((pillar) => (
              <div
                key={pillar.number}
                className="bg-white border border-[#EAE3D6] p-8 rounded-[2px] shadow-[0_8px_30px_rgba(13,20,15,0.03)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-mono font-semibold tracking-widest text-[#C29B5D]">
                      PILLAR {pillar.number}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-[#3E634A]" />
                  </div>
                  <h3
                    className="text-2xl font-serif text-[#0D140F] mb-4"
                    style={{ fontFamily: serif }}
                  >
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#0D140F]/70 font-light leading-relaxed mb-8">
                    {pillar.desc}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#EAE3D6] flex items-center justify-between text-xs">
                  <span className="text-[#0D140F]/50 uppercase tracking-wider font-mono">Impact Factor</span>
                  <span className="font-semibold text-[#3E634A]">{pillar.metric}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. PRODUCT ARCHETYPES (WHAT WE MAKE) */}
      <section className="py-24 lg:py-32 px-6 lg:px-16 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
          <div>
            <div className="inline-flex items-center gap-3 mb-4">
              <span className="h-[1px] w-8 bg-[#C29B5D]" />
              <span className="text-[11px] tracking-[0.25em] uppercase text-[#C29B5D] font-mono">
                COLLECTIBLE PRODUCT ARCHETYPES
              </span>
            </div>
            <h2
              className="text-3xl sm:text-5xl font-light text-[#0D140F]"
              style={{ fontFamily: serif }}
            >
              Woven for Modern <span className="text-[#C29B5D] italic">Conscious Living</span>
            </h2>
          </div>

          <div className="flex gap-2">
            {archetypes.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(idx)}
                className={`px-4 py-2 text-xs uppercase tracking-wider rounded-[2px] transition-all ${
                  activeTab === idx
                    ? "bg-[#0D140F] text-white"
                    : "bg-white border border-[#EAE3D6] text-[#0D140F]/70 hover:bg-[#F4EFE6]"
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Archetype Feature Banner */}
        <div className="bg-white border border-[#EAE3D6] p-6 lg:p-12 rounded-[2px] shadow-[0_16px_50px_rgba(13,20,15,0.05)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.4 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
            >
              <div className="lg:col-span-6 relative aspect-[4/3] rounded-[2px] overflow-hidden bg-[#FAF8F5] border border-[#EAE3D6]">
                <Image
                  src={archetypes[activeTab].image}
                  alt={archetypes[activeTab].title}
                  fill
                  className={`object-cover ${archetypes[activeTab].objectPosition || "object-center"}`}
                />
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center">
                <span className="text-xs font-mono text-[#C29B5D] uppercase tracking-[0.2em] mb-2 block">
                  {archetypes[activeTab].category}
                </span>
                <h3
                  className="text-3xl sm:text-4xl font-serif text-[#0D140F] mb-4"
                  style={{ fontFamily: serif }}
                >
                  {archetypes[activeTab].title}
                </h3>
                <p className="text-base text-[#0D140F]/75 font-light leading-relaxed mb-6">
                  {archetypes[activeTab].description}
                </p>

                <div className="space-y-2 mb-8">
                  {archetypes[activeTab].specs.map((spec, sIdx) => (
                    <div key={sIdx} className="flex items-center gap-3 text-xs text-[#0D140F]/80">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C29B5D]" />
                      <span>{spec}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-4">
                  <Link
                    href={archetypes[activeTab].link}
                    className="px-6 py-3.5 bg-[#0D140F] text-white text-xs uppercase tracking-[0.2em] font-medium rounded-[2px] hover:bg-[#3E634A] transition-colors"
                  >
                    View This Category
                  </Link>
                  <Link
                    href="/user/bulk-order"
                    className="px-6 py-3.5 border border-[#EAE3D6] text-[#0D140F] text-xs uppercase tracking-[0.2em] font-medium rounded-[2px] hover:bg-[#F4EFE6] transition-colors"
                  >
                    Request Custom Batch
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 5. INSTITUTIONAL MILESTONES & JOURNEY */}
      <section className="py-24 bg-[#0D140F] text-[#FAF8F5] px-6 lg:px-16 border-t border-white/10">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-3 mb-4">
              <span className="h-[1px] w-8 bg-[#C29B5D]" />
              <span className="text-[11px] tracking-[0.25em] uppercase text-[#C29B5D] font-mono">
                CHRONICLE OF GROWTH
              </span>
              <span className="h-[1px] w-8 bg-[#C29B5D]" />
            </div>
            <h2
              className="text-3xl sm:text-5xl font-light text-white mb-6 leading-tight"
              style={{ fontFamily: serif }}
            >
              From Wetland Restoration to <br />
              <span className="text-[#C29B5D] italic">Pan-India Eco-Luxury</span>
            </h2>
            <p className="text-sm sm:text-base text-white/65 font-light leading-relaxed">
              The idea began at IIT Patna in 2023. In April 2025 it became a working pilot on the Balan River.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {milestones.map((m, idx) => (
              <div
                key={idx}
                className="bg-white/5 border border-white/10 p-6 rounded-[2px] flex flex-col justify-between hover:border-[#C29B5D]/50 transition-colors"
              >
                <div>
                  <div className="text-2xl font-serif text-[#C29B5D] font-light mb-4">{m.year}</div>
                  <h4 className="text-base font-medium text-white mb-3" style={{ fontFamily: serif }}>
                    {m.title}
                  </h4>
                  <p className="text-sm text-white/70 font-light leading-relaxed">
                    {m.desc}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/10 text-[10px] font-mono uppercase tracking-widest text-white/40">
                  Phase 0{idx + 1}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. LEADERSHIP & TEAM SECTION */}
      <TeamSection team={team} />

      {/* 7. EDITORIAL CALL TO ACTION */}
      <section className="py-24 lg:py-32 px-6 lg:px-16 bg-[#FAF8F5] border-t border-[#EAE3D6] text-center">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-3 mb-6">
            <span className="h-[1px] w-8 bg-[#C29B5D]" />
            <span className="text-[11px] tracking-[0.25em] uppercase text-[#C29B5D] font-mono">
              COLLABORATE WITH US
            </span>
            <span className="h-[1px] w-8 bg-[#C29B5D]" />
          </div>

          <h2
            className="text-3xl sm:text-5xl font-light leading-tight text-[#0D140F] mb-6"
            style={{ fontFamily: serif }}
          >
            Join the Movement Toward <br />
            <span className="text-[#C29B5D] italic">Regenerative Design</span>.
          </h2>

          <p className="text-base sm:text-lg text-[#0D140F]/70 font-light leading-relaxed max-w-2xl mx-auto mb-10">
            Whether furnishing a luxury boutique hotel, provisioning an eco-conscious retail network, or curating ESG corporate gifts, let us craft your vision sustainably.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/user/bulk-order"
              className="px-8 py-4 bg-[#0D140F] text-white text-xs uppercase tracking-[0.2em] font-semibold rounded-[2px] hover:bg-[#3E634A] transition-colors"
            >
              Inquire Bulk &amp; Corporate
            </Link>
            <Link
              href="/user/custom-design"
              className="px-8 py-4 bg-white border border-[#EAE3D6] text-[#0D140F] text-xs uppercase tracking-[0.2em] font-medium rounded-[2px] hover:bg-[#F4EFE6] transition-colors"
            >
              Custom Bespoke Prototyping
            </Link>
          </div>
        </div>
      </section>

    </main>
  );
}
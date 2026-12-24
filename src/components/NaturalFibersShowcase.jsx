"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";
import { NATURAL_FIBERS } from "@/content/naturalFibers";

const serif = "var(--font-playfair), Georgia, serif";
const sans = "var(--font-montserrat), sans-serif";

/** The home page passes `fibers`. Other pages load the admin's list themselves. */
export default function NaturalFibersShowcase({ dark = false, fibers: given }) {
  const [loaded, setLoaded] = useState(NATURAL_FIBERS);
  useEffect(() => {
    if (given) return;
    let ignore = false;
    fetch("/api/fibers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !ignore && d && setLoaded(d.fibers))
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [given]);
  const fibers = given || loaded;
  if (!fibers.length) return null;

  return (
    <section
      id="natural-fibers"
      className={`py-16 lg:py-24 px-4 sm:px-8 lg:px-12 border-b ${
        dark
          ? "bg-[#0D140F] text-[#FAF8F5] border-[#C29B5D]/20"
          : "bg-[#FAF8F5] text-[#141E17] border-[#EAE3D6]"
      }`}
      style={{ fontFamily: sans }}
    >
      <div className="max-w-[1520px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.24em] text-[#C29B5D] font-bold mb-3">
              <Leaf size={13} />
              <span>Multi-Fiber Material Library</span>
            </div>
            <h2
              className="text-3xl sm:text-4xl lg:text-[42px] font-normal leading-[1.12] tracking-tight"
              style={{ fontFamily: serif }}
            >
              Core Handwoven &amp;{" "}
              <span className="italic text-[#C29B5D]">Natural Fibers</span>
            </h2>
            <p
              className={`text-xs sm:text-sm mt-3 font-light leading-relaxed ${
                dark ? "text-[#FAF8F5]/70" : "text-[#5C665F]"
              }`}
            >
              Beyond Water Hyacinth, our artisan cooperatives craft across {fibers.length === 10 ? "ten" : fibers.length} regional natural, wetland, and upcycled agricultural fibers — engineered for homeware, hospitality, and B2B custom commissions.
            </p>
          </div>

          <Link
            href="/user/custom-design"
            className={`inline-flex items-center gap-2 px-5 py-3 rounded-[2px] text-[11px] font-bold uppercase tracking-[0.16em] transition-colors whitespace-nowrap w-fit ${
              dark
                ? "bg-[#C29B5D] text-[#0D140F] hover:bg-[#d4ad6f]"
                : "bg-[#141E17] text-[#FAF8F5] hover:bg-[#C29B5D] hover:text-[#0D140F]"
            }`}
          >
            <span>Commission With Any Fiber</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {fibers.map((fiber, i) => (
            <div
              key={fiber.name}
              className={`group overflow-hidden rounded-[2px] border flex flex-col justify-between transition-all duration-300 ${
                dark
                  ? "bg-[#141E17] border-white/10 hover:border-[#C29B5D]/50"
                  : "bg-white border-[#EAE3D6] hover:border-[#C29B5D] shadow-xs"
              }`}
            >
              <div>
                {fiber.image && (
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4EFE6]">
                    <Image
                      src={fiber.image}
                      alt={`${fiber.name}${fiber.localName ? ` (${fiber.localName})` : ""} natural fiber`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 20vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[2px] bg-[#0D140F]/80 text-[10px] font-mono font-bold tracking-widest text-[#C29B5D] backdrop-blur-xs">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                )}

                <div className="p-5 pb-0">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    {fiber.localName && <span
                      className={`text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-[2px] ${
                        dark
                          ? "bg-white/5 text-[#FAF8F5]/75"
                          : "bg-[#F4EFE6] text-[#3E634A] font-semibold"
                      }`}
                    >
                      {fiber.localName}
                    </span>}
                  </div>

                  <h3
                    className="text-lg font-medium leading-snug mb-2"
                    style={{ fontFamily: serif }}
                  >
                    {fiber.name}
                  </h3>

                  <p
                    className={`text-xs leading-relaxed font-light ${
                      dark ? "text-[#FAF8F5]/70" : "text-[#5C665F]"
                    }`}
                  >
                    {fiber.description}
                  </p>
                </div>
              </div>

              <div
                className={`mx-5 mb-5 mt-4 pt-3 border-t text-[10px] font-mono ${
                  dark
                    ? "border-white/10 text-[#C29B5D]"
                    : "border-[#F0ECE3] text-[#8C6D3B] font-semibold"
                }`}
              >
                {fiber.applications}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

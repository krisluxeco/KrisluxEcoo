"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Same round buttons as the product rows.
const arrow = "w-9 h-9 rounded-full border border-[#D5CEC2] hover:border-[#141E17] text-[#141E17] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 bg-white shadow-sm cursor-pointer";

/** Every category with live products. The picture is the newest product in it. */
export default function ProductCategories({ categories = [] }) {
  const row = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const check = () => setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    const size = new ResizeObserver(check); // also runs once at the start
    size.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      size.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, []);

  const move = (dir) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });

  if (!categories.length) return null;
  return (
    <section id="categories" aria-labelledby="categories-title" className="bg-white border-b border-[#EAE3D6] px-4 sm:px-10 lg:px-16 py-8 lg:py-10">
      <div className="max-w-[1520px] mx-auto">
        <div className="flex items-end justify-between gap-4 mb-5">
          <h2 id="categories-title" className="text-2xl sm:text-3xl text-[#141E17]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            Product <span className="italic text-[#C29B5D]">Categories</span>
          </h2>
          <div className="shrink-0 flex items-center gap-4">
            <Link href="/user/products" className="text-sm font-semibold text-[#3E634A] underline underline-offset-4 hover:text-[#141E17]">View all</Link>
            {/* Phones swipe. The buttons go away when every category fits. */}
            {!(edge.start && edge.end) && (
              <div className="hidden sm:flex items-center gap-2">
                <button type="button" onClick={() => move(-1)} disabled={edge.start} aria-label="Previous categories" className={arrow}><ChevronLeft className="w-4 h-4" /></button>
                <button type="button" onClick={() => move(1)} disabled={edge.end} aria-label="More categories" className={arrow}><ChevronRight className="w-4 h-4" /></button>
              </div>
            )}
          </div>
        </div>
        <ul ref={row} className="flex gap-3 sm:gap-4 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map(({ name, count, image }) => (
            <li key={name} className="shrink-0 snap-start w-36 sm:w-48">
              <Link href={`/user/products?category=${encodeURIComponent(name)}`} className="group block">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-[2px] bg-[#EAE8E3]">
                  {image && <Image src={image} alt="" fill sizes="192px" className="object-cover group-hover:scale-105 transition-transform duration-500" />}
                </span>
                <span className="mt-2 block text-sm font-semibold text-[#141E17] group-hover:text-[#3E634A]">{name}</span>
                <span className="block text-xs text-[#5C665F]">{count} {count === 1 ? "product" : "products"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";

export const inr = (n) => `₹${(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

export const field = "w-full text-base sm:text-sm px-3 py-2.5 bg-white border border-[#E8DDD0] rounded-lg font-normal focus:outline-none focus:ring-2 focus:ring-[#4A6741]/25 disabled:bg-[#FAF7F2] disabled:text-[#6B6560]";
export const primary = "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-semibold disabled:opacity-60";
export const secondary = "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#E8DDD0] hover:bg-[#FAF7F2] text-sm font-semibold";

export function Card({ title, action, children, className = "" }) {
  return (
    <section className={`bg-white border border-[#E8DDD0] rounded-xl p-4 sm:p-5 space-y-4 ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-semibold text-[#1C1C1A]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A row of figures split by thin lines. */
export function Figures({ items }) {
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E8DDD0] border border-[#E8DDD0] rounded-xl overflow-hidden">
      {items.map(([label, value]) => (
        <div key={label} className="bg-white px-4 py-3">
          <dt className="text-xs text-[#6B6560]">{label}</dt>
          <dd className="text-xl font-semibold tabular-nums mt-0.5">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Avatar({ src, name, size = 56 }) {
  const style = { width: size, height: size };
  const initials = (name || "").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
  if (!src) return <span style={style} className="shrink-0 rounded-full bg-[#4A6741] text-white font-semibold flex items-center justify-center">{initials}</span>;
  // A photo chosen a moment ago is a local blob, which next/image cannot load.
  // eslint-disable-next-line @next/next/no-img-element
  if (src.startsWith("blob:")) return <img src={src} alt="" style={style} className="shrink-0 rounded-full object-cover" />;
  return <Image src={src} alt="" width={size * 2} height={size * 2} style={style} className="shrink-0 rounded-full object-cover" />;
}

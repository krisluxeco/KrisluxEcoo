"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronLeft, ChevronRight, AlertTriangle, Search, X } from "lucide-react";

/* One look for every admin page: heading, status chips, filters, table, pages. */

export const input = "h-9 bg-white border border-[#E8DDD0] rounded-lg px-2.5 text-sm text-[#1C1C1A] placeholder:text-[#8A8178] focus:outline-none focus:ring-2 focus:ring-[#4A6741]/25 focus:border-[#4A6741]";
const base = "inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50";
export const btn = {
  primary: `${base} h-9 px-3.5 bg-[#4A6741] hover:bg-[#3d5636] text-white`,
  ghost: `${base} h-9 px-3 bg-white hover:bg-[#FAF7F2] border border-[#E8DDD0] text-[#1C1C1A]`,
  // In table rows
  act: `${base} h-8 px-2.5 text-xs bg-[#4A6741] hover:bg-[#3d5636] text-white`,
  small: `${base} h-8 px-2.5 text-xs bg-white hover:bg-[#FAF7F2] border border-[#E8DDD0] text-[#1C1C1A]`,
  danger: `${base} h-8 px-2.5 text-xs bg-white hover:bg-rose-50 border border-rose-200 text-rose-700`,
};
export const th = "text-left text-xs font-semibold text-[#6B6560] px-3 py-2 whitespace-nowrap";
export const td = "px-3 py-2.5 align-top";
export const fmtDay = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-");

/** Opens a WhatsApp chat with the text ready. Nothing is sent until the admin presses send. */
export const whatsappUrl = (phone, text) => {
  const d = String(phone || "").replace(/\D/g, "").replace(/^0+/, "");
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}?text=${encodeURIComponent(text)}`;
};

export function PageHead({ title, text, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h1 className="text-2xl font-serif font-bold leading-tight">{title}</h1>
        {text && <p className="text-sm text-[#6B6560]">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Status choices with their counts. items: [[key, label, count, urgent?]] */
export function Chips({ items, value, onChange, label = "Status" }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map(([key, text, count, urgent]) => {
        const on = value === key;
        return (
          <button key={key} type="button" aria-pressed={on} onClick={() => onChange(key)}
            className={`h-8 px-3 rounded-full border text-sm font-medium whitespace-nowrap ${on ? "bg-[#1C1C1A] border-[#1C1C1A] text-white" : urgent && count ? "bg-amber-50 border-amber-300 text-amber-900" : "bg-white border-[#E8DDD0] text-[#4A4540] hover:border-[#4A6741]"}`}>
            {text}{count !== undefined && <span className={`ml-1.5 tabular-nums ${on ? "opacity-80" : urgent && count ? "font-bold" : "text-[#6B6560]"}`}>{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Filters kept in the page address, so a filtered list can be bookmarked and survives a refresh. */
export function useUrlFilters(defaults) {
  const sp = useSearchParams();
  const [keys] = useState(defaults);
  const f = useMemo(() => Object.fromEntries(Object.entries(keys).map(([k, d]) => [k, sp.get(k) ?? d])), [sp, keys]);
  const set = useCallback((patch) => {
    const next = new URLSearchParams(window.location.search);
    // Any change except turning the page goes back to page 1.
    for (const [k, v] of Object.entries("page" in patch ? patch : { ...patch, page: "" })) {
      if (v === "" || v === null || v === undefined || String(v) === keys[k]) next.delete(k);
      else next.set(k, String(v));
    }
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [keys]);
  return [f, set];
}

const PERIODS = [["", "Any date"], ["today", "Today"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["90d", "Last 90 days"], ["custom", "Choose dates"]];
const dayKey = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(t);
/** { from, to } as YYYY-MM-DD in India time; "" means no limit. */
export const periodDates = ({ period, from, to }) => {
  if (period === "custom") return { from: from || "", to: to || "" };
  const back = { today: 0, "7d": 6, "30d": 29, "90d": 89 }[period];
  return back === undefined ? { from: "", to: "" } : { from: dayKey(Date.now() - back * 86400000), to: "" };
};
export const inPeriod = (date, f) => {
  const { from, to } = periodDates(f);
  const d = from || to ? dayKey(new Date(date)) : "";
  return (!from || d >= from) && (!to || d <= to);
};
export const hasText = (q, ...values) => {
  const t = q.trim().toLowerCase();
  return !t || values.some((v) => String(v ?? "").toLowerCase().includes(t));
};

function SearchBox({ value, onChange, placeholder }) {
  const [text, setText] = useState(value);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="relative flex-1 min-w-[220px] max-w-md">
      <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B6560]" />
      <input type="search" value={text} placeholder={placeholder} aria-label={placeholder} className={`${input} w-full pl-8`}
        onChange={(e) => { const v = e.target.value; setText(v); clearTimeout(timer.current); timer.current = setTimeout(() => onChange(v.trim()), 250); }} />
    </div>
  );
}

/** selects: [[key, label, [[value, text]]]]. The first option of each select is "no filter". */
export function FilterBar({ f, set, search, selects = [], dates = false, sort, total, children }) {
  const [round, setRound] = useState(0); // a new key empties the search box after "Clear"
  const names = ["q", ...selects.map(([k]) => k), ...(dates ? ["period", "from", "to"] : [])];
  const active = names.some((k) => f[k] && f[k] !== "all");
  return (
    <div className="flex flex-wrap items-center gap-2">
      {search && <SearchBox key={round} value={f.q} onChange={(q) => set({ q })} placeholder={search} />}
      {selects.map(([key, label, options]) => (
        <select key={key} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} aria-label={label} className={`${input} max-w-[210px] ${f[key] ? "border-[#4A6741] bg-[#4A6741]/5 font-medium" : ""}`}>
          {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
      ))}
      {dates && (
        <select value={f.period} onChange={(e) => set({ period: e.target.value, from: "", to: "" })} aria-label="Date" className={`${input} ${f.period ? "border-[#4A6741] bg-[#4A6741]/5 font-medium" : ""}`}>
          {PERIODS.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
      )}
      {dates && f.period === "custom" && (
        <span className="flex items-center gap-1.5 text-sm"><input type="date" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })} aria-label="From date" className={input} /> to <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })} aria-label="To date" className={input} /></span>
      )}
      {sort && <select value={f.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort by" className={input}>{sort.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>}
      {active && <button type="button" onClick={() => { set(Object.fromEntries(names.map((k) => [k, ""]))); setRound(round + 1); }} className="h-9 px-2 text-sm font-semibold text-rose-700 inline-flex items-center gap-1"><X size={14} /> Clear filters</button>}
      {total !== undefined && <span className="text-sm text-[#6B6560] tabular-nums">{total} found</span>}
      {children && <div className="ml-auto flex gap-2">{children}</div>}
    </div>
  );
}

/** cols: [label] or [label, "right"]. Rows go in children. */
export function DataTable({ cols, children, loading, empty, minWidth = 760, footer }) {
  const none = !loading && Array.isArray(children) && children.length === 0;
  return (
    <div className="bg-white border border-[#E8DDD0] rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth }}>
          <thead className="bg-[#FAF7F2] border-b border-[#E8DDD0]"><tr>{cols.map(([label, side]) => <th key={label} className={`${th} ${side === "right" ? "!text-right" : ""}`}>{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-[#F0E9DF]">
            {loading ? [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={cols.length} className="px-3 py-2.5"><div className="h-8 bg-[#FAF7F2] rounded animate-pulse" /></td></tr>)
              : none ? <tr><td colSpan={cols.length} className="px-3 py-10 text-center text-[#6B6560]">{empty}</td></tr> : children}
          </tbody>
        </table>
      </div>
      {!loading && !none && footer}
    </div>
  );
}

export function Pager({ page, total, limit, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const step = "h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#E8DDD0] bg-white disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between px-3 py-2 border-t border-[#F0E9DF] text-sm text-[#6B6560]">
      <span>{(page - 1) * limit + 1} to {Math.min(total, page * limit)} of {total}</span>
      <span className="flex items-center gap-2"><button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={step} aria-label="Previous page"><ChevronLeft size={16} /></button> {page} / {pages} <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={step} aria-label="Next page"><ChevronRight size={16} /></button></span>
    </nav>
  );
}

/** Cuts a list into pages of `limit`, using the page number in the filters. */
export const pageOf = (rows, f, limit = 20) => {
  const page = Math.min(Math.max(1, parseInt(f.page, 10) || 1), Math.max(1, Math.ceil(rows.length / limit)));
  return { page, limit, total: rows.length, rows: rows.slice((page - 1) * limit, page * limit) };
};

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 bg-black/40" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()} data-lenis-prevent className={`bg-white rounded-2xl w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[92vh] overflow-y-auto border border-[#E8DDD0]`}>
        <div className="sticky top-0 z-10 bg-white px-5 py-3 border-b border-[#F0E9DF] flex items-center justify-between gap-3"><h2 className="font-semibold">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="p-1 text-[#6B6560]"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

/** const [toast, say] = useToast();  say("Saved") or say("Could not save", true) */
export function useToast() {
  const [t, setT] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback((text, bad = false) => {
    setT({ text, bad });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), 5000);
  }, []);
  const Icon = t?.bad ? AlertTriangle : CheckCircle2;
  const node = t && <div role={t.bad ? "alert" : "status"} className={`fixed top-4 right-4 z-[90] max-w-[calc(100%-32px)] px-4 py-3 rounded-lg border shadow-lg flex items-center gap-2 text-sm ${t.bad ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-white border-[#4A6741]/30"}`}><Icon size={16} className={t.bad ? "" : "text-[#4A6741]"} /> <span>{t.text}</span></div>;
  return [node, say];
}

/** fetch that returns JSON and throws a readable message. */
export const api = async (url, method = "GET", body) => {
  const res = await fetch(url, { method, cache: "no-store", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.message || d.error || "Something went wrong. Please try again.");
  return d;
};

/** Saves rows as a file Excel can open. */
export const downloadCsv = (name, head, rows) => {
  // A leading = + - @ would run as a formula in Excel.
  const cell = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob(["\uFEFF", [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

import Link from "next/link";
import { AlertTriangle, Check, CheckCircle2, Clock, PartyPopper } from "lucide-react";

// One look for every "sent", "being checked", "approved" and "needs changes" message on the site.
const TONES = {
  success: [CheckCircle2, "bg-[#4A6741]/10 text-[#4A6741]"],
  welcome: [PartyPopper, "bg-[#C29B5D]/15 text-[#8A6528]"],
  waiting: [Clock, "bg-amber-50 text-amber-800"],
  problem: [AlertTriangle, "bg-rose-50 text-rose-700"],
};

const button = "min-h-11 px-6 py-2.5 inline-flex items-center justify-center rounded-lg text-sm font-semibold transition-colors";
const main = `${button} bg-[#4A6741] hover:bg-[#3d5636] text-white`;
const other = `${button} bg-white border border-[#D9CFBF] text-[#1C1C1A] hover:bg-[#FAF7F2]`;

/**
 * steps: [[label, "done" | "now" | "next"], ...]
 * actions: [{ label, href } | { label, onClick }], the first one is the main button.
 */
export default function StatusScreen({ tone = "success", title, children, steps, actions = [], extra, plain = false, className = "" }) {
  const [Icon, color] = TONES[tone];
  return (
    <section role="status" className={`${plain ? "" : "bg-white border border-[#E8DDD0] rounded-2xl p-6 sm:p-10"} text-center text-[#1C1C1A] ${className}`}>
      <span className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${color}`}><Icon size={30} aria-hidden="true" /></span>
      <h2 className="mt-5 text-2xl sm:text-3xl leading-tight text-balance" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>{title}</h2>
      {children && <div className="mt-3 mx-auto max-w-md text-sm sm:text-base leading-relaxed text-[#5C5650] space-y-2 break-words">{children}</div>}
      {extra && <div className="mt-6">{extra}</div>}
      {steps && (
        <ol className="mt-7 mx-auto max-w-sm text-left space-y-3">
          {steps.map(([label, state], i) => (
            <li key={label} aria-current={state === "now" ? "step" : undefined} className="flex items-center gap-3 text-sm">
              <span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${state === "done" ? "bg-[#4A6741] text-white" : state === "now" ? "bg-white border-2 border-[#C29B5D] text-[#8A6528]" : "bg-[#F4EFE6] text-[#6B6560]"}`}>
                {state === "done" ? <Check size={14} aria-label="Done" /> : i + 1}
              </span>
              <span className={state === "now" ? "font-semibold" : state === "next" ? "text-[#6B6560]" : ""}>{label}</span>
            </li>
          ))}
        </ol>
      )}
      {actions.length > 0 && (
        <div className="mt-8 flex flex-col sm:flex-row flex-wrap justify-center gap-3">
          {actions.map(({ label, href, onClick }, i) => {
            const cls = i ? other : main;
            if (!href) return <button key={label} type="button" onClick={onClick} className={cls}>{label}</button>;
            return href.startsWith("http") ? <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={cls}>{label}</a> : <Link key={label} href={href} onClick={onClick} className={cls}>{label}</Link>;
          })}
        </div>
      )}
    </section>
  );
}

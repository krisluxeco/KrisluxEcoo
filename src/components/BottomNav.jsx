"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ClipboardList, Clock, PackageCheck, Truck, User, Wallet } from "lucide-react";

/** Tabs of a phone screen, kept in the address so the phone's Back button works. Returns [tab, setTab]. */
export function useTab(keys) {
  const wanted = useSearchParams().get("tab");
  const set = useCallback((key) => {
    window.history.pushState(null, "", `?tab=${key}`);
    window.scrollTo(0, 0);
  }, []);
  return [keys.includes(wanted) ? wanted : keys[0], set];
}

/** key, label, icon. The profile is its own page; the rest are tabs of the portal's home page. */
const ITEMS = {
  "/manufacturer": [["todo", "To do", ClipboardList], ["waiting", "Waiting", Clock], ["done", "Sent out", Truck], ["payments", "Payments", Wallet], ["profile", "Profile", User]],
  "/logistics": [["packed", "Pick up", PackageCheck], ["dispatched", "On the way", Truck], ["delivered", "Delivered", CheckCircle2], ["profile", "Profile", User]],
};

/** Bottom bar on phones. Pages that show it need the `navSpace` padding. */
export const navSpace = "pb-28 md:pb-6";

export default function BottomNav({ home, items = ITEMS[home], active, badges = {}, onSelect }) {
  return (
    <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E8DDD0] shadow-[0_-2px_12px_rgba(0,0,0,0.06)]" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="flex">
        {items.map(([key, label, Icon]) => {
          const on = key === active;
          const look = `relative w-full h-16 flex flex-col items-center justify-center gap-1 text-xs ${on ? "text-[#4A6741] font-bold" : "text-[#6B6560] font-medium"}`;
          const inside = (
            <>
              {on && <span className="absolute top-0 inset-x-5 h-0.5 rounded-full bg-[#4A6741]" />}
              <span className="relative">
                <Icon size={22} strokeWidth={on ? 2.4 : 1.8} />
                {badges[key] > 0 && <span className="absolute -top-1.5 left-3.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[11px] leading-[18px] text-center font-bold">{badges[key]}</span>}
              </span>
              {label}
            </>
          );
          return (
            <li key={key} className="flex-1 min-w-0">
              {onSelect && key !== "profile"
                ? <button type="button" aria-current={on ? "page" : undefined} onClick={() => onSelect(key)} className={look}>{inside}</button>
                : <Link href={key === "profile" ? `${home}/profile` : `${home}?tab=${key}`} aria-current={on ? "page" : undefined} className={look}>{inside}</Link>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

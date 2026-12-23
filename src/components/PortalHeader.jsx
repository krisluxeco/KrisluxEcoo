"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import InstallApp from "@/components/InstallApp";
import MasterClockBadge from "@/components/MasterClockBadge";

/** Shared top bar for partner screens. */
export default function PortalHeader({ title, name, code, showSignOut = true, home = "/", nav = [] }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 bg-[#0D140F] text-[#FAF8F5] px-4 sm:px-6 py-3">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        <Link href={home} className="flex items-center gap-3 min-w-0">
          <Image src="/logotrans.png" alt="KrisluxECO" width={34} height={34} className="object-contain shrink-0" />
          <span className="min-w-0">
            <span className="block font-serif font-bold leading-tight truncate">{title}</span>
            {(name || code) && <span className="block text-xs text-[#C29B5D] truncate">{[name, code].filter(Boolean).join(" · ")}</span>}
          </span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={`px-2.5 sm:px-3 py-2 rounded-lg text-sm font-semibold ${pathname === href ? "bg-white/15" : "text-white/75 hover:bg-white/10"}`}>
              {label}
            </Link>
          ))}
          <InstallApp className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-sm font-semibold" />
          <span className="hidden md:block"><MasterClockBadge dark /></span>
          {showSignOut && (
            <button onClick={() => signOut({ callbackUrl: "/login" })} className="p-2.5 rounded-lg border border-white/15 hover:bg-white/10" aria-label="Sign out" title="Sign out">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
      <InstallApp className="sm:hidden mt-2 w-full inline-flex justify-center items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C29B5D] text-[#1C1C1A] text-sm font-semibold" />
    </header>
  );
}

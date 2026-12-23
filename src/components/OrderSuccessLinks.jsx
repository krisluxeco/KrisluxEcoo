"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

/** Tracking ID with links to the order. Shown after any quote request is saved. */
export default function OrderSuccessLinks({ trackingCode, whatsappUrl }) {
  const { status } = useSession();
  const secondary = "px-6 py-3 text-sm font-semibold border border-[#D9CFBF] text-[#1C1C1A] hover:bg-[#FAF7F2] rounded-lg transition-colors";
  return (
    <div className="space-y-5">
      <div className="inline-block px-6 py-3 bg-[#F4EFE6] rounded-lg">
        <span className="block text-xs text-[#6B6560]">Your tracking ID</span>
        <strong className="font-mono text-xl text-[#1C1C1A] select-all">{trackingCode}</strong>
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
        <Link href={`/track?code=${encodeURIComponent(trackingCode)}`} className="px-6 py-3 text-sm font-semibold bg-[#4A6741] hover:bg-[#3d5636] text-white rounded-lg transition-colors">
          View my order
        </Link>
        {status === "authenticated" && <Link href="/user/profile?tab=orders" className={secondary}>All my orders</Link>}
        {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={secondary}>Open WhatsApp</a>}
      </div>
    </div>
  );
}

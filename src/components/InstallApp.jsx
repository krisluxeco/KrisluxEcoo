"use client";

import { useState, useSyncExternalStore } from "react";
import { Smartphone, X } from "lucide-react";
import { install, installState, subscribeInstall } from "@/lib/pwa";

/** "Install app" button. Shows only when this phone or computer can install it. */
export default function InstallApp({ className = "" }) {
  const state = useSyncExternalStore(subscribeInstall, installState, () => "");
  const [help, setHelp] = useState(false);
  if (!state) return null;
  return (
    <>
      <button type="button" onClick={() => (state === "ready" ? install() : setHelp(true))} className={className}><Smartphone size={15} /> Install app</button>
      {help && (
        <div className="fixed inset-0 z-[95] bg-black/50 flex items-end sm:items-center justify-center p-3" onClick={() => setHelp(false)}>
          <div role="dialog" aria-modal="true" aria-label="Install app" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white text-[#1C1C1A] rounded-2xl p-5 text-sm">
            <div className="flex justify-between items-center mb-3"><h2 className="font-semibold text-base">Install on iPhone or iPad</h2><button type="button" onClick={() => setHelp(false)} aria-label="Close" className="p-1"><X size={18} /></button></div>
            <ol className="list-decimal pl-5 space-y-1.5"><li>Open this page in Safari.</li><li>Tap the Share button.</li><li>Tap “Add to Home Screen”, then “Add”.</li></ol>
          </div>
        </div>
      )}
    </>
  );
}

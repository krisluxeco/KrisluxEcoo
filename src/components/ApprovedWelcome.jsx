"use client";

import { useSyncExternalStore } from "react";
import StatusScreen from "@/components/StatusScreen";

const EVENT = "klx-welcome";
const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
const seen = (key) => {
  try {
    return Boolean(localStorage.getItem(key));
  } catch {
    return true; // storage is blocked: never show a message that cannot be closed
  }
};

/** Shown on this device until closed, after KrisluxECO approves the account. */
export default function ApprovedWelcome({ code, children }) {
  const key = `klx-welcome-${code}`;
  const hidden = useSyncExternalStore(subscribe, () => seen(key), () => true);
  if (!code || hidden) return null;
  const close = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <StatusScreen tone="welcome" title="Welcome to KrisluxECO" actions={[{ label: "Get started", onClick: close }]}>
      <p>Your account is approved. Your code is <strong className="font-mono text-[#1C1C1A]">{code}</strong>.</p>
      <p>{children}</p>
    </StatusScreen>
  );
}

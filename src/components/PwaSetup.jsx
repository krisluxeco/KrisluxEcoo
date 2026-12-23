"use client";

import { useEffect } from "react";
import "@/lib/pwa";

/** Turns on the offline page. Only on the live site: it gets in the way while developing. */
export default function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

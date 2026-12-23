"use client";

import { useEffect, useSyncExternalStore } from "react";

// One shared connection per tab. The offset to server time is measured from the
// stream, so a wrong device clock cannot change deadlines or the displayed time.
let offset = 0;
let connected = false;
let source = null;
let timer = null;
let snapshot = null;
const listeners = new Set();

const emit = () => {
  snapshot = { now: Math.floor((Date.now() + offset) / 1000) * 1000, connected };
  listeners.forEach((l) => l());
};

const subscribe = (listener) => {
  listeners.add(listener);
  if (listeners.size === 1) {
    source = new EventSource("/api/time/stream");
    source.onmessage = (e) => {
      offset = JSON.parse(e.data).epochMs - Date.now();
      connected = true;
      emit();
    };
    source.onerror = () => {
      connected = false; // the browser reconnects by itself
      emit();
    };
    timer = setInterval(emit, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      source?.close();
      clearInterval(timer);
      connected = false;
    }
  };
};

/** { now, connected }, or null before the first tick. */
export const useServerClock = () => useSyncExternalStore(subscribe, () => snapshot, () => null);

export const serverNow = () => Date.now() + offset;

/** Calls `fn` every `ms` while the tab is visible. */
export const usePolling = (fn, ms) => {
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && fn(), ms);
    return () => clearInterval(t);
  }, [fn, ms]);
};

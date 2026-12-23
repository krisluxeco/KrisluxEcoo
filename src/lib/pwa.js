// The browser offers installing once, soon after the page opens, so it is kept here for the button.
let offer = null;
const listeners = new Set();
const tell = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer = e;
    tell();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    tell();
  });
}

export const subscribeInstall = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** "ready" = the browser can install now, "ios" = by hand in Safari, "" = installed or not possible. */
export const installState = () => {
  if (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone) return "";
  if (offer) return "ready";
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1) ? "ios" : "";
};
export const install = async () => {
  const e = offer;
  offer = null;
  await e?.prompt();
  tell();
};

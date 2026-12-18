import { useEffect, useState } from "react";

/**
 * The Android app download (2026-12-10). The APKs and version.json are static
 * files of this web app under /app (put there by app/scripts/publish-to-web.mjs).
 */
export const VERSION_FILE = "/app/version.json";
export const DEFAULT_APK = "/app/Smartrays.apk";
export const OLD_PHONE_APK = "/app/Smartrays-armeabi-v7a.apk";

export function appPageUrl(origin = typeof window !== "undefined" ? window.location.origin : "") {
  return `${origin}/app`;
}

/** iPhone / iPad (iPadOS reports itself as a Mac with touch). */
export function isAppleMobile(userAgent = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints || 0) {
  return /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
}

export function isAndroid(userAgent = navigator.userAgent) {
  return /Android/i.test(userAgent);
}

// Browsers and in-app browsers on an iPhone that are not Safari: none of
// them offer "Add to Home Screen" for every iOS version the staff use.
const NOT_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Snapchat|Twitter|LinkedInApp|MicroMessenger/i;

/**
 * Safari itself on an iPhone/iPad (18 Dec 2026): it alone shows "Add to Home
 * Screen" in its Share menu. In-app browsers (WhatsApp, Instagram…) lack
 * Safari's "Version/… Safari/" tokens or carry their own name.
 */
export function isIosSafari(userAgent = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints || 0) {
  return isAppleMobile(userAgent, maxTouchPoints) && /Version\/[\d.]+.*Safari\//.test(userAgent) && !NOT_SAFARI.test(userAgent);
}

/** Opened from the Home Screen (installed), not in a browser tab. */
export function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.navigator.standalone === true || Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches);
}

/** "iphone" | "android" | "desktop" — which card the /app page puts first. */
export function visitorPlatform(userAgent = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints || 0) {
  if (isAppleMobile(userAgent, maxTouchPoints)) return "iphone";
  if (isAndroid(userAgent)) return "android";
  return "desktop";
}

/** 36123456 → "34.5 MB" (binary megabytes, as phones show them). */
export function formatSize(bytes) {
  const size = Number(bytes);
  return Number.isFinite(size) && size > 0 ? `${(size / (1024 * 1024)).toFixed(1)} MB` : "";
}

/** version.json, or null while loading / when missing. */
export function useAppVersion() {
  const [state, setState] = useState({ info: null, isLoading: true, error: null });

  useEffect(() => {
    let cancelled = false;
    fetch(VERSION_FILE, { cache: "no-cache" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then(
        (info) => !cancelled && setState({ info, isLoading: false, error: null }),
        (error) => !cancelled && setState({ info: null, isLoading: false, error })
      );
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

/** The prefilled WhatsApp / copy message — English only (owner, 12 Dec 2026). */
export function shareMessage(url = appPageUrl()) {
  return [
    "Get the Smartrays app on your phone: open this link. Android: tap “Download for Android”. iPhone: open it in Safari and tap “Install on iPhone”.",
    url,
  ].join("\n\n");
}

export function whatsappUrl(message = shareMessage()) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

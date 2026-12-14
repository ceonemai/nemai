import { launchConfig, statePreviewAllowed } from "../config/launch";

export function detectPlatform() {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  // iPadOS reports itself as a Mac; touch points tell it apart.
  if (/iphone|ipod|ipad/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}

/* The download state every button reads from. */
export function getDownloadState() {
  let status = launchConfig.status;
  let platform = detectPlatform();
  let appStoreUrl = launchConfig.appStoreUrl;

  if (statePreviewAllowed && typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    if (params.get("launch") === "live") status = "live";
    if (params.get("launch") === "coming_soon") status = "coming_soon";
    const p = params.get("platform");
    if (p === "ios" || p === "android" || p === "desktop") platform = p;
    if (status === "live" && !appStoreUrl) appStoreUrl = "https://apps.apple.com/";
  }

  if (status === "live" && !appStoreUrl) status = "coming_soon";
  return { status, platform, appStoreUrl };
}

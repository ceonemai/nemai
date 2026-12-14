/*
 * Keeps the UTM parameters a visitor arrived with (from X, Instagram and LinkedIn posts)
 * for the whole visit, and passes them to the App Store as an App Store Connect
 * campaign link (pt = provider token, ct = campaign token, max 40 characters).
 */
const KEY = "nemai_utm";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

export function captureUtm() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const found = {};
  UTM_KEYS.forEach((key) => {
    const value = params.get(key);
    if (value) found[key] = value;
  });
  if (Object.keys(found).length) {
    try { sessionStorage.setItem(KEY, JSON.stringify(found)); } catch { /* private mode */ }
  }
}

export function getUtm() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

export function withCampaign(url, providerToken = "") {
  if (!url) return url;
  const utm = getUtm();
  const campaign = [utm.utm_source, utm.utm_campaign].filter(Boolean).join("_").slice(0, 40);
  try {
    const target = new URL(url);
    if (campaign) target.searchParams.set("ct", campaign);
    if (campaign && providerToken) target.searchParams.set("pt", providerToken);
    return target.toString();
  } catch {
    return url;
  }
}

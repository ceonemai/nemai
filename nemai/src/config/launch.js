/*
 * One switch for every download button on the site.
 *
 * Launch day: set these in the hosting environment (Vercel) and redeploy. No code changes.
 *   VITE_APP_STATUS     "coming_soon" (default) or "live"
 *   VITE_APP_STORE_URL  e.g. https://apps.apple.com/app/nem-ai/id0000000000
 *   VITE_APP_STORE_ID   numeric App Store ID, also used for Apple's Smart App Banner
 *   VITE_APP_STORE_PT   optional App Store Connect provider token, for campaign tracking
 *   VITE_APP_URL        the web app (app.nemai.io), used by "Log in"
 *
 * For review, `?launch=live` and `?platform=ios|android|desktop` preview the other states
 * in local dev and when VITE_ALLOW_STATE_PREVIEW=true (set this on preview deployments only).
 */
const env = import.meta.env;

export const launchConfig = {
  status: env.VITE_APP_STATUS === "live" ? "live" : "coming_soon",
  appStoreUrl: env.VITE_APP_STORE_URL || "",
  appStoreId: env.VITE_APP_STORE_ID || "",
  providerToken: env.VITE_APP_STORE_PT || "",
  webAppUrl: env.VITE_APP_URL || "https://app.nemai.io",
};

export const statePreviewAllowed = Boolean(env.DEV || env.VITE_ALLOW_STATE_PREVIEW === "true");

// Same Google Apps Script list the footer subscribe form already uses.
export const NOTIFY_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbzmyQ91Gu4v-HEt-g6rAz9eVVDKeY9cmOedfkF28vswfZOUG-6Kap068bgMP3qHe8PHSw/exec";

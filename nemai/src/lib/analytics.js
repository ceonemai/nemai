/*
 * Click tracking. Sends each event to whichever analytics tool is on the page
 * (Google Analytics gtag, Google Tag Manager dataLayer, Plausible or Vercel Analytics),
 * and always fires a `nemai:track` DOM event so a tool added later can listen in.
 *
 * Events: download_click {position}, qr_code_view, notify_me_signup {platform},
 * login_click, privacy_policy_click, language_switch {to}, faq_open {question}
 */
export function track(name, params = {}) {
  if (typeof window === "undefined") return;
  try {
    window.gtag?.("event", name, params);
    if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...params });
    window.plausible?.(name, { props: params });
    window.va?.("event", { name, data: params });
    window.dispatchEvent(new CustomEvent("nemai:track", { detail: { name, params } }));
    if (import.meta.env.DEV) console.info("[track]", name, params);
  } catch {
    /* tracking must never break the page */
  }
}

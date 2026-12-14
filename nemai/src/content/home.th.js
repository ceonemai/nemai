import en from "./home.en";

/*
 * Thai homepage. The Thai copy has not been supplied yet, so this page shows the English
 * copy with a visible notice. Replace fields here with the Thai copy as it arrives,
 * keeping the same shape as home.en.js; anything left out falls back to English.
 */
const th = {
  ...en,
  lang: "th",
  pendingTranslation: true,
  ui: {
    ...en.ui,
    languageLabel: "ภาษา",
    translationNotice: "Thai copy is coming soon. This page shows the English copy for now.",
  },
};

export default th;

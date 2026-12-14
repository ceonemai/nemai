import en from "./home.en";
import th from "./home.th";

export const LOCALES = { en, th };
export const getContent = (lang) => LOCALES[lang] || en;
export const homePath = (lang) => (lang === "th" ? "/th/" : "/");

import { useEffect } from "react";

const ORIGIN = "https://nemai.io";

function setMeta(selector, attr, value) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

/* Keeps title, language, description and canonical URL in step with the page being shown. */
export default function usePageMeta({ lang = "en", title, description, path = "/" }) {
  useEffect(() => {
    const prev = { title: document.title, lang: document.documentElement.lang };
    document.title = title;
    document.documentElement.lang = lang;
    if (description) {
      setMeta('meta[name="description"]', "content", description);
      setMeta('meta[property="og:description"]', "content", description);
      setMeta('meta[name="twitter:description"]', "content", description);
    }
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[property="og:url"]', "content", ORIGIN + path);
    setMeta('meta[property="og:locale"]', "content", lang === "th" ? "th_TH" : "en_US");
    setMeta('link[rel="canonical"]', "href", ORIGIN + path);
    return () => {
      document.title = prev.title;
      document.documentElement.lang = prev.lang;
    };
  }, [lang, title, description, path]);
}

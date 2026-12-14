import { useLocation } from "react-router-dom";

/* The language of the current page, taken from its path: /th and /th/... are Thai, the rest English. */
export function langFromPath(pathname) {
  return pathname === "/th" || pathname.startsWith("/th/") ? "th" : "en";
}

export default function useRouteLang() {
  return langFromPath(useLocation().pathname);
}

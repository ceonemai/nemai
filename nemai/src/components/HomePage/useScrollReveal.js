import { useEffect } from "react";

/*
 * Staggered scroll-in for the homepage blocks that have no animation of their own.
 * Elements are picked by selector, so copy can change freely: nothing here depends on text.
 * Without JavaScript (or with reduced motion) everything stays visible.
 */
const GROUPS = [
  ".trust-grid > .section-heading > :not(h2)",
  ".trust-details > *",
  ".emergency-panel > div:first-child > :not(h2)",
  ".emergency-copy > *",
  ".about-mark",
  ".about-grid > div:last-child .section-heading > :not(h2)",
  ".about-placeholder",
  ".final-panel > :not(.final-star):not(.final-numi):not(h2)",
];

export default function useScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return undefined;

    const elements = [];
    GROUPS.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el, index) => {
        el.style.setProperty("--reveal-i", index);
        el.setAttribute("data-reveal", "");
        elements.push(el);
      });
    });
    document.documentElement.classList.add("reveal-ready");

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    elements.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("reveal-ready");
      elements.forEach((el) => {
        el.removeAttribute("data-reveal");
        el.classList.remove("is-revealed");
        el.style.removeProperty("--reveal-i");
      });
    };
  }, []);
}

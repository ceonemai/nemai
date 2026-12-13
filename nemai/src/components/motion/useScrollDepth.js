import { useEffect } from "react";

/*
 * Calm, scroll-scrubbed depth for the homepage blocks below the hero.
 *
 * One passive scroll listener and one requestAnimationFrame write a single number per block:
 * --sd, from -1 (block above the middle of the screen) through 0 (centred) to 1 (below).
 * CSS turns it into a few degrees of rotateX and a little translateZ (see motion.css), using the
 * individual `rotate` / `translate` properties so the existing reveal transforms keep working.
 * Nothing moves on its own and nothing is pinned or hijacked; with reduced motion nothing is set.
 *
 * Sections also get .sd-seen once they are well into view, which starts their one-off drawings
 * (such as the trend line in Intelligence).
 */
const TARGETS = [
  ".meet-phone",
  ".meet-feature",
  ".how-step",
  ".intel-phone",
  ".trust-details > *",
  ".emergency-panel",
  ".about-mark",
  ".final-panel",
];

export default function useScrollDepth(rootSelector = ".home-world") {
  useEffect(() => {
    const root = document.querySelector(rootSelector);
    if (!root) return undefined;
    const sections = Array.from(root.querySelectorAll("section[id]"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      sections.forEach((section) => section.classList.add("sd-seen"));
      return undefined;
    }

    const items = [];
    TARGETS.forEach((selector) => {
      root.querySelectorAll(selector).forEach((el) => {
        el.classList.add("sd-depth");
        el.parentElement?.classList.add("sd-stage");
        items.push({ el, last: "" });
      });
    });

    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      for (const item of items) {
        const r = item.el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const centre = r.top + r.height / 2;
        const value = Math.max(-1, Math.min(1, (centre - vh / 2) / (vh / 2 + r.height / 2)));
        const text = value.toFixed(3);
        if (text !== item.last) {
          item.last = text;
          item.el.style.setProperty("--sd", text);
        }
      }
      for (const section of sections) {
        if (!section.classList.contains("sd-seen") && section.getBoundingClientRect().top < vh * 0.7) {
          section.classList.add("sd-seen");
        }
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      items.forEach(({ el }) => {
        el.classList.remove("sd-depth");
        el.style.removeProperty("--sd");
        el.parentElement?.classList.remove("sd-stage");
      });
    };
  }, [rootSelector]);
}

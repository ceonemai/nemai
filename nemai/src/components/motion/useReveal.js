import { useEffect, useRef, useState } from "react";

/* Adds `is-in` once the element scrolls into view (or immediately with `instant`). */
export function useInView({ instant = false, threshold = 0.25, rootMargin = "0px 0px -6% 0px" } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(() => !("IntersectionObserver" in window));

  useEffect(() => {
    const el = ref.current;
    if (inView || !el) return undefined;
    if (instant) {
      // Let the hidden state paint once so the page-load reveal actually animates.
      let id = window.requestAnimationFrame(() => {
        id = window.requestAnimationFrame(() => setInView(true));
      });
      return () => window.cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.disconnect();
      }
    }, { threshold, rootMargin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [inView, instant, threshold, rootMargin]);

  return [ref, inView];
}

/*
 * Reveal every element matching `selector` (inside the page) once it scrolls in.
 * Used for long-form pages (legal, blog) where headings are many and static:
 * CSS gives `.mask-rise` a clip-path wipe so no wrapper markup is needed.
 */
export function useRevealAll(selector, deps = []) {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll(selector));
    if (!elements.length) return undefined;
    elements.forEach((el) => el.classList.add("mask-rise"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-in"));
      return undefined;
    }
    // Observe each heading's parent: a fully clipped element never counts as intersecting.
    const targets = new Map(elements.map((el) => [el.parentElement || el, el]));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          targets.get(entry.target)?.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -12% 0px" });
    targets.forEach((_, target) => observer.observe(target));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selector, ...deps]);
}

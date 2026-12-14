import { useEffect, useLayoutEffect, useRef } from "react";
import { usePresence } from "framer-motion";
import numi from "../../assets/images/numi-sit.webp";

/*
 * Heartbeat page transition.
 * Leaving a page: a heartbeat line is drawn across the screen from left to right, a brand-teal
 * panel follows it in, and a small Numi rides the tip of the line.
 * Arriving on the next page: the panel and line slide off to the right, uncovering the page.
 *
 * Everything moves with transforms through the Web Animations API, so the browser runs it on the
 * compositor: it stays smooth while React is busy mounting the next page. The reveal waits two
 * frames after the new page mounts so a slow first render holds the cover instead of skipping it.
 * The first page load shows nothing (the hero keeps its own entrance), and the whole thing is
 * skipped when the visitor prefers reduced motion.
 */
const ECG =
  "M0 50 H180 l10 -6 l10 6 H230 l8 10 l12 -46 l12 66 l9 -30 H330 l14 -10 l14 10 H560 l10 -6 l10 6 H610 l8 10 l12 -46 l12 66 l9 -30 H710 l14 -10 l14 10 H1000";

const LEAVE = { duration: 460, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" };
const ARRIVE = { duration: 520, easing: "cubic-bezier(0.33, 0, 0.15, 1)", fill: "forwards" };

const X = (from, to) => [{ transform: `translate3d(${from}, 0, 0)` }, { transform: `translate3d(${to}, 0, 0)` }];

/* Set when a page starts leaving, so the page that replaces it mounts already covered. */
let covering = false;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function PageTransition({ children }) {
  const [isPresent, safeToRemove] = usePresence();
  const root = useRef(null);

  /* Arrive: start covered, then slide the cover away once the new page has painted. */
  useLayoutEffect(() => {
    if (!covering) return undefined;
    const el = root.current;
    el.classList.add("is-covered");
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        covering = false;
        el.classList.remove("is-covered");
        const q = (s) => el.querySelector(s);
        q(".route-pulse-panel").animate(X("0%", "100%"), ARRIVE);
        q(".route-pulse-track").animate(X("0%", "100%"), ARRIVE);
        q(".route-pulse-line").animate(X("0%", "-100%"), ARRIVE);
        q(".route-pulse-rider").animate(
          [{ transform: "translate3d(0, 0, 0)", opacity: 1 }, { transform: "translate3d(0, -28px, 0)", opacity: 0 }],
          { ...ARRIVE, duration: 260 },
        );
      });
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  /* Leave: draw the line in, Numi on its tip, the panel right behind. */
  useEffect(() => {
    if (isPresent) return undefined;
    if (reducedMotion()) {
      safeToRemove();
      return undefined;
    }
    covering = true;
    const el = root.current;
    el.querySelectorAll("*").forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
    el.classList.remove("is-covered");
    const q = (s) => el.querySelector(s);
    q(".route-pulse-panel").animate(X("-100%", "0%"), { ...LEAVE, delay: 40 });
    q(".route-pulse-track").animate(X("-100%", "0%"), LEAVE);
    q(".route-pulse-line").animate(X("100%", "0%"), LEAVE);
    q(".route-pulse-rider").animate(
      [{ transform: "translate3d(-100%, 0, 0)", opacity: 1 }, { transform: "translate3d(0, 0, 0)", opacity: 1 }],
      LEAVE,
    );
    const done = setTimeout(safeToRemove, LEAVE.duration + 60);
    return () => clearTimeout(done);
  }, [isPresent, safeToRemove]);

  return (
    <>
      {children}
      <div className="route-pulse" aria-hidden="true" ref={root}>
        <div className="route-pulse-panel" />
        <div className="route-pulse-track">
          <svg className="route-pulse-line" viewBox="0 0 1000 100" preserveAspectRatio="none" focusable="false">
            <path d={ECG} />
          </svg>
        </div>
        <div className="route-pulse-rider">
          <img className="route-pulse-numi" src={numi} alt="" width="520" height="587" />
        </div>
      </div>
    </>
  );
}

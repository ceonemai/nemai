import { useEffect } from "react";
import { motion, useAnimate } from "framer-motion";
import numi from "../../assets/images/numi-sit.webp";

const MotionDiv = motion.div;

/*
 * Heartbeat page transition.
 * Leaving a page: a heartbeat line is drawn across the screen from left to right, a brand-teal
 * panel fills in behind it, and a small Numi rides the tip of the line (--p goes 0 to 1).
 * Arriving on the next page: the panel and line clear from the left, uncovering the page (--q 0 to 1).
 * The arrive step waits two frames after the new page mounts, so a slow first render (images,
 * fonts) holds the cover instead of eating the reveal and making the page pop in.
 * The first page load skips it (AnimatePresence initial={false}), so the hero keeps its own entrance.
 * Hidden entirely when the visitor prefers reduced motion (motion.css).
 */
const ECG =
  "M0 50 H180 l10 -6 l10 6 H230 l8 10 l12 -46 l12 66 l9 -30 H330 l14 -10 l14 10 H560 l10 -6 l10 6 H610 l8 10 l12 -46 l12 66 l9 -30 H710 l14 -10 l14 10 H1000";

const ARRIVE = { duration: 0.4, ease: [0.5, 0, 0.2, 1] };

export default function PageTransition({ children }) {
  const [scope, animate] = useAnimate();

  useEffect(() => {
    let controls;
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        controls = animate(scope.current, { "--q": 1 }, ARRIVE);
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      controls?.stop();
    };
  }, [animate, scope]);

  return (
    <>
      {children}
      <MotionDiv
        className="route-pulse"
        aria-hidden="true"
        ref={scope}
        initial={{ "--p": 1, "--q": 0 }}
        exit={{ "--p": [0, 1], "--q": [0, 0], transition: { duration: 0.36, ease: [0.65, 0, 0.35, 1] } }}
      >
        <div className="route-pulse-panel" />
        <svg className="route-pulse-line" viewBox="0 0 1000 100" preserveAspectRatio="none" focusable="false">
          <path d={ECG} />
        </svg>
        <img className="route-pulse-numi" src={numi} alt="" width="520" height="587" />
      </MotionDiv>
    </>
  );
}

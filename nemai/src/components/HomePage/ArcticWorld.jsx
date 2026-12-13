import { lazy, Suspense, useEffect, useState } from "react";

const ArcticWorldScene = lazy(() => import("./ArcticWorldScene"));

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/*
 * The fixed 3D layer behind every section after the hero. It starts rendering while the hero
 * dissolves into it, and stops while the tab is hidden.
 */
export default function ArcticWorld() {
  const [webgl] = useState(supportsWebGL);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handlePreference = (event) => setReducedMotion(event.matches);
    const handleVisibility = () => setPageVisible(!document.hidden);
    const handleScroll = () => {
      const hero = document.getElementById("hero");
      const footer = document.querySelector("footer");
      const heroGone = !hero || hero.getBoundingClientRect().bottom < window.innerHeight * 1.8;
      const footerCovers = footer && footer.getBoundingClientRect().top <= 0;
      setInView(heroGone && !footerCovers);
    };
    handleScroll();
    preference.addEventListener("change", handlePreference);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      preference.removeEventListener("change", handlePreference);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  return (
    <div className="aw-layer" aria-hidden="true">
      {webgl && (
        <Suspense fallback={null}>
          <ArcticWorldScene active={inView && pageVisible} reducedMotion={reducedMotion} />
        </Suspense>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";

export default function MetricCard({ className, label, value, unit = "", decimals = 0 }) {
  const cardRef = useRef(null);
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer;
    let isVisible = false;
    let observer;
    let done = false;
    const stop = () => {
      if (done) return;
      window.clearTimeout(timer);
      timer = undefined;
      setProgress(null);
    };
    const start = () => {
      if (done || timer !== undefined || !isVisible || document.hidden || motionPreference.matches) return;
      const startedAt = performance.now();
      // Count up once with a slow ease-out, then hold the value (no looping jitter).
      const tick = () => {
        const elapsed = performance.now() - startedAt;
        const t = Math.min(elapsed / 2400, 1);
        setProgress(1 - (1 - t) ** 4);
        if (t < 1) timer = window.setTimeout(tick, 50);
        else done = true;
      };
      tick();
    };
    const updateMotion = () => {
      if (motionPreference.matches || document.hidden || !isVisible) {
        stop();
      } else {
        start();
      }
    };
    motionPreference.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateMotion);

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver((entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.3);
        updateMotion();
      }, { threshold: 0.3 });
      observer.observe(cardRef.current);
    } else {
      isVisible = true;
      start();
    }

    return () => {
      observer?.disconnect();
      window.clearTimeout(timer);
      motionPreference.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateMotion);
    };
  }, []);

  const animatedValue = progress === null ? "" : (value * progress).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <div ref={cardRef} className={`hero-float-card ${className}`} role="img" aria-label={label}>
      {progress !== null && (
        <svg className="hero-card-number" viewBox="0 0 260 175" aria-hidden="true">
          <rect x="17" y="67" width="226" height="48" fill="#1e1e1e" />
          <text x="23" y="105">{animatedValue}{unit}</text>
        </svg>
      )}
    </div>
  );
}

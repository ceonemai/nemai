import { useEffect, useRef, useState } from "react";

/*
 * Light "Wearable data" card, drawn in HTML/SVG to match the light theme of the app (white card,
 * hairline border, coloured icon, dark value). The whole card is one image to assistive tech:
 * its aria-label carries the meaning and the drawn content is aria-hidden.
 */
const KINDS = {
  steps: {
    title: "Daily Steps",
    sub: "steps",
    color: "#3a8ef6",
    icon: (
      <>
        <circle cx="13.5" cy="4.5" r="2.4" fill="currentColor" />
        <path d="M13 8l-2 6-4 7M11 14l5 3 1 4M7 11l6-3 5 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  distance: {
    title: "Distance",
    sub: "Walking + running",
    color: "#ff9f0a",
    icon: (
      <>
        <circle cx="6" cy="5" r="2.6" fill="currentColor" />
        <circle cx="18" cy="19" r="2.6" fill="currentColor" />
        <path d="M6 7q2 6 7 4t5 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  exercise: {
    title: "Exercise",
    sub: "So far today",
    color: "#ff9f0a",
    icon: (
      <>
        <circle cx="12" cy="13" r="8" fill="currentColor" />
        <rect x="9" y="2" width="6" height="3" rx="1" fill="currentColor" />
        <path d="M12 13l3-4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  activity: {
    title: "Activity",
    sub: "Active energy",
    color: "#ff9f0a",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" fill="currentColor" />
        <path d="M12 18c-6-1-5-8-1-12 0 4 3 4 4 2 3 4 2 9-3 10z" fill="#fff" />
      </>
    ),
  },
};

export default function MetricCard({ className, kind, label, value, unit = "", decimals = 0 }) {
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

  const shown = (progress === null ? value : value * progress).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const meta = KINDS[kind];

  return (
    <div ref={cardRef} className={`hero-float-card ${className}`} role="img" aria-label={label}>
      <div className="hfc" aria-hidden="true">
        <div className="hfc-head">
          <svg className="hfc-icon" viewBox="0 0 24 24" style={{ color: meta.color }}>{meta.icon}</svg>
          <span className="hfc-title">{meta.title}</span>
          <svg className="hfc-chevron" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <div className="hfc-value">{shown}{unit}</div>
        <div className="hfc-sub">{meta.sub}</div>
      </div>
    </div>
  );
}

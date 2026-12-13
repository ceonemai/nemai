import { lazy, Suspense, useEffect, useRef, useState } from "react";
import logomark from "../../assets/images/LogogramFullColor.png";
import DownloadCTA from "./DownloadCTA";
import MetricCard from "./MetricCard";
import PhoneCarousel from "./PhoneCarousel";
import { Line, RevealLines } from "../motion/Motion";
import "./ArcticHero.css";

const ArcticHeroScene = lazy(() => import("./ArcticHeroScene"));


const cards = [
  { key: "steps", className: "hero-card-steps", label: "Example app data: 7,584 daily steps.", value: 7584 },
  { key: "distance", className: "hero-card-distance", label: "Example app data: 5.3 kilometers walking and running.", value: 5.3, unit: " km", decimals: 1 },
  { key: "exercise", className: "hero-card-exercise", label: "Example app data: 32 minutes of exercise.", value: 32, unit: " min" },
  { key: "activity", className: "hero-card-activity", label: "Example app data: 239 kilocalories of active energy.", value: 239, unit: " kcal" },
];

/* Layered polar mountains: far ridges paler (atmospheric perspective), snow on the peaks. */
const RIDGES = [
  { id: "far", top: "#d6ecf3", bottom: "#eef8fa", points: [[0, 250], [90, 196], [170, 228], [262, 150], [340, 206], [432, 142], [520, 198], [612, 164], [706, 112], [792, 178], [884, 146], [962, 194], [1054, 128], [1150, 190], [1244, 150], [1332, 204], [1440, 164]] },
  { id: "mid", top: "#bfdfea", bottom: "#e9f6f7", points: [[0, 300], [110, 228], [200, 276], [312, 198], [404, 262], [502, 222], [592, 282], [702, 208], [820, 286], [932, 226], [1032, 276], [1132, 204], [1242, 266], [1342, 230], [1440, 270]] },
  { id: "near", top: "#cfe8ef", bottom: "#f6fcfc", points: [[0, 346], [140, 290], [262, 334], [384, 294], [522, 348], [662, 304], [802, 352], [942, 308], [1082, 348], [1222, 298], [1342, 334], [1440, 304]] },
];

function snowCap([x, y], depth) {
  // A jagged white cap hanging down from a peak.
  const d = depth;
  return `M${x} ${y} L${x - d * 1.3} ${y + d} L${x - d * 0.6} ${y + d * 0.8} L${x - d * 0.2} ${y + d * 1.15} L${x + d * 0.4} ${y + d * 0.78} L${x + d * 1.25} ${y + d} Z`;
}

function PolarMountains() {
  return (
    <svg className="ah-mountains" viewBox="0 0 1440 400" preserveAspectRatio="xMidYMax slice" focusable="false">
      <defs>
        {RIDGES.map((r) => (
          <linearGradient key={r.id} id={`ah-ridge-${r.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={r.top} />
            <stop offset="1" stopColor={r.bottom} />
          </linearGradient>
        ))}
        <linearGradient id="ah-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4fbfc" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      {RIDGES.map((r, i) => {
        const peaks = r.points.filter((p, k, a) => k > 0 && k < a.length - 1 && p[1] < a[k - 1][1] && p[1] < a[k + 1][1]);
        return (
          <g key={r.id} className={`ah-ridge ah-ridge-${r.id}`}>
            <path d={`M${r.points.map((p) => p.join(" ")).join(" L")} V400 H0Z`} fill={`url(#ah-ridge-${r.id})`} />
            {i < 2 && peaks.map((p) => <path key={p[0]} d={snowCap(p, i === 0 ? 14 : 18)} fill="#ffffff" opacity={i === 0 ? 0.7 : 0.9} />)}
          </g>
        );
      })}
      <path d="M0 372 Q360 350 720 366 T1440 360 V400 H0Z" fill="url(#ah-snow)" />
    </svg>
  );
}

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function ArcticHero() {
  const sectionRef = useRef(null);
  const progress = useRef({ target: 0, value: 0, exitTarget: 0, exit: 0 });
  const [webgl] = useState(supportsWebGL);
  const [visible, setVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const active = visible && pageVisible;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handlePreference = (event) => setReducedMotion(event.matches);
    const handleVisibility = () => setPageVisible(!document.hidden);
    preference.addEventListener("change", handlePreference);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      preference.removeEventListener("change", handlePreference);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Scroll progress through the pinned hero (0 at the top, 1 when the pin releases), and the
  // exit progress after it (0 at the release, 1 once the pinned scene has scrolled out).
  // The raw scroll position is eased every frame, so wheel steps glide instead of jumping,
  // and the 3D scene and the HTML layers read the same smoothed values.
  useEffect(() => {
    const section = sectionRef.current;
    const track = section.querySelector(".ah-track");
    const state = progress.current;
    let frame = 0;
    let last = 0;
    const readTarget = () => {
      const rect = track.getBoundingClientRect();
      const distance = Math.max(1, rect.height - window.innerHeight);
      state.target = Math.min(1, Math.max(0, -rect.top / distance));
      state.exitTarget = Math.min(1, Math.max(0, (window.innerHeight - rect.bottom) / window.innerHeight));
    };
    const tick = (now) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
      state.value += (state.target - state.value) * k;
      state.exit += (state.exitTarget - state.exit) * k;
      if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
      if (Math.abs(state.exitTarget - state.exit) < 0.0004) state.exit = state.exitTarget;
      section.style.setProperty("--p", state.value.toFixed(4));
      const settled = state.value === state.target && state.exit === state.exitTarget;
      frame = settled ? 0 : window.requestAnimationFrame(tick);
      if (!frame) last = 0;
    };
    const schedule = () => {
      readTarget();
      if (!frame) frame = window.requestAnimationFrame(tick);
    };
    readTarget();
    state.value = state.target;
    state.exit = state.exitTarget;
    section.style.setProperty("--p", state.value.toFixed(4));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [reducedMotion]);

  // Pointer parallax for the floating metric cards: a few pixels, eased, desktop pointers only.
  useEffect(() => {
    if (reducedMotion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;
    const section = sectionRef.current;
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;
    const tick = () => {
      current.x += (target.x - current.x) * 0.06;
      current.y += (target.y - current.y) * 0.06;
      section.style.setProperty("--mx", current.x.toFixed(4));
      section.style.setProperty("--my", current.y.toFixed(4));
      const settled = Math.abs(target.x - current.x) < 0.001 && Math.abs(target.y - current.y) < 0.001;
      frame = settled ? 0 : window.requestAnimationFrame(tick);
    };
    const handleMove = (event) => {
      target.x = (event.clientX / window.innerWidth) * 2 - 1;
      target.y = (event.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = window.requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handleMove);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0 });
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);


  return (
    <section className={`ah-hero ${webgl ? "" : "ah-no-webgl"}`} id="hero" ref={sectionRef}>
      <div className="ah-track">
        <div className="ah-pin">
          <div className="ah-sky" aria-hidden="true">
            <div className="ah-aurora ah-aurora-a" />
            <div className="ah-aurora ah-aurora-b" />
            <div className="ah-aurora ah-aurora-c" />
            <PolarMountains />
            {/* Brand watermark: the logogram, very large and faded, behind everything */}
            <img className="ah-mark" src={logomark} alt="" width="1747" height="1481" decoding="async" />
          </div>

          {webgl && (
            <div
              className="ah-stage"
              role="img"
              aria-label="3D phone showing the NEM AI app home screen with example wearable data and a chat about sleep, with Numi the polar bear beside it"
            >
              <Suspense fallback={null}>
                <ArcticHeroScene
                  reducedMotion={reducedMotion}
                  active={active}
                  progress={progress}
                />
              </Suspense>
            </div>
          )}

          <div className="ah-copy">
            <RevealLines as="h1" className="ah-title" instant delay={180}>
              <Line>Your Personal Health AI</Line>
            </RevealLines>
            <RevealLines as="p" className="ah-sub" instant delay={320}>
              <Line><em>Your health, understood.</em></Line>
            </RevealLines>
            <p className="ah-desc">Understand your health, connect your health data, and get personalized AI insights to make more informed health decisions.</p>
            <div className="ah-actions">
              <div className="ah-cta">
                <DownloadCTA placement="hero" />
              </div>
            </div>
          </div>

          {!webgl && (
            <div className="ah-fallback-phone">
              <PhoneCarousel />
            </div>
          )}

          <div className="ah-cards">
            {cards.map((card, index) => (
              <div className={`ah-card ah-card-${card.key}`} style={{ "--i": index }} key={card.key}>
                <MetricCard className={card.className} kind={card.key} label={card.label} value={card.value} unit={card.unit} decimals={card.decimals} />
              </div>
            ))}
          </div>


        </div>
      </div>

      <div className="ah-cards-grid">
        {cards.map((card) => (
          <MetricCard key={card.key} className={card.className} kind={card.key} label={card.label} value={card.value} unit={card.unit} decimals={card.decimals} />
        ))}
      </div>
    </section>
  );
}

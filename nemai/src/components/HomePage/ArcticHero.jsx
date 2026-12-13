import { lazy, Suspense, useEffect, useRef, useState } from "react";
import DownloadCTA from "./DownloadCTA";
import MetricCard from "./MetricCard";
import PhoneCarousel from "./PhoneCarousel";
import { Line, RevealLines } from "../motion/Motion";
import "./ArcticHero.css";

const ArcticHeroScene = lazy(() => import("./ArcticHeroScene"));

const slides = [
  { label: "App screenshot", description: "the NEM AI app home screen with example wearable data" },
  { label: "App video", description: "a NEM AI app demonstration video" },
];
const IMAGE_SECONDS = 6;

const cards = [
  { key: "steps", className: "hero-card-steps", label: "Example app data: 7,584 daily steps.", value: 7584 },
  { key: "distance", className: "hero-card-distance", label: "Example app data: 5.3 kilometers walking and running.", value: 5.3, unit: " km", decimals: 1 },
  { key: "exercise", className: "hero-card-exercise", label: "Example app data: 32 minutes of exercise.", value: 32, unit: " min" },
  { key: "activity", className: "hero-card-activity", label: "Example app data: 239 kilocalories of active energy.", value: 239, unit: " kcal" },
];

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
  const progress = useRef({ target: 0, value: 0 });
  const [webgl] = useState(supportsWebGL);
  const [slide, setSlide] = useState(0);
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

  // Scroll progress through the pinned hero (0 at the top, 1 when the pin releases).
  // The raw scroll position is eased every frame, so wheel steps glide instead of jumping,
  // and the 3D scene and the HTML layers read the same smoothed value.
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
    };
    const tick = (now) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
      state.value += (state.target - state.value) * k;
      if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
      section.style.setProperty("--p", state.value.toFixed(4));
      frame = state.value === state.target ? 0 : window.requestAnimationFrame(tick);
      if (!frame) last = 0;
    };
    const schedule = () => {
      readTarget();
      if (!frame) frame = window.requestAnimationFrame(tick);
    };
    readTarget();
    state.value = state.target;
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

  // Show the screenshot for a few seconds, then the app video; the video returns to the screenshot when it ends.
  useEffect(() => {
    if (reducedMotion || !active || slide !== 0) return undefined;
    const timer = window.setTimeout(() => setSlide(1), IMAGE_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, active, slide]);

  const currentSlide = reducedMotion ? 0 : slide;

  return (
    <section className={`ah-hero ${webgl ? "" : "ah-no-webgl"}`} id="hero" ref={sectionRef}>
      <div className="ah-track">
        <div className="ah-pin">
          <div className="ah-sky" aria-hidden="true">
            <div className="ah-aurora ah-aurora-a" />
            <div className="ah-aurora ah-aurora-b" />
            <div className="ah-ice" />
          </div>

          {webgl && (
            <div
              className="ah-stage"
              role="img"
              aria-label={`3D phone showing ${slides[currentSlide].description}, with Numi the polar bear beside it`}
            >
              <Suspense fallback={null}>
                <ArcticHeroScene
                  slide={currentSlide}
                  onVideoEnded={() => setSlide(0)}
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
              <Line><em>Your health, understood.</em></Line>
            </RevealLines>
            <p>Understand your health, connect your health data, and get personalized AI insights to make more informed health decisions.</p>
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
                <MetricCard className={card.className} label={card.label} value={card.value} unit={card.unit} decimals={card.decimals} />
              </div>
            ))}
          </div>

          {webgl && !reducedMotion && (
            <div className="ah-controls phone-controls" aria-label="App preview controls">
              <div className="phone-dots">
                {slides.map((item, index) => (
                  <button
                    type="button"
                    key={item.label}
                    className={`phone-dot ${currentSlide === index ? "is-active" : ""}`}
                    aria-label={`Show ${item.label.toLowerCase()}, ${index + 1} of ${slides.length}`}
                    aria-current={currentSlide === index ? "true" : undefined}
                    onClick={() => setSlide(index)}
                  />
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      <div className="ah-cards-grid">
        {cards.map((card) => (
          <MetricCard key={card.key} className={card.className} label={card.label} value={card.value} unit={card.unit} decimals={card.decimals} />
        ))}
      </div>
    </section>
  );
}

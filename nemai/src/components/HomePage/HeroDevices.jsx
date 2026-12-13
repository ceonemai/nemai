import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import numiWave from "../../assets/images/numi-wave.webp";
import { createPhoneScreen, SCREEN_PT_W } from "./phoneScreen";
import "./HeroDevices.css";

/*
 * Two handsets drawn with HTML and CSS (no WebGL): a dark titanium band with a fine specular
 * line, thin even black bezels, continuous corners, Dynamic Island and slim side keys. Each
 * phone is tilted with a CSS 3D transform and shows a code-drawn app screen on a canvas.
 * Scroll moves them with transforms only, set straight from the hero's eased scroll value,
 * so scrolling never triggers layout, paint or React renders.
 */

const RATIO = 149.6 / 71.5; // body height / width
const FRONT_VIEW = import.meta.env.DEV && new URLSearchParams(window.location.search).has("phone-front");

const EDGE_LAYERS = Array.from({ length: 12 }, (_, i) => i + 1);

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;

function useScreen(mode, width, reducedMotion, active) {
  // Draw at the density the phone is shown at, so the browser never shrinks a huge bitmap.
  const scale = Math.min(3, Math.max(1.5, Math.ceil(((width * (window.devicePixelRatio || 1)) / SCREEN_PT_W) * 4) / 4));
  const screen = useMemo(() => createPhoneScreen({ mode, scale }), [mode, scale]);
  const host = useRef(null);

  useLayoutEffect(() => {
    host.current.prepend(screen.canvas);
    return () => screen.canvas.remove();
  }, [screen]);

  useEffect(() => {
    let alive = true;
    const paint = () => {
      if (!alive) return;
      screen.invalidate();
      screen.draw(performance.now() / 1000, { reducedMotion });
    };
    paint();
    screen.ready.then(paint);
    const timers = [setTimeout(paint, 1200), setTimeout(paint, 3500)];
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [screen, reducedMotion]);

  // The chat plays at up to 30 fps, only while the hero is on screen; Home is static.
  useEffect(() => {
    if (mode === "home" || reducedMotion || !active) return undefined;
    let frame = 0;
    let last = 0;
    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 1000 / 30) return;
      last = now;
      screen.draw(now / 1000, { reducedMotion });
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [screen, mode, reducedMotion, active]);

  return host;
}

function Device({ mode, side, width, reducedMotion, active }) {
  const host = useScreen(mode, width, reducedMotion, active);
  return (
    <div className={`dev dev--${side}`} style={{ fontSize: `${width}px` }}>
      {/* The band depth: stacked copies of the same rounded outline, so the metal edge
          follows the corners exactly as the phone turns. */}
      {EDGE_LAYERS.map((k) => (
        <span className={`dev-edge${k === 3 || k === 4 ? " dev-edge-hi" : ""}${k === 12 ? " dev-edge-back" : ""}`} style={{ "--k": k }} key={k} />
      ))}
      <span className="dev-key dev-key-action" />
      <span className="dev-key dev-key-up" />
      <span className="dev-key dev-key-down" />
      <span className="dev-key dev-key-power" />
      <span className="dev-key dev-key-camera" />
      <div className="dev-band">
        <div className="dev-glass">
          <div className="dev-screen" ref={host}>
            <span className="dev-island" />
            <span className="dev-sheen" />
          </div>
        </div>
      </div>
    </div>
  );
}

function measure() {
  const w = window.innerWidth;
  const h = Math.max(window.innerHeight, 600);
  const narrow = w / h < 0.85;
  const ph = Math.min(h * (narrow ? 0.62 : 0.8), w * (narrow ? 0.56 : 0.26) * RATIO);
  const pw = ph / RATIO;
  return { w, h, narrow, ph, pw };
}

export default function HeroDevices({ progress, placeRef, reducedMotion, active }) {
  const frontRig = useRef(null);
  const backRig = useRef(null);
  const numiRig = useRef(null);
  const [size, setSize] = useState(measure);
  const layout = useRef(size);

  useEffect(() => {
    const state = progress.current;
    const place = () => {
      const { w, h, narrow, ph, pw } = layout.current;
      const p = clamp01(state.value);
      const e = ease(p / 0.7);
      const x = reducedMotion ? 0 : ease(clamp01(state.exit));
      // Before scrolling the phones rise just below the call to action; scrolling lifts them
      // until the top of the chat phone sits under the navigation, then they leave upwards.
      // On phones the chat phone starts ~32px under the App Store button, wherever it is.
      const start = narrow && layout.current.cta ? Math.min(h * 0.7, layout.current.cta + 32) : h * (narrow ? 0.7 : 0.6);
      const top = lerp(start, h * (narrow ? 0.2 : 0.15), e) - x * h * 0.3;
      const exitX = narrow ? 0 : Math.min(w * 0.12, 200) * x;
      const turn = (1 - e) * 4.5 - x * 17;
      if (frontRig.current) {
        const cx = (narrow ? 0 : pw * 0.4) + exitX;
        frontRig.current.style.transform = `translate3d(${(cx - pw / 2).toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
        frontRig.current.style.setProperty("--ry", `${(-19 + turn).toFixed(2)}deg`);
      }
      if (backRig.current) {
        const bw = pw * 0.88;
        // Just behind the chat phone, overlapping it by ~8% of a phone width.
        const cx = -pw * 0.46 + exitX;
        backRig.current.style.transform = `translate3d(${(cx - bw / 2).toFixed(1)}px, ${(top + ph * 0.09).toFixed(1)}px, 0)`;
        backRig.current.style.setProperty("--ry", `${(19 - turn).toFixed(2)}deg`);
      }
      if (numiRig.current) {
        const nh = ph * (narrow ? 0.28 : 0.29);
        const cx = (narrow ? pw * 0.62 : pw * 1.05 + (1 - e) * 40) + exitX;
        numiRig.current.style.transform = `translate3d(${(cx - nh * 0.45).toFixed(1)}px, ${(top + ph * 0.7 - nh).toFixed(1)}px, 0)`;
      }
    };
    // Bottom of the call to action inside the pinned scene (offsets ignore the scroll transforms).
    const measureCta = () => {
      const copy = document.querySelector(".ah-copy");
      const actions = copy?.querySelector(".ah-actions");
      layout.current.cta = actions ? copy.offsetTop + actions.offsetTop + actions.offsetHeight : 0;
    };
    measureCta();
    placeRef.current = place;
    place();
    const onResize = () => {
      const next = measure();
      const prev = layout.current;
      // Rebuild the phones only if their size changed noticeably (a rotation or a window
      // resize), not for the small height changes from mobile browser bars.
      if (prev.narrow !== next.narrow || Math.abs(next.ph - prev.ph) > 40) {
        layout.current = next;
        setSize(next);
      } else {
        layout.current = { ...next, ph: prev.ph, pw: prev.pw };
      }
      measureCta();
      place();
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (placeRef.current === place) placeRef.current = null;
    };
  }, [progress, placeRef, reducedMotion]);

  const { ph, pw, narrow } = size;

  if (FRONT_VIEW) {
    const width = Math.min(window.innerHeight * 0.86, window.innerWidth * 0.8 * RATIO) / RATIO;
    return (
      <div className="hd hd-front-view">
        <Device mode="home" side="right" width={width} reducedMotion active={false} />
      </div>
    );
  }

  return (
    <div className="hd" style={{ "--ph": `${ph}px`, "--pw": `${pw}px` }}>
      {!narrow && (
        <div className="hd-rig hd-rig-back" ref={backRig}>
          <div className="hd-float hd-float-back">
            <div className="hd-tilt">
              <Device mode="home" side="left" width={pw * 0.88} reducedMotion={reducedMotion} active={active} />
            </div>
          </div>
        </div>
      )}
      <div className="hd-rig hd-rig-front" ref={frontRig}>
        <div className="hd-float">
          <div className="hd-tilt">
            <Device mode="chat" side="right" width={pw} reducedMotion={reducedMotion} active={active} />
          </div>
        </div>
      </div>
      <div className="hd-numi" ref={numiRig}>
        <img src={numiWave} alt="" style={{ height: `${ph * (narrow ? 0.28 : 0.29)}px` }} decoding="async" />
        <span className="hd-mound" />
      </div>
    </div>
  );
}

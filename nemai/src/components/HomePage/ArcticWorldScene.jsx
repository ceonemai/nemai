import { createContext, Suspense, useContext, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import numiWave from "../../assets/images/numi-wave.webp";
import numiWalk from "../../assets/images/numi-walk.webp";
import { Capsule, Droplet, EcgRibbon, Helix, NeuralCluster } from "./healthObjects";

// Health-AI objects that replace the generic ice shards in the background layer.
const HEALTH_OBJECTS = [Capsule, Droplet, NeuralCluster, Helix, EcgRibbon];

/*
 * One fixed WebGL canvas behind every section after the hero.
 * - A soft aurora sky and drifting ice shards run continuously down the page.
 * - Each section gets a "set piece" pinned to a point of that section's box (as fractions of
 *   its width and height), so pieces follow the layout when copy changes length.
 * - Each set piece animates from that section's own scroll progress t (0 entering, 1 leaving).
 * All sizes are in "hundreds of CSS pixels", so pieces look the same size on any screen.
 */

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => 1 - (1 - clamp01(t)) ** 3;
const NARROW_PX = 860;

const MotionContext = createContext({ reduced: false });

/* ---------- Shared geometry and materials ---------- */

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25);
  s.bezierCurveTo(0, 0.25, -0.05, 0, -0.25, 0);
  s.bezierCurveTo(-0.55, 0, -0.55, 0.35, -0.55, 0.35);
  s.bezierCurveTo(-0.55, 0.55, -0.35, 0.77, 0, 0.95);
  s.bezierCurveTo(0.35, 0.77, 0.55, 0.55, 0.55, 0.35);
  s.bezierCurveTo(0.55, 0.35, 0.55, 0, 0.25, 0);
  s.bezierCurveTo(0.1, 0, 0, 0.25, 0, 0.25);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSegments: 8, bevelSize: 0.09, bevelThickness: 0.09, curveSegments: 24 });
  geometry.center();
  geometry.rotateZ(Math.PI);
  return geometry;
}

function shieldGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 1);
  s.bezierCurveTo(0.35, 0.86, 0.62, 0.84, 0.8, 0.82);
  s.lineTo(0.8, 0.2);
  s.bezierCurveTo(0.8, -0.38, 0.42, -0.78, 0, -1);
  s.bezierCurveTo(-0.42, -0.78, -0.8, -0.38, -0.8, 0.2);
  s.lineTo(-0.8, 0.82);
  s.bezierCurveTo(-0.62, 0.84, -0.35, 0.86, 0, 1);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSegments: 10, bevelSize: 0.08, bevelThickness: 0.08, curveSegments: 32 });
  geometry.center();
  return geometry;
}

function useSpriteTexture(src) {
  const texture = useLoader(THREE.TextureLoader, src);
  return useMemo(() => {
    const t = texture.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [texture]);
}

function IceMaterial({ tint = "#ffffff", glow = "#a8eef8", glowIntensity = 0.38, opacity = 0.92 }) {
  return (
    <meshPhysicalMaterial
      color={tint}
      emissive={glow}
      emissiveIntensity={glowIntensity}
      roughness={0.08}
      metalness={0.05}
      clearcoat={1}
      iridescence={0.5}
      iridescenceIOR={1.3}
      transparent
      opacity={opacity}
      flatShading
    />
  );
}

/* A Numi sprite standing on a small snow mound. Height is in piece units (1 = 100px). */
function Numi({ src = numiWave, height = 1.8, flip = false, bob = true }) {
  const map = useSpriteTexture(src);
  const { reduced } = useContext(MotionContext);
  const ref = useRef();
  const aspect = map.image.width / map.image.height;
  useFrame(({ clock }) => {
    if (!ref.current || reduced || !bob) return;
    const t = clock.elapsedTime;
    // Slow breathing idle instead of a bouncy wave.
    ref.current.rotation.z = 0;
    ref.current.position.y = height / 2 + Math.sin(t * 0.8) * height * 0.004;
  });
  return (
    <group>
      <mesh ref={ref} position={[0, height / 2, 0.05]} scale={[flip ? -1 : 1, 1, 1]}>
        <planeGeometry args={[height * aspect, height]} />
        <meshBasicMaterial map={map} transparent alphaTest={0.04} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.02, -0.08]} scale={[height * 0.62, height * 0.14, height * 0.3]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.6} sheen={1} sheenColor="#d7f6ff" />
      </mesh>
    </group>
  );
}

/* ---------- Anchoring pieces to sections ---------- */

/*
 * Pins children to a point of the element matching the `target` selector.
 * anchor: { x, y, s } as fractions of the element's box, and a scale; `mobile` is used below 860px.
 * The child gets a ref whose .current is the section's scroll progress t.
 */
function Anchored({ target, anchor, mobile, depth = 0, children }) {
  const group = useRef();
  const progress = useRef(0);
  const element = useRef(null);
  const { size, viewport, camera } = useThree();
  const { reduced } = useContext(MotionContext);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    if (!element.current || !element.current.isConnected) element.current = document.querySelector(target);
    const el = element.current;
    if (!el) { g.visible = false; return; }
    const r = el.getBoundingClientRect();
    const narrow = size.width < NARROW_PX;
    const a = narrow && mobile ? mobile : anchor;
    if (a.hidden || r.bottom < -400 || r.top > size.height + 400) { g.visible = false; return; }
    g.visible = true;
    const view = viewport.getCurrentViewport(camera, [0, 0, depth]);
    const u = view.height / size.height; // world units per CSS pixel at this depth
    const px = r.left + r.width * a.x + (a.dx || 0);
    const py = r.top + r.height * a.y + (a.dy || 0);
    g.position.set((px - size.width / 2) * u, -(py - size.height / 2) * u, depth);
    g.scale.setScalar(100 * u * (a.s ?? 1));
    progress.current = clamp01((size.height - r.top) / (size.height + r.height));
    // Scrubbed by scroll: each set piece turns a little as it passes through the screen.
    const turn = reduced ? 0 : 0.5 - progress.current;
    g.rotation.set(turn * -0.18, turn * (narrow ? 0.35 : 0.6), 0);
  });

  return <group ref={group}>{children(progress)}</group>;
}

/* ---------- Set pieces ---------- */

/* Meet: an ice crystal core with data orbs (health data, wearables, questions) orbiting into it. */
function DataCore({ t }) {
  const crystal = useRef();
  const orbs = useRef([]);
  const root = useRef();
  const { reduced } = useContext(MotionContext);
  const colors = ["#59e0f4", "#9fecb8", "#b8a8ff"];
  useFrame(({ clock }) => {
    const p = t.current;
    const time = reduced ? 0 : clock.elapsedTime;
    const enter = ease(p * 2.4);
    if (root.current) root.current.scale.setScalar(0.4 + enter * 0.6);
    if (crystal.current) {
      crystal.current.rotation.y = p * Math.PI * 1.5 + time * 0.25;
      crystal.current.rotation.x = 0.3 + Math.sin(time * 0.5) * 0.1;
    }
    orbs.current.forEach((orb, i) => {
      if (!orb) return;
      const a = time * (0.7 + i * 0.15) + i * 2.1 + p * 4;
      const radius = 1.9 - enter * 0.35;
      orb.position.set(Math.cos(a) * radius, Math.sin(a * 0.8 + i) * 0.6, Math.sin(a) * radius * 0.6);
    });
  });
  return (
    <group ref={root}>
      <mesh ref={crystal}>
        <icosahedronGeometry args={[1, 0]} />
        <IceMaterial />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.42, 32, 32]} />
        <meshBasicMaterial color="#bff6ff" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {colors.map((color, i) => (
        <mesh key={color} ref={(el) => { orbs.current[i] = el; }}>
          <sphereGeometry args={[0.16, 24, 24]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* A piece that rises from below and settles as its section scrolls in. */
function Rise({ t, children, from = -1.6 }) {
  const ref = useRef();
  useFrame(() => {
    if (!ref.current) return;
    const e = ease(t.current * 2.6);
    ref.current.position.y = (1 - e) * from;
    ref.current.scale.setScalar(0.6 + e * 0.4);
  });
  return <group ref={ref}>{children}</group>;
}

/* How it works: three ice blocks build a staircase one step at a time. */
function StepBlocks({ t }) {
  const blocks = useRef([]);
  const { reduced } = useContext(MotionContext);
  const tints = ["#c9f7df", "#bff0fb", "#c9d8ff"];
  useFrame(({ clock }) => {
    const p = t.current;
    const time = reduced ? 0 : clock.elapsedTime;
    blocks.current.forEach((b, i) => {
      if (!b) return;
      const k = ease((p - 0.12 - i * 0.1) * 5);
      b.scale.setScalar(Math.max(0.001, k));
      b.position.set(i * 0.95 - 0.95, i * 0.55 - 0.4 + (1 - k) * 1.2 + Math.sin(time * 1.2 + i) * 0.04, 0);
      b.rotation.y = (1 - k) * 1.4 + 0.5;
      b.rotation.x = (1 - k) * 0.8 + 0.15;
    });
  });
  return (
    <group>
      {tints.map((tint, i) => (
        <RoundedBox key={tint} ref={(el) => { blocks.current[i] = el; }} args={[0.8, 0.8, 0.8]} radius={0.12} smoothness={4}>
          <meshPhysicalMaterial color={tint} emissive={tint} emissiveIntensity={0.35} roughness={0.12} clearcoat={1} iridescence={0.4} transparent opacity={0.94} />
        </RoundedBox>
      ))}
    </group>
  );
}

/* How it works: Numi walks across the bottom of the section as you scroll. */
function WalkingNumi({ t }) {
  const ref = useRef();
  const { size } = useThree();
  const { reduced } = useContext(MotionContext);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const span = Math.min(size.width, 1320) / 100; // section width in piece units
    const p = clamp01((t.current - 0.25) / 0.6);
    ref.current.position.x = THREE.MathUtils.lerp(span * 0.38, -span * 0.38, p);
    ref.current.position.y = reduced ? 0 : Math.abs(Math.sin(clock.elapsedTime * 2.4)) * 0.022;
  });
  return (
    <group ref={ref}>
      <Numi src={numiWalk} height={1.5} bob={false} />
    </group>
  );
}

/* Intelligence: an AI orb (a wireframe mind inside an ice sphere) glowing behind the demo phone. */
function AIOrb({ t }) {
  const wire = useRef();
  const core = useRef();
  const halo = useRef();
  const { reduced } = useContext(MotionContext);
  useFrame(({ clock }) => {
    const p = t.current;
    const time = reduced ? 0 : clock.elapsedTime;
    if (wire.current) {
      wire.current.rotation.y = p * Math.PI * 2 + time * 0.2;
      wire.current.rotation.x = time * 0.1;
    }
    if (core.current) core.current.scale.setScalar(1 + Math.sin(time * 1.1) * 0.025);
    if (halo.current) halo.current.rotation.z = time * 0.3 + p * 2;
  });
  return (
    <group>
      <mesh>
        <sphereGeometry args={[2.1, 48, 48]} />
        <meshPhysicalMaterial color="#e9fcff" roughness={0.05} clearcoat={1} transparent opacity={0.35} iridescence={1} iridescenceIOR={1.4} />
      </mesh>
      <mesh ref={wire}>
        <icosahedronGeometry args={[1.6, 1]} />
        <meshBasicMaterial color="#45b9d6" wireframe transparent opacity={0.55} />
      </mesh>
      <mesh ref={core}>
        <sphereGeometry args={[0.7, 32, 32]} />
        <meshBasicMaterial color="#9ff3ff" transparent opacity={0.7} toneMapped={false} />
      </mesh>
      <group ref={halo} rotation={[1.2, 0.2, 0]}>
        <mesh>
          <torusGeometry args={[2.6, 0.025, 12, 160]} />
          <meshBasicMaterial color="#9fecb8" transparent opacity={0.7} />
        </mesh>
      </group>
      <group rotation={[1.35, -0.4, 0]}>
        <mesh>
          <torusGeometry args={[3.0, 0.018, 12, 160]} />
          <meshBasicMaterial color="#b8a8ff" transparent opacity={0.5} />
        </mesh>
      </group>
    </group>
  );
}

/* Trust: a frosted shield with a check mark turns to face you. */
function Shield({ t }) {
  const ref = useRef();
  const geometry = useMemo(() => shieldGeometry(), []);
  const check = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.38, 0.02, 0),
      new THREE.Vector3(-0.1, -0.28, 0),
      new THREE.Vector3(0.42, 0.34, 0),
    ], false, "catmullrom", 0.05);
    return new THREE.TubeGeometry(curve, 40, 0.07, 12, false);
  }, []);
  const { reduced } = useContext(MotionContext);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const p = t.current;
    const time = reduced ? 0 : clock.elapsedTime;
    const e = ease(p * 2.4);
    ref.current.rotation.y = (1 - e) * -Math.PI * 0.9 + Math.sin(time * 0.6) * 0.15;
    ref.current.position.y = Math.sin(time * 0.9) * 0.08;
  });
  return (
    <group ref={ref}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial color="#e6fbf2" emissive="#9fecb8" emissiveIntensity={0.18} roughness={0.15} clearcoat={1} iridescence={0.5} />
      </mesh>
      <mesh geometry={check} position={[0, 0.02, 0.2]}>
        <meshBasicMaterial color="#2187aa" toneMapped={false} />
      </mesh>
    </group>
  );
}

/* Emergency: a heart beacon sending out calm sonar rings. */
function HeartBeacon({ t }) {
  const heart = useRef();
  const rings = useRef([]);
  const geometry = useMemo(() => heartGeometry(), []);
  const { reduced } = useContext(MotionContext);
  useFrame(({ clock }) => {
    const time = reduced ? 0.4 : clock.elapsedTime;
    const e = ease(t.current * 2.4);
    if (heart.current) {
      const beat = 1 + Math.sin(time * 1.25) * 0.02; // calm resting pulse
      heart.current.scale.setScalar(e * beat * 1.1);
      heart.current.rotation.y = Math.sin(time * 0.7) * 0.4;
    }
    rings.current.forEach((ring, i) => {
      if (!ring) return;
      const k = (time * 0.45 + i / 3) % 1;
      ring.scale.setScalar(0.6 + k * 2.2);
      ring.material.opacity = (1 - k) * 0.55 * e;
    });
  });
  return (
    <group>
      <mesh ref={heart} geometry={geometry}>
        <meshPhysicalMaterial color="#ff9fa8" emissive="#ff6f7d" emissiveIntensity={0.25} roughness={0.15} clearcoat={1} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { rings.current[i] = el; }} rotation={[0, 0, 0]}>
          <ringGeometry args={[0.98, 1, 96]} />
          <meshBasicMaterial color="#ff8f9b" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/* About: small health objects (capsule, drop, AI nodes, DNA, heartbeat) orbit the brand panel. Radius is given in piece units. */
function ShardOrbit({ t, radiusX = 3.4, radiusY = 2.2, count = 7 }) {
  const shards = useRef([]);
  const { reduced } = useContext(MotionContext);
  useFrame(({ clock }) => {
    const time = reduced ? 0 : clock.elapsedTime;
    const p = t.current;
    const e = ease(p * 2.2);
    shards.current.forEach((s, i) => {
      if (!s) return;
      const a = (i / count) * Math.PI * 2 + time * 0.18 + p * 1.5;
      s.position.set(Math.cos(a) * radiusX * (0.8 + e * 0.2), Math.sin(a) * radiusY * (0.8 + e * 0.2), Math.sin(a) * 0.6);
      s.rotation.y = time * 0.4 + i;
      s.rotation.x = Math.sin(time * 0.3 + i) * 0.4;
      s.scale.setScalar(e * 0.38 * (0.75 + (i % 3) * 0.2));
    });
  });
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const Item = HEALTH_OBJECTS[i % HEALTH_OBJECTS.length];
        return (
          <group key={i} ref={(el) => { shards.current[i] = el; }}>
            <Item />
          </group>
        );
      })}
    </group>
  );
}

/* ---------- Continuous background ---------- */

const skyVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const skyFragment = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  varying vec2 vUv;

  vec3 aurora(float t) {
    vec3 a = vec3(0.62, 0.93, 0.78);
    vec3 b = vec3(0.45, 0.86, 0.95);
    vec3 c = vec3(0.72, 0.68, 1.0);
    t = fract(t) * 3.0;
    if (t < 1.0) return mix(a, b, t);
    if (t < 2.0) return mix(b, c, t - 1.0);
    return mix(c, a, t - 2.0);
  }

  void main() {
    vec2 uv = vUv;
    float shift = uScroll * 1.6;
    float alpha = 0.0;
    vec3 col = vec3(0.0);
    // Three soft aurora ribbons drifting across the top of the screen.
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float y = 0.78 - fi * 0.13 + sin(uv.x * (2.2 + fi) + uTime * (0.08 + fi * 0.03) + shift * (1.0 + fi)) * 0.06;
      float d = abs(uv.y - y);
      float band = exp(-d * d * (900.0 - fi * 250.0));
      float curtain = smoothstep(0.0, 0.18, uv.y - y + 0.18) * exp(-max(0.0, uv.y - y) * 9.0);
      float a = (band * 0.55 + curtain * 0.18) * (0.55 + 0.45 * sin(uv.x * 6.0 + uTime * 0.2 + fi * 2.0));
      col += aurora(uv.x * 0.4 + fi * 0.33 + shift * 0.3) * a;
      alpha += a;
    }
    col = alpha > 0.0 ? col / alpha : vec3(1.0);
    col = mix(col, vec3(1.0), 0.25);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0) * 0.32);
  }
`;

function AuroraSky({ scroll }) {
  const material = useRef();
  const { viewport, camera } = useThree();
  const { reduced } = useContext(MotionContext);
  const depth = -8;
  const view = viewport.getCurrentViewport(camera, [0, 0, depth]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uScroll: { value: 0 } }), []);
  useFrame((_, delta) => {
    const m = material.current;
    if (!m) return;
    if (!reduced) m.uniforms.uTime.value += delta;
    m.uniforms.uScroll.value = scroll.current;
  });
  return (
    <mesh position={[0, 0, depth]}>
      <planeGeometry args={[view.width * 1.05, view.height * 1.05]} />
      <shaderMaterial ref={material} vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} transparent depthWrite={false} />
    </mesh>
  );
}

/* Health objects spread down a tall column that scrolls past with parallax, wrapping around. */
function ShardField() {
  const group = useRef();
  const shards = useRef([]);
  const { viewport, camera, size } = useThree();
  const { reduced } = useContext(MotionContext);
  const items = useMemo(() => {
    const list = [];
    for (let i = 0; i < 12; i += 1) {
      const side = i % 2 ? 1 : -1;
      const r = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const rnd = Math.abs(r);
      list.push({
        x: side * (0.84 + rnd * 0.16), // fraction of half-width: kept to the outer margins, clear of the text
        y: i / 12,
        z: -1.5 - rnd * 4,
        s: 0.18 + rnd * 0.3,
        spin: 0.3 + rnd * 0.6,
      });
    }
    return list;
  }, []);

  useFrame(({ clock }) => {
    const view = viewport.getCurrentViewport(camera, [0, 0, 0]);
    const u = view.height / size.height;
    const column = view.height * 2.2;
    const time = reduced ? 0 : clock.elapsedTime;
    shards.current.forEach((mesh, i) => {
      if (!mesh) return;
      const it = items[i];
      const parallax = 0.35 + (it.z + 6) * 0.08;
      let y = it.y * column + window.scrollY * u * parallax;
      y = ((y % column) + column) % column - column / 2;
      const narrow = size.width < NARROW_PX;
      mesh.position.set(Math.sign(it.x) * (narrow ? 0.92 + Math.abs(it.x) * 0.12 : Math.abs(it.x)) * (view.width / 2), y, it.z);
      // Shards also tumble a little with the scroll, so the depth layer reacts to the page.
      const tumble = reduced ? 0 : window.scrollY * 0.0012 * it.spin;
      mesh.rotation.y = time * it.spin * 0.5 + i + tumble;
      mesh.rotation.x = Math.sin(time * 0.2 + i) * 0.35 + tumble * 0.3;
      const k = narrow ? 0.55 : 1;
      mesh.scale.setScalar(it.s * 1.4 * k);
    });
    if (group.current) group.current.visible = true;
  });

  return (
    <group ref={group}>
      {items.map((it, i) => {
        const Item = HEALTH_OBJECTS[i % HEALTH_OBJECTS.length];
        return (
          <group key={i} ref={(el) => { shards.current[i] = el; }}>
            <Item />
          </group>
        );
      })}
    </group>
  );
}

/* ---------- Choreography ---------- */

const PIECES = [
  // Meet NEM AI: a data core left of the heading (hero Numi has just dissolved above).
  { id: "meet-core", target: "#meet .meet-header", anchor: { x: -0.3, y: 0.5, s: 0.8 }, mobile: { x: 0.86, y: -0.3, s: 0.3 }, render: (t) => <DataCore t={t} /> },
  // How it works: ice blocks build up beside the heading; Numi walks along the bottom.
  { id: "how-steps", target: "#how-it-works .how-header", anchor: { x: 1.22, y: 0.55, s: 0.75 }, mobile: { x: 0.88, y: -0.2, s: 0.34 }, render: (t) => <StepBlocks t={t} /> },
  { id: "how-walk", target: "#how-it-works", anchor: { x: 0.5, y: 1, dy: -10, s: 0.9 }, mobile: { x: 0.5, y: 1, dy: 44, s: 0.55 }, render: (t) => <WalkingNumi t={t} /> },
  // Intelligence: an AI orb glowing behind the demo phone.
  { id: "intel-orb", target: "#intelligence .intel-phone", anchor: { x: 0.5, y: 0.5, s: 1.15 }, mobile: { x: 0.5, y: 0.5, s: 0.85 }, depth: -1, render: (t) => <AIOrb t={t} /> },
  // Privacy and trust: a shield turns to face you between the two columns.
  { id: "trust-shield", target: "#trust .trust-grid", anchor: { x: 0.5, y: 0.45, s: 0.75 }, mobile: { x: 0.88, y: -0.06, s: 0.4 }, render: (t) => <Shield t={t} /> },
  // Emergency: a heart beacon on the top corner of the panel.
  { id: "emergency-heart", target: "#emergency .emergency-panel", anchor: { x: 0.93, y: 0, dy: -40, s: 0.8 }, mobile: { x: 0.86, y: 0, dy: -24, s: 0.5 }, render: (t) => <HeartBeacon t={t} /> },
  // About: ice shards orbit the brand panel.
  { id: "about-orbit", target: "#about .about-mark", anchor: { x: 0.5, y: 0.5, s: 1 }, mobile: { x: 0.5, y: 0.5, s: 0.6 }, depth: -0.5, render: (t) => <ShardOrbit t={t} /> },
  // Download: Numi sits on the top edge of the final panel and waves.
  { id: "final-numi", target: "#download .final-panel", anchor: { x: 0.86, y: 0, dy: 6, s: 1 }, mobile: { x: 0.78, y: 0, dy: 6, s: 0.7 }, render: (t) => <Rise t={t} from={-0.8}><Numi height={1.7} /></Rise> },
];

/* A slow camera dolly scrubbed by page scroll. The anchored pieces re-measure the viewport
   every frame, so they stay locked to their sections; only the depth layers shift. */
function CameraDolly({ scroll }) {
  const { reduced } = useContext(MotionContext);
  const { size } = useThree();
  useFrame(({ camera }) => {
    const amount = reduced ? 0 : size.width < NARROW_PX ? 0.35 : 0.8;
    camera.position.z = 10 - Math.sin(scroll.current * Math.PI) * amount;
  });
  return null;
}

function World({ scroll }) {
  return (
    <>
      <CameraDolly scroll={scroll} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[3, 5, 6]} intensity={1.4} />
      <directionalLight position={[-5, 1, 3]} intensity={0.6} color="#9fecb8" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 5, 4]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#59e0f4" position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#b8a8ff" position={[6, 0, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#9fecb8" position={[0, -5, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 4, 1]} />
      </Environment>
      <AuroraSky scroll={scroll} />
      <ShardField />
      <Sparkles count={30} scale={[14, 9, 5]} size={1.8} speed={0.08} color="#ffffff" opacity={0.5} />
      {PIECES.map((piece) => (
        <Anchored key={piece.id} target={piece.target} anchor={piece.anchor} mobile={piece.mobile} depth={piece.depth}>
          {(t) => piece.render(t)}
        </Anchored>
      ))}
    </>
  );
}

export default function ArcticWorldScene({ active, reducedMotion }) {
  const scroll = useRef(0);

  useEffect(() => {
    const update = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scroll.current = window.scrollY / max;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const motion = useMemo(() => ({ reduced: reducedMotion }), [reducedMotion]);

  return (
    <Canvas
      className="aw-canvas"
      dpr={[1, 1.5]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, 10], fov: 35 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <MotionContext.Provider value={motion}>
        <Suspense fallback={null}>
          <World scroll={scroll} />
        </Suspense>
      </MotionContext.Provider>
    </Canvas>
  );
}

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import numiWave from "../../assets/images/numi-wave.webp";

import { createPhoneScreen, SCREEN_PT_W, SCREEN_PT_H } from "./phoneScreen";
import { Capsule, Helix, NeuralCluster } from "./healthObjects";

/*
 * Phone proportions follow a modern flagship handset (~19.5:9 display, thin even bezels,
 * continuous-curvature corners, pill cut-out). Generic hardware only: no logos or branding.
 */
const PHONE_W = 1.46;
const PHONE_H = 3.02;
const PHONE_D = 0.16;
const EDGE = 0.034; // rounded metal edge (bevel) around the frame
const BEZEL = 0.042; // black border between glass edge and display
const CORNER = 0.27; // squircle corner size of the body
const GLASS_W = PHONE_W - EDGE * 2;
const GLASS_H = PHONE_H - EDGE * 2;
const SCREEN_W = GLASS_W - BEZEL * 2;
const SCREEN_H = GLASS_H - BEZEL * 2;
const CAMERA_Z = 8;
const FOV = 32;

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const clamp01 = (t) => Math.min(1, Math.max(0, t));

/* Rounded rectangle with superellipse ("squircle") corners: curvature eases in instead of
   switching abruptly from straight edge to circular arc. n = 2 gives ordinary round corners. */
function squircleShape(width, height, radius, n = 5, segments = 18) {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const centers = [[hw - r, hh - r], [-hw + r, hh - r], [-hw + r, -hh + r], [hw - r, -hh + r]];
  const shape = new THREE.Shape();
  const exp = 2 / n;
  centers.forEach(([cx, cy], k) => {
    for (let i = 0; i <= segments; i += 1) {
      const theta = (k + i / segments) * (Math.PI / 2);
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      const x = cx + r * Math.sign(c) * Math.abs(c) ** exp;
      const y = cy + r * Math.sign(s) * Math.abs(s) ** exp;
      if (k === 0 && i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  });
  shape.closePath();
  return shape;
}

function flatGeometry(width, height, radius, n) {
  const geometry = new THREE.ShapeGeometry(squircleShape(width, height, radius, n));
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
  }
  return geometry;
}

function bodyGeometry() {
  const shape = squircleShape(PHONE_W - EDGE * 2, PHONE_H - EDGE * 2, CORNER - EDGE);
  const depth = PHONE_D - EDGE * 2;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 1,
    bevelEnabled: true,
    bevelThickness: EDGE,
    bevelSize: EDGE,
    bevelSegments: 6,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* A soft diagonal sheen, as a light source reflected in the cover glass. */
function glassReflectionTexture() {
  return canvasTexture(256, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    // Transparent at both ends: the texture is clamped and shifted as the phone turns.
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.34, "rgba(255,255,255,0)");
    grd.addColorStop(0.45, "rgba(255,255,255,0.13)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.05)");
    grd.addColorStop(0.58, "rgba(255,255,255,0)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
}

function softShadowTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, "rgba(18,60,67,0.55)");
    grd.addColorStop(0.45, "rgba(18,60,67,0.22)");
    grd.addColorStop(1, "rgba(18,60,67,0)");
    g.fillStyle = grd;
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(1, h / w);
    g.translate(-w / 2, -h / 2);
    g.fillRect(0, 0, w, w);
    g.restore();
  });
}

/* Crop a texture like CSS object-fit: cover, anchored to the top of the screen. */
function coverTexture(texture, mediaAspect) {
  const screenAspect = SCREEN_W / SCREEN_H;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(1, 1);
  texture.offset.set(0, 0);
  if (mediaAspect > screenAspect) {
    texture.repeat.x = screenAspect / mediaAspect;
    texture.offset.x = (1 - texture.repeat.x) / 2;
  } else {
    texture.repeat.y = mediaAspect / screenAspect;
    texture.offset.y = 1 - texture.repeat.y;
  }
  texture.needsUpdate = true;
}

/* ---------- Soft aurora: slow, low-contrast light bands behind the phone ---------- */

const auroraVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const auroraFragment = /* glsl */ `
  uniform float uTime;
  uniform vec2 uCenter;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv;
    float t = uTime * 0.05;
    float b1 = exp(-pow((p.y - 0.64 - 0.045 * sin(p.x * 3.0 + t * 2.4)) * 7.0, 2.0));
    float b2 = exp(-pow((p.y - 0.52 - 0.05 * sin(p.x * 2.2 - t * 1.9 + 1.3)) * 9.0, 2.0));
    vec3 cyan = vec3(0.35, 0.88, 0.96);
    vec3 mint = vec3(0.62, 0.93, 0.72);
    vec3 col = mix(cyan, mint, 0.5 + 0.5 * sin(p.x * 2.4 + t * 1.5));
    float edges = smoothstep(0.0, 0.25, p.x) * smoothstep(1.0, 0.75, p.x);
    float bands = (b1 * 0.16 + b2 * 0.11) * edges;
    vec2 d = (p - uCenter) * vec2(1.5, 2.4);
    float glow = exp(-dot(d, d) * 3.0) * 0.4;
    float alpha = clamp(bands + glow, 0.0, 0.5);
    vec3 outCol = mix(col, vec3(1.0), glow / (alpha + 0.0001));
    gl_FragColor = vec4(outCol, alpha);
  }
`;

function SoftAurora({ reducedMotion, progress }) {
  const material = useRef();
  const { viewport, camera } = useThree();
  const depth = -5;
  const view = viewport.getCurrentViewport(camera, [0, 0, depth]);
  const uniforms = useMemo(() => ({
    uTime: { value: 3 },
    uCenter: { value: new THREE.Vector2(0.5, 0.4) },
  }), []);

  useFrame((_, delta) => {
    const m = material.current;
    if (!m) return;
    if (!reducedMotion) m.uniforms.uTime.value += delta;
    m.uniforms.uCenter.value.y = 0.4 + progress.current.value * 0.08;
  });

  return (
    <mesh position={[0, 0, depth]} renderOrder={-1}>
      <planeGeometry args={[view.width * 1.02, view.height * 1.02]} />
      <shaderMaterial
        ref={material}
        vertexShader={auroraVertex}
        fragmentShader={auroraFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

/* ---------- Phone ---------- */

const worldQuat = new THREE.Quaternion();
const worldEuler = new THREE.Euler();

function SideButton({ x, y, length }) {
  return (
    <RoundedBox args={[0.026, length, 0.052]} radius={0.011} smoothness={4} position={[x, y, 0]}>
      <meshPhysicalMaterial color="#c4ced2" metalness={1} roughness={0.3} clearcoat={0.4} clearcoatRoughness={0.25} />
    </RoundedBox>
  );
}

/*
 * The display is drawn in code onto a 1179x2556 canvas (the native pixel size of a 6.1" panel),
 * so it stays sharp at any zoom. It only re-uploads when the drawing changed, at most 30 times a
 * second, and the whole canvas stops rendering while the hero is offscreen or the tab is hidden.
 */
function useScreenTexture(reducedMotion) {
  const gl = useThree((state) => state.gl);
  const screen = useMemo(() => createPhoneScreen(), []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(screen.canvas);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = gl.capabilities.getMaxAnisotropy();
    coverTexture(t, SCREEN_PT_W / SCREEN_PT_H);
    return t;
  }, [gl, screen]);
  const textureRef = useRef(null);
  const last = useRef(-1);
  const dirty = useRef(true);

  useEffect(() => {
    textureRef.current = texture;
    let alive = true;
    screen.ready.then(() => { if (alive) dirty.current = true; });
    return () => { alive = false; texture.dispose(); };
  }, [screen, texture]);

  useFrame(({ clock }) => {
    if (!textureRef.current) return;
    const now = clock.elapsedTime;
    if (!dirty.current && now - last.current < 1 / 30) return;
    last.current = now;
    dirty.current = false;
    if (screen.draw(now, { reducedMotion })) textureRef.current.needsUpdate = true;
  });
  return texture;
}

function Phone({ reducedMotion }) {
  const map = useScreenTexture(reducedMotion);
  const body = useMemo(() => bodyGeometry(), []);
  const glass = useMemo(() => flatGeometry(GLASS_W - 0.004, GLASS_H - 0.004, CORNER - EDGE - 0.002), []);
  const screen = useMemo(() => flatGeometry(SCREEN_W, SCREEN_H, CORNER - EDGE - BEZEL * 0.9), []);
  const island = useMemo(() => flatGeometry(0.4, 0.116, 0.058, 2), []);
  const reflection = useMemo(() => glassReflectionTexture(), []);
  const reflectionMesh = useRef();
  const front = PHONE_D / 2;
  const side = PHONE_W / 2 + 0.006;

  // The sheen slides across the glass as the phone turns, like a real reflection.
  useFrame(() => {
    const mesh = reflectionMesh.current;
    if (!mesh) return;
    mesh.getWorldQuaternion(worldQuat);
    worldEuler.setFromQuaternion(worldQuat, "YXZ");
    reflection.offset.set(THREE.MathUtils.clamp(worldEuler.y * 0.9, -0.5, 0.5), worldEuler.x * 0.4);
  });

  return (
    <group>
      {/* Brushed-titanium style frame with a rounded edge */}
      <mesh geometry={body}>
        <meshPhysicalMaterial color="#e6ecee" metalness={1} roughness={0.24} clearcoat={0.5} clearcoatRoughness={0.2} />
      </mesh>
      {/* Cover glass (black border) */}
      <mesh geometry={glass} position={[0, 0, front + 0.0006]}>
        <meshPhysicalMaterial color="#040707" roughness={0.12} metalness={0} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      {/* Display */}
      <mesh geometry={screen} position={[0, 0, front + 0.0012]}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {/* Pill-shaped camera cut-out */}
      <mesh geometry={island} position={[0, SCREEN_H / 2 - 0.105, front + 0.0018]}>
        <meshBasicMaterial color="#020303" />
      </mesh>
      {/* Glass reflection over everything on the front */}
      <mesh ref={reflectionMesh} geometry={glass} position={[0, 0, front + 0.0026]}>
        <meshBasicMaterial map={reflection} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Back: frosted glass in the NEM colours */}
      <mesh geometry={glass} position={[0, 0, -front - 0.0006]} rotation={[0, Math.PI, 0]}>
        <meshPhysicalMaterial color="#bfeff2" roughness={0.42} metalness={0.15} clearcoat={1} clearcoatRoughness={0.3} />
      </mesh>
      {/* Side buttons: power on the right, two volume keys and a small key on the left */}
      <SideButton x={side} y={0.5} length={0.42} />
      <SideButton x={-side} y={0.92} length={0.13} />
      <SideButton x={-side} y={0.62} length={0.26} />
      <SideButton x={-side} y={0.28} length={0.26} />
    </group>
  );
}

/* Soft contact shadow under the phone, so it sits in space instead of floating flat. */
function ContactShadow({ shadowRef, width }) {
  const texture = useMemo(() => softShadowTexture(), []);
  return (
    <mesh ref={shadowRef} renderOrder={0}>
      <planeGeometry args={[width, width * 0.22]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} opacity={0} />
    </mesh>
  );
}

/* ---------- Numi, the polar bear ---------- */

function Numi({ height, reducedMotion }) {
  const texture = useLoader(THREE.TextureLoader, numiWave);
  const map = useMemo(() => {
    const t = texture.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [texture]);
  const aspect = texture.image.width / texture.image.height;
  const ref = useRef();
  // A slow, barely-there breath instead of a bouncy wave.
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return;
    const breath = Math.sin(clock.elapsedTime * 0.8);
    ref.current.scale.set(1, 1 + breath * 0.008, 1);
    ref.current.position.y = height / 2 + breath * height * 0.004;
  });
  return (
    <group>
      <mesh ref={ref} position={[0, height / 2, 0]}>
        <planeGeometry args={[height * aspect, height]} />
        <meshBasicMaterial map={map} transparent alphaTest={0.04} toneMapped={false} />
      </mesh>
      {/* a little snow mound to sit on */}
      <mesh position={[0, 0.02, -0.05]} scale={[height * 0.62, height * 0.16, height * 0.3]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.6} sheen={1} sheenColor="#d7f6ff" />
      </mesh>
    </group>
  );
}

/* ---------- Health accents (slow drift only) ---------- */

/* Holds a health object (DNA helix, capsule, AI nodes) and lets it float and turn slowly. */
function Floater({ position, scale = 1, spin = 0.12, tilt = [0, 0, 0], reducedMotion, children }) {
  const ref = useRef();
  const seed = position[0] * 3.1 + position[1] * 1.7;
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return;
    const t = clock.elapsedTime + seed;
    ref.current.rotation.y = tilt[1] + t * spin;
    ref.current.rotation.x = tilt[0] + Math.sin(t * 0.1) * 0.12;
    ref.current.position.y = position[1] + Math.sin(t * 0.7) * 0.04;
  });
  return (
    <group ref={ref} position={position} rotation={tilt} scale={scale}>
      {children}
    </group>
  );
}

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25);
  s.bezierCurveTo(0, 0.25, -0.05, 0, -0.25, 0);
  s.bezierCurveTo(-0.55, 0, -0.55, 0.35, -0.55, 0.35);
  s.bezierCurveTo(-0.55, 0.55, -0.35, 0.77, 0, 0.95);
  s.bezierCurveTo(0.35, 0.77, 0.55, 0.55, 0.55, 0.35);
  s.bezierCurveTo(0.55, 0.35, 0.55, 0, 0.25, 0);
  s.bezierCurveTo(0.1, 0, 0, 0.25, 0, 0.25);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSegments: 8, bevelSize: 0.09, bevelThickness: 0.09, curveSegments: 24 });
  geometry.center();
  geometry.rotateZ(Math.PI);
  return geometry;
}

function Heart({ position, scale, reducedMotion }) {
  const geometry = useMemo(() => heartGeometry(), []);
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return;
    const t = clock.elapsedTime;
    // Resting-heart-rate breathing (~5 s cycle), no pop.
    const pulse = 1 + Math.sin(t * 1.25) * 0.018;
    ref.current.scale.setScalar(scale * pulse);
    ref.current.rotation.y = Math.sin(t * 0.22) * 0.28;
    ref.current.position.y = position[1] + Math.sin(t * 0.7) * 0.04;
  });
  return (
    <mesh ref={ref} geometry={geometry} position={position} scale={scale}>
      <meshPhysicalMaterial color="#6fe3f2" emissive="#2187aa" emissiveIntensity={0.15} roughness={0.18} clearcoat={1} transparent opacity={0.92} />
    </mesh>
  );
}

function FrostRing({ radius, tilt, reducedMotion, speed = 0.02 }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (!ref.current || reducedMotion) return;
    ref.current.rotation.z += delta * speed;
  });
  return (
    <group rotation={tilt}>
      <mesh ref={ref}>
        <torusGeometry args={[radius, 0.01, 12, 200]} />
        <meshPhysicalMaterial color="#e8fdff" roughness={0.1} transparent opacity={0.35} clearcoat={1} />
      </mesh>
    </group>
  );
}

/* ---------- Choreography: slow, damped, no overshoot ---------- */

function Stage({ reducedMotion, progress, pointer }) {
  const phoneRig = useRef();
  const numiRig = useRef();
  const accents = useRef();
  const shadow = useRef();
  const { viewport, camera, size } = useThree();
  const view = viewport.getCurrentViewport(camera, [0, 0, 0]);
  const aspect = size.width / size.height;
  const narrow = aspect < 0.85;
  const scale = Math.min(1.08, (view.width * (narrow ? 0.56 : 0.5)) / PHONE_W, (view.height * 0.74) / PHONE_H);
  const halfH = (PHONE_H * scale) / 2;
  // Before scrolling the phone peeks up below the headline; scrolling lifts it to the centre.
  const startTop = view.height / 2 - view.height * (narrow ? 0.76 : 0.72);
  const startY = startTop - halfH;
  const endY = narrow ? -0.05 : -0.08;
  const numiHeight = narrow ? 0.95 * scale : 1.2 * scale;
  const numiX = narrow ? PHONE_W * scale * 0.4 : PHONE_W * scale * 0.72;
  // On wide screens the phone drifts toward the side the next section leaves open.
  const exitX = narrow ? 0 : Math.min(view.width * 0.2, 1.8);
  const exitTurn = narrow ? 0.35 : 0.55;

  useFrame((state, delta) => {
    const p = clamp01(progress.current.value);
    // Rise: the first ~70% of the pin lifts the phone to the centre.
    const e = ease(p / 0.7);
    // Settle: the rest of the pin turns it from a three-quarter view to face you.
    const f = reducedMotion ? 0 : ease((p - 0.66) / 0.34);
    // Exit: as the hero scrolls away the phone lags behind, turns away and recedes into the
    // world layer (scrubbed by scroll, never on its own).
    const x = reducedMotion ? 0 : ease(clamp01(progress.current.exit));
    const t = state.clock.elapsedTime;
    const idle = reducedMotion ? 0 : 1;
    const px = pointer.current.x;
    const py = pointer.current.y;

    if (phoneRig.current) {
      const g = phoneRig.current;
      // A few hundredths of a unit over ~10 s: a float you notice only if you look for it.
      g.position.y = THREE.MathUtils.lerp(startY, endY, e) + Math.sin(t * 0.62) * 0.022 * idle - x * view.height * 0.34;
      g.position.x = x * exitX;
      g.position.z = THREE.MathUtils.lerp(-0.5, 0.2, e) - x * 1.4;
      // Believable three-quarter view that straightens as it rises, then faces you.
      const rx = THREE.MathUtils.lerp(-0.26, 0.05, e) * (1 - f) + x * 0.2 + py * 0.04;
      const ry = THREE.MathUtils.lerp(0.4, -0.26, e) * (1 - f) + x * exitTurn + px * 0.1 + Math.sin(t * 0.3) * 0.018 * idle;
      const rz = THREE.MathUtils.lerp(0.045, 0.012, e) * (1 - f) - x * 0.05;
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 2.4, delta);
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry, 2.4, delta);
      g.rotation.z = THREE.MathUtils.damp(g.rotation.z, rz, 2.4, delta);

      if (shadow.current) {
        const s = shadow.current;
        s.position.set(g.position.x + 0.05, g.position.y - halfH - 0.16, g.position.z - 0.3);
        s.material.opacity = (0.25 + 0.35 * e) * (1 - x);
      }
    }
    if (numiRig.current) {
      const n = numiRig.current;
      // Numi glides in from the side and settles at the phone's base as you scroll.
      n.position.x = THREE.MathUtils.lerp(numiX + 0.4, numiX, e);
      n.position.y = THREE.MathUtils.lerp(startY - halfH * 0.35, endY - halfH * 0.98, e) - x * view.height * 0.34;
      n.position.x += x * exitX;
      n.position.z = 0.9;
      n.rotation.y = THREE.MathUtils.damp(n.rotation.y, px * 0.06, 2, delta);
    }
    if (accents.current) {
      // Foreground accents move a little faster than the page on the way out: depth parallax.
      accents.current.position.y = THREE.MathUtils.lerp(-0.6, 0, e) + x * view.height * 0.22;
      accents.current.rotation.x = x * 0.3;
      // Depth parallax: accents drift a little against the pointer.
      accents.current.position.x = THREE.MathUtils.damp(accents.current.position.x, -px * 0.08, 2, delta);
      accents.current.rotation.y = THREE.MathUtils.damp(accents.current.rotation.y, px * 0.05, 2, delta);
    }
  });

  const spread = narrow ? view.width * 0.42 : Math.min(view.width * 0.36, 3.4);

  return (
    <>
      <ContactShadow shadowRef={shadow} width={PHONE_W * scale * 1.5} />
      <group ref={phoneRig} scale={scale}>
        <Phone reducedMotion={reducedMotion} />
        <group position={[0, -PHONE_H / 2 + 0.05, 0]}>
          <FrostRing radius={1.6} tilt={[1.5, 0, 0.04]} reducedMotion={reducedMotion} />
        </group>
      </group>
      <group ref={numiRig}>
        <Numi height={numiHeight} reducedMotion={reducedMotion} />
      </group>
      <group ref={accents}>
        <Heart position={[-spread * 0.92, narrow ? 0.2 : 0.9, 0.4]} scale={narrow ? 0.28 : 0.38} reducedMotion={reducedMotion} />
        {/* The DNA helix needs the side margins of wider screens; on phones it would sit on the copy. */}
        {!narrow && (
          <Floater position={[spread * 1.16, 0.55, -0.4]} scale={0.5} spin={0.16} tilt={[0.15, 0, 0.35]} reducedMotion={reducedMotion}>
            <Helix />
          </Floater>
        )}
        <Floater position={[-spread * 1.05, -0.95, 0.2]} scale={narrow ? 0.34 : 0.48} spin={0.1} tilt={[0.3, 0, 0]} reducedMotion={reducedMotion}>
          <Capsule />
        </Floater>
        {!narrow && (
          <Floater position={[spread * 1.12, -1.05, -0.6]} scale={0.5} spin={0.08} reducedMotion={reducedMotion}>
            <NeuralCluster />
          </Floater>
        )}
      </group>
    </>
  );
}

function Scene(props) {
  const { reducedMotion, progress } = props;
  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[3, 5, 5]} intensity={1.4} />
      <directionalLight position={[-5, 1, 2]} intensity={0.6} color="#9fecb8" />
      <Environment resolution={256} frames={1}>
        {/* Soft studio key light: drives the long highlight on the metal frame */}
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 5, 4]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={3} color="#ffffff" position={[4, 2, 3]} rotation={[0, -Math.PI / 4, 0]} scale={[1.2, 8, 1]} />
        <Lightformer form="rect" intensity={2} color="#59e0f4" position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#9fecb8" position={[0, -5, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 4, 1]} />
      </Environment>
      <SoftAurora reducedMotion={reducedMotion} progress={progress} />
      <Stage {...props} />
      {!reducedMotion && <Sparkles count={14} scale={[10, 7, 4]} size={1.6} speed={0.06} color="#ffffff" opacity={0.4} />}
    </>
  );
}

export default function ArcticHeroScene({ reducedMotion, active, progress }) {
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (reducedMotion) return undefined;
    const handleMove = (event) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => window.removeEventListener("pointermove", handleMove);
  }, [reducedMotion]);

  return (
    <Canvas
      className="ah-canvas"
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, CAMERA_Z], fov: FOV }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <Scene reducedMotion={reducedMotion} progress={progress} pointer={pointer} />
      </Suspense>
    </Canvas>
  );
}

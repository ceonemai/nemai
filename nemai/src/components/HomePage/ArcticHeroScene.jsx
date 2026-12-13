import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import numiWave from "../../assets/images/numi-wave.webp";

import { createPhoneScreen, SCREEN_PT_W, SCREEN_PT_H } from "./phoneScreen";

/*
 * Two phones, proportioned like a modern flagship handset (~19.5:9 display, thin even bezels,
 * continuous-curvature corners, pill cut-out). Generic hardware only: no logos or branding.
 */
// 6.1" flagship body, 71.5 x 149.6 x 8.25 mm, scaled so the width is 1.46 units.
const PHONE_W = 1.46;
const PHONE_H = PHONE_W * (149.6 / 71.5);
const PHONE_D = PHONE_W * (8.25 / 71.5);
const EDGE = 0.02; // rounded lip where the flat titanium band meets the glass
const BEZEL = 0.028; // thin, even black border between glass edge and display
const CORNER = 0.2; // body corner radius, ~13.7% of the width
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
function squircleShape(width, height, radius, n = 4, segments = 18) {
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
    bevelSegments: 5,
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

// Light blue-silver titanium, like the reference.
const FRAME = { color: "#b3c3d6", metalness: 1, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.22 };

function SideButton({ x, y, length, flush = false }) {
  // Keys stand slightly proud of the band; the camera key sits nearly flush and reads darker.
  return (
    <RoundedBox args={[0.024, length, flush ? 0.06 : 0.07]} radius={0.01} smoothness={4} position={[x + Math.sign(x) * (flush ? -0.004 : 0), y, 0]}>
      <meshPhysicalMaterial {...FRAME} color={flush ? "#7f90a6" : "#b9c8da"} roughness={flush ? 0.18 : 0.3} />
    </RoundedBox>
  );
}

/* A thin polished lip around the cover glass: the chamfered edge that catches the light. */
function chamferGeometry() {
  const outer = squircleShape(GLASS_W + 0.034, GLASS_H + 0.034, CORNER - EDGE + 0.017);
  const inner = squircleShape(GLASS_W - 0.002, GLASS_H - 0.002, CORNER - EDGE - 0.001);
  outer.holes.push(new THREE.Path(inner.getPoints().reverse()));
  return new THREE.ShapeGeometry(outer, 24);
}

/*
 * The display is drawn in code onto a 1179x2556 canvas (the native pixel size of a 6.1" panel),
 * so it stays sharp at any zoom. It only re-uploads when the drawing changed, at most 30 times a
 * second, and the whole canvas stops rendering while the hero is offscreen or the tab is hidden.
 */
function useScreenTexture(mode, reducedMotion) {
  const gl = useThree((state) => state.gl);
  const screen = useMemo(() => createPhoneScreen({ mode }), [mode]);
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
    // Draw again once fonts and Numi are in, and twice more as a safety net, so the
    // static Home screen never stays empty on a slow first load.
    const redraw = () => { if (alive) { screen.invalidate(); dirty.current = true; } };
    screen.ready.then(redraw);
    const timers = [setTimeout(redraw, 1200), setTimeout(redraw, 3500)];
    return () => { alive = false; timers.forEach(clearTimeout); texture.dispose(); };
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

/* Generic flagship handset: silver titanium frame, black bezels, pill cut-out. No branding. */
function Phone({ mode, reducedMotion }) {
  const map = useScreenTexture(mode, reducedMotion);
  const body = useMemo(() => bodyGeometry(), []);
  const chamfer = useMemo(() => chamferGeometry(), []);
  const glass = useMemo(() => flatGeometry(GLASS_W - 0.004, GLASS_H - 0.004, CORNER - EDGE - 0.002), []);
  const screen = useMemo(() => flatGeometry(SCREEN_W, SCREEN_H, CORNER - EDGE - BEZEL * 0.9), []);
  // Dynamic-island-style pill: ~24% of the display width, a lens dot at its right end.
  const islandW = SCREEN_W * 0.245;
  const islandH = SCREEN_W * 0.074;
  const island = useMemo(() => flatGeometry(islandW, islandH, islandH / 2, 2), [islandW, islandH]);
  const islandY = SCREEN_H / 2 - SCREEN_H * 0.014 - islandH / 2;
  const reflection = useMemo(() => glassReflectionTexture(), []);
  const reflectionMesh = useRef();
  const front = PHONE_D / 2;
  const side = PHONE_W / 2 + 0.002;
  const at = (fromTop) => PHONE_H / 2 - fromTop * PHONE_H; // y for a fraction down from the top
  const bottom = -PHONE_H / 2;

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
      {/* Brushed silver titanium frame with a rounded edge */}
      <mesh geometry={body}>
        <meshPhysicalMaterial {...FRAME} />
      </mesh>
      {/* Polished chamfer around the glass: the crisp bright line along the edge */}
      <mesh geometry={chamfer} position={[0, 0, front + 0.0003]}>
        <meshPhysicalMaterial color="#e6eef8" metalness={1} roughness={0.14} clearcoat={1} clearcoatRoughness={0.06} />
      </mesh>
      {/* Cover glass (black border) */}
      <mesh geometry={glass} position={[0, 0, front + 0.0006]}>
        <meshPhysicalMaterial color="#000000" roughness={0.3} metalness={0} clearcoat={0.25} clearcoatRoughness={0.1} />
      </mesh>
      {/* Display */}
      <mesh geometry={screen} position={[0, 0, front + 0.0012]}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {/* Pill-shaped camera cut-out */}
      <mesh geometry={island} position={[0, islandY, front + 0.0018]}>
        <meshBasicMaterial color="#020303" />
      </mesh>
      <mesh position={[islandW / 2 - islandH / 2, islandY, front + 0.0021]}>
        <circleGeometry args={[islandH * 0.26, 24]} />
        <meshBasicMaterial color="#1b2433" />
      </mesh>
      {/* Glass reflection over everything on the front */}
      <mesh ref={reflectionMesh} geometry={glass} position={[0, 0, front + 0.0026]}>
        <meshBasicMaterial map={reflection} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Back: frosted silver glass */}
      <mesh geometry={glass} position={[0, 0, -front - 0.0006]} rotation={[0, Math.PI, 0]}>
        <meshPhysicalMaterial color="#9fb3c8" roughness={0.5} metalness={0.2} clearcoat={0.4} clearcoatRoughness={0.5} />
      </mesh>
      {/* Left: action key, volume up, volume down. Right: side key, and the camera key lower down. */}
      <SideButton x={-side} y={at(0.215)} length={PHONE_H * 0.034} />
      <SideButton x={-side} y={at(0.295)} length={PHONE_H * 0.058} />
      <SideButton x={-side} y={at(0.37)} length={PHONE_H * 0.058} />
      <SideButton x={side} y={at(0.335)} length={PHONE_H * 0.1} />
      <SideButton x={side} y={at(0.635)} length={PHONE_H * 0.06} flush />
      {/* Bottom edge: USB-C port flanked by speaker and microphone holes */}
      <RoundedBox args={[0.17, 0.03, 0.06]} radius={0.016} smoothness={3} position={[0, bottom + 0.004, 0]}>
        <meshBasicMaterial color="#060707" />
      </RoundedBox>
      {[-0.46, -0.42, -0.38, -0.34, -0.3, -0.26, 0.26, 0.3, 0.34, 0.38, 0.42, 0.46].map((x) => (
        <mesh key={x} position={[x, bottom + 0.004, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.03, 10]} />
          <meshBasicMaterial color="#060707" />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- The same handset seen from the back: frosted glass and the triple camera ---------- */

/* One lens: titanium surround, dark coated glass with concentric rings, a small glint. */
function Lens({ x, y, r }) {
  return (
    <group position={[x, y, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]}>
        <cylinderGeometry args={[r, r * 1.04, 0.06, 48]} />
        <meshPhysicalMaterial {...FRAME} color="#bccbdc" roughness={0.18} />
      </mesh>
      <mesh position={[0, 0, 0.0605]}>
        <ringGeometry args={[r * 0.74, r * 0.92, 48]} />
        <meshPhysicalMaterial color="#1a2030" metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.061]}>
        <circleGeometry args={[r * 0.74, 48]} />
        <meshPhysicalMaterial color="#0a1018" roughness={0.05} metalness={0.2} clearcoat={1} clearcoatRoughness={0.02} />
      </mesh>
      <mesh position={[0, 0, 0.0615]}>
        <ringGeometry args={[r * 0.38, r * 0.46, 48]} />
        <meshBasicMaterial color="#3a3f7a" transparent opacity={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.062]}>
        <circleGeometry args={[r * 0.2, 32]} />
        <meshBasicMaterial color="#131c2a" />
      </mesh>
      <mesh position={[-r * 0.3, r * 0.32, 0.0625]}>
        <circleGeometry args={[r * 0.1, 20]} />
        <meshBasicMaterial color="#eef4ff" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

function PhoneBack() {
  const body = useMemo(() => bodyGeometry(), []);
  const glass = useMemo(() => flatGeometry(GLASS_W - 0.004, GLASS_H - 0.004, CORNER - EDGE - 0.002), []);
  const plateauSize = PHONE_W * 0.5;
  const plateau = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(squircleShape(plateauSize, plateauSize, plateauSize * 0.24), {
      depth: 0.016,
      curveSegments: 1,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 4,
    });
    geometry.computeVertexNormals();
    return geometry;
  }, [plateauSize]);
  const face = PHONE_D / 2;
  const side = PHONE_W / 2 + 0.002;
  const at = (fromTop) => PHONE_H / 2 - fromTop * PHONE_H;
  const px = -PHONE_W / 2 + 0.06 + plateauSize / 2;
  const py = PHONE_H / 2 - 0.06 - plateauSize / 2;
  const r = plateauSize * 0.215; // lens outer diameter ~43% of the plateau
  const o = plateauSize * 0.228; // lenses nearly touching

  // Seen from the back, the keys swap sides: action and volume are on the right here.
  return (
    <group>
      <mesh geometry={body}>
        <meshPhysicalMaterial {...FRAME} />
      </mesh>
      {/* Frosted matte back glass, tinted like the frame. No logo. */}
      <mesh geometry={glass} position={[0, 0, face + 0.0006]}>
        <meshPhysicalMaterial color="#9fb3c8" roughness={0.62} metalness={0.2} clearcoat={0.3} clearcoatRoughness={0.6} />
      </mesh>
      <group position={[px, py, face + 0.001]}>
        <mesh geometry={plateau}>
          <meshPhysicalMaterial color="#a6b9cd" roughness={0.36} metalness={0.25} clearcoat={0.8} clearcoatRoughness={0.2} />
        </mesh>
        <group position={[0, 0, 0.028]}>
          <Lens x={-o} y={o} r={r} />
          <Lens x={-o} y={-o} r={r} />
          <Lens x={o * 1.02} y={0} r={r} />
          {/* flash and the small depth-sensor dot */}
          <mesh position={[o * 1.12, o * 1.2, 0.004]}>
            <circleGeometry args={[r * 0.36, 32]} />
            <meshPhysicalMaterial color="#e9e3cf" roughness={0.35} />
          </mesh>
          <mesh position={[o * 1.12, -o * 1.2, 0.004]}>
            <circleGeometry args={[r * 0.22, 32]} />
            <meshBasicMaterial color="#161c26" />
          </mesh>
        </group>
      </group>
      <SideButton x={side} y={at(0.215)} length={PHONE_H * 0.034} />
      <SideButton x={side} y={at(0.295)} length={PHONE_H * 0.058} />
      <SideButton x={side} y={at(0.37)} length={PHONE_H * 0.058} />
      <SideButton x={-side} y={at(0.335)} length={PHONE_H * 0.1} />
      <SideButton x={-side} y={at(0.635)} length={PHONE_H * 0.06} flush />
    </group>
  );
}

/* Soft contact shadow under the phones, so they sit in space instead of floating flat. */
function ContactShadow({ shadowRef, width }) {
  const texture = useMemo(() => softShadowTexture(), []);
  return (
    <mesh ref={shadowRef} renderOrder={0}>
      <planeGeometry args={[width, width * 0.2]} />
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

/* ---------- Choreography: two floating phones, slow and damped, no overshoot ---------- */

// Front phone (Chat): higher and to the right. Back phone (Home): lower left, further away.
// Both lean ~25-30 degrees and turn a little in depth, like a product shot.
const FRONT = { rot: [0.08, -0.2, 0.28], z: 0.25 };
const BACK = { rot: [0.12, 0.24, 0.34], z: -0.9 };
// A third handset behind the Home phone, turned to show its back and triple camera.
const REAR = { rot: [0.1, 0.32, 0.3], z: -2 };
// Dev only: /?phone-front shows one phone straight on, to compare with the reference photo.
const FRONT_VIEW = import.meta.env.DEV && new URLSearchParams(window.location.search).has("phone-front");
const BACK_VIEW = import.meta.env.DEV && new URLSearchParams(window.location.search).has("phone-back");

function Stage({ reducedMotion, progress, pointer }) {
  const frontRig = useRef();
  const backRig = useRef();
  const rearRig = useRef();
  const numiRig = useRef();
  const shadow = useRef();
  const { viewport, camera, size } = useThree();
  const view = viewport.getCurrentViewport(camera, [0, 0, 0]);
  const narrow = size.width / size.height < 0.85;
  const scale = Math.min(0.98, (view.height * (narrow ? 0.5 : 0.6)) / PHONE_H, (view.width * (narrow ? 0.4 : 0.24)) / PHONE_W);
  const pw = PHONE_W * scale;
  const ph = PHONE_H * scale;
  const frontX = pw * (narrow ? 0.26 : 0.42);
  const backX = -pw * (narrow ? 0.36 : 0.56);
  const frontDy = ph * 0.08;

  const backDy = -ph * 0.06;
  const rearX = backX - pw * 0.4;
  const rearDy = ph * 0.3;
  // Before scrolling the phones peek up below the headline; scrolling lifts them to the centre.
  const startTop = view.height / 2 - view.height * (narrow ? 0.78 : 0.74);
  const startY = startTop - ph * 0.5 - frontDy;
  const endY = narrow ? -0.1 : -0.12;
  const numiHeight = (narrow ? 0.8 : 1.0) * scale;
  const numiX = frontX + pw * (narrow ? 0.5 : 0.86);
  const exitX = narrow ? 0 : Math.min(view.width * 0.18, 1.6);

  useFrame((state, delta) => {
    if (FRONT_VIEW || BACK_VIEW) return;
    const p = clamp01(progress.current.value);
    const e = ease(p / 0.7);
    const f = reducedMotion ? 0 : ease((p - 0.66) / 0.34);
    const x = reducedMotion ? 0 : ease(clamp01(progress.current.exit));
    const t = state.clock.elapsedTime;
    const idle = reducedMotion ? 0 : 1;
    const px = pointer.current.x;
    const py = pointer.current.y;
    const baseY = THREE.MathUtils.lerp(startY, endY, e) - x * view.height * 0.34;

    const place = (g, conf, cx, dy, phase, k) => {
      if (!g) return;
      // Calm float: a few hundredths of a unit over ~9 s, each phone on its own phase.
      g.position.x = cx + x * exitX;
      g.position.y = baseY + dy + Math.sin(t * 0.7 + phase) * 0.03 * idle;
      g.position.z = conf.z - x * 1.4;
      // The lean relaxes a little at the end of the pin, then the phones turn away as they leave.
      const settle = 1 - 0.3 * f;
      const rx = conf.rot[0] * settle + x * 0.2 + py * 0.03 * k;
      const ry = conf.rot[1] * settle + x * 0.5 + px * 0.08 * k + Math.sin(t * 0.3 + phase) * 0.02 * idle;
      const rz = conf.rot[2] * settle - x * 0.06;
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 2.4, delta);
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry, 2.4, delta);
      g.rotation.z = THREE.MathUtils.damp(g.rotation.z, rz, 2.4, delta);
    };
    place(frontRig.current, FRONT, frontX, frontDy, 0, 1);
    place(backRig.current, BACK, backX, backDy, 1.9, 0.6);
    place(rearRig.current, REAR, rearX, rearDy, 3.1, 0.4);

    if (shadow.current) {
      shadow.current.position.set((frontX + backX) / 2 + x * exitX, baseY - ph * 0.56, -1.2 - x * 1.4);
      shadow.current.material.opacity = (0.22 + 0.3 * e) * (1 - x);
    }
    if (numiRig.current) {
      const n = numiRig.current;
      // Numi settles beside the front phone, sitting on the snow, as you scroll.
      n.position.x = THREE.MathUtils.lerp(numiX + 0.4, numiX, e) + x * exitX;
      n.position.y = baseY - ph * 0.5;
      n.position.z = 0.7;
      n.rotation.y = THREE.MathUtils.damp(n.rotation.y, px * 0.06, 2, delta);
    }
  });

  if (BACK_VIEW) {
    // The reference shot: back phone upper left, a front phone overlapping it lower right.
    const s = Math.min(view.height * 0.7 / PHONE_H, view.width * 0.4 / PHONE_W);
    return (
      <>
        <group position={[-PHONE_W * s * 0.42, PHONE_H * s * 0.08, -0.6]} rotation={[0, -0.22, 0]} scale={s}>
          <PhoneBack />
        </group>
        <group position={[PHONE_W * s * 0.42, -PHONE_H * s * 0.08, 0.2]} rotation={[0, -0.3, 0]} scale={s}>
          <Phone mode="home" reducedMotion />
        </group>
      </>
    );
  }
  if (FRONT_VIEW) {
    return (
      <group scale={Math.min(view.height * 0.86 / PHONE_H, view.width * 0.8 / PHONE_W)}>
        <Phone mode="home" reducedMotion />
      </group>
    );
  }

  return (
    <>
      <ContactShadow shadowRef={shadow} width={pw * 3.2} />
      <group ref={backRig} position={[backX, startY + backDy, BACK.z]} rotation={BACK.rot} scale={scale}>
        <Phone mode="home" reducedMotion={reducedMotion} />
      </group>
      {!narrow && (
        <group ref={rearRig} position={[rearX, startY + rearDy, REAR.z]} rotation={REAR.rot} scale={scale}>
          <PhoneBack />
        </group>
      )}
      <group ref={frontRig} position={[frontX, startY + frontDy, FRONT.z]} rotation={FRONT.rot} scale={scale}>
        <Phone mode="chat" reducedMotion={reducedMotion} />
      </group>
      <group ref={numiRig}>
        <Numi height={numiHeight} reducedMotion={reducedMotion} />
      </group>
    </>
  );
}

function Scene(props) {
  const { reducedMotion, progress } = props;
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 5]} intensity={1.3} />
      <directionalLight position={[-5, 1, 2]} intensity={0.5} color="#cfefff" />
      <Environment resolution={256} frames={1}>
        {/* Soft studio lighting: a wide key from above and two long strips that draw
            the polished highlights along the dark metal frames. */}
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 5, 4]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={3.2} color="#ffffff" position={[4, 2, 3]} rotation={[0, -Math.PI / 4, 0]} scale={[1.2, 8, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[-4.5, 0, 3]} rotation={[0, Math.PI / 4, 0]} scale={[0.8, 8, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#bfefff" position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#e8f7f5" position={[0, -5, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 4, 1]} />
        {/* A broad soft fill from the camera side, so the silver frame reads bright, not dark */}
        <Lightformer form="rect" intensity={1.1} color="#eef4f6" position={[0, 0, 9]} scale={[24, 16, 1]} />
      </Environment>
      <SoftAurora reducedMotion={reducedMotion} progress={progress} />
      <Stage {...props} />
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
      dpr={[1, window.innerWidth < 860 ? 1.5 : 1.75]}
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

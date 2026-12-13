import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import numiWave from "../../assets/images/numi-wave.webp";

const SCREEN_IMAGE = `${import.meta.env.BASE_URL}app%20screenshot/app%20home.jpg`;
const SCREEN_VIDEO = `${import.meta.env.BASE_URL}app%20screenshot/app%20record.mp4`;

const PHONE_W = 1.46;
const PHONE_H = 3.16;
const PHONE_D = 0.17;
const SCREEN_W = PHONE_W - 0.12;
const SCREEN_H = PHONE_H - 0.12;
const CAMERA_Z = 8;
const FOV = 32;

const ease = (t) => 1 - (1 - t) ** 3;
const clamp01 = (t) => Math.min(1, Math.max(0, t));

function roundedRectGeometry(width, height, radius) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ShapeGeometry(shape, 16);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, (position.getX(i) - x) / width, (position.getY(i) - y) / height);
  }
  return geometry;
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

function useVideoTexture(enabled, onEnded) {
  const [texture, setTexture] = useState(null);
  const endedRef = useRef(onEnded);
  useEffect(() => { endedRef.current = onEnded; }, [onEnded]);

  useEffect(() => {
    if (!enabled) return undefined;
    const video = document.createElement("video");
    video.src = SCREEN_VIDEO;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    let videoTexture;
    const handleReady = () => {
      videoTexture = new THREE.VideoTexture(video);
      coverTexture(videoTexture, video.videoWidth / video.videoHeight || 0.46);
      setTexture(videoTexture);
      video.play().catch(() => endedRef.current?.());
    };
    const handleEnded = () => endedRef.current?.();
    video.addEventListener("loadeddata", handleReady, { once: true });
    video.addEventListener("ended", handleEnded);
    video.addEventListener("error", handleEnded);
    return () => {
      video.pause();
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("error", handleEnded);
      video.removeAttribute("src");
      video.load();
      videoTexture?.dispose();
      setTexture(null);
    };
  }, [enabled]);

  return texture;
}

/* ---------- Aurora warp: prismatic light streaks racing out of the horizon ---------- */

const warpVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const warpFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAspect;
  uniform float uBoost;
  uniform vec2 uCenter;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n) * 43758.5453123); }

  vec3 palette(float t) {
    vec3 cyan = vec3(0.35, 0.88, 0.96);
    vec3 mint = vec3(0.62, 0.93, 0.72);
    vec3 violet = vec3(0.66, 0.6, 1.0);
    vec3 blush = vec3(1.0, 0.77, 0.88);
    vec3 blue = vec3(0.27, 0.6, 0.76);
    t = fract(t) * 5.0;
    if (t < 1.0) return mix(cyan, mint, t);
    if (t < 2.0) return mix(mint, violet, t - 1.0);
    if (t < 3.0) return mix(violet, blush, t - 2.0);
    if (t < 4.0) return mix(blush, blue, t - 3.0);
    return mix(blue, cyan, t - 4.0);
  }

  void main() {
    vec2 p = vUv - uCenter;
    p.x *= uAspect;
    float r = length(p);
    float a = atan(p.y, p.x);

    float rays = 0.0;
    vec3 tint = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float count = 70.0 + fi * 46.0;
      float x = (a / 6.2831853 + 0.5) * count;
      float id = floor(x);
      float f = fract(x);
      float h = hash(id * 1.37 + fi * 17.1);
      if (h < 0.5) continue;
      float width = pow(smoothstep(0.5, 0.0, abs(f - 0.5)), 3.5);
      float speed = (0.08 + h * 0.16) * uBoost;
      float seg = fract(log(r + 0.03) * 0.9 - uTime * speed + h * 9.0);
      float len = 0.32 + 0.45 * hash(id * 3.1 + fi);
      float streak = smoothstep(0.0, 0.08, seg) * (1.0 - smoothstep(len * 0.55, len, seg));
      float s = width * streak * (0.45 + 0.55 * h);
      rays += s;
      tint += s * palette(h * 1.7 + a * 0.12 + fi * 0.21);
    }

    // Spread mostly along the horizon, like light skimming across the ice.
    float horizon = 0.08 + 0.92 * pow(abs(cos(a)), 3.0);
    float band = exp(-pow((vUv.y - uCenter.y) * 2.4, 2.0));
    float fadeIn = smoothstep(0.06, 0.42, r);
    float fadeOut = 1.0 - smoothstep(0.75, 1.35, r);
    float alpha = clamp(rays * horizon * band * fadeIn * fadeOut * 0.6, 0.0, 0.5);
    alpha *= 1.0 - smoothstep(0.55, 0.9, vUv.y) * 0.7;
    vec3 col = rays > 0.0 ? tint / rays : vec3(1.0);
    col = mix(col, vec3(1.0), 0.35); // pastel, easier on the eyes

    // Soft white bloom at the vanishing point.
    float glow = exp(-r * r * 6.0) * 0.55 * band;
    vec3 outCol = mix(col, vec3(1.0), glow / (alpha + glow + 0.0001));
    gl_FragColor = vec4(outCol, clamp(alpha + glow, 0.0, 1.0));
  }
`;

function AuroraWarp({ reducedMotion, progress }) {
  const material = useRef();
  const { viewport, camera, size } = useThree();
  const depth = -5;
  const view = viewport.getCurrentViewport(camera, [0, 0, depth]);
  const uniforms = useMemo(() => ({
    uTime: { value: 3 },
    uAspect: { value: 1 },
    uBoost: { value: 1 },
    uCenter: { value: new THREE.Vector2(0.5, 0.36) },
  }), []);

  useFrame((_, delta) => {
    const m = material.current;
    if (!m) return;
    m.uniforms.uAspect.value = size.width / size.height;
    const p = progress.current.value;
    // The streaks surge while the phone rises, then settle.
    m.uniforms.uBoost.value = 1 + Math.sin(Math.min(p, 1) * Math.PI) * 0.6;
    if (!reducedMotion) m.uniforms.uTime.value += delta;
    m.uniforms.uCenter.value.y = 0.36 + p * 0.12;
  });

  return (
    <mesh position={[0, 0, depth]} renderOrder={-1}>
      <planeGeometry args={[view.width * 1.02, view.height * 1.02]} />
      <shaderMaterial
        ref={material}
        vertexShader={warpVertex}
        fragmentShader={warpFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

/* ---------- Phone ---------- */

function Phone({ slide, onVideoEnded, reducedMotion }) {
  const image = useLoader(THREE.TextureLoader, SCREEN_IMAGE);
  const imageTexture = useMemo(() => {
    const texture = image.clone();
    coverTexture(texture, image.image.width / image.image.height);
    return texture;
  }, [image]);
  const videoTexture = useVideoTexture(slide === 1, onVideoEnded);
  const screenGeometry = useMemo(() => roundedRectGeometry(SCREEN_W, SCREEN_H, 0.17), []);
  const bezelGeometry = useMemo(() => roundedRectGeometry(PHONE_W - 0.04, PHONE_H - 0.04, 0.21), []);
  const islandGeometry = useMemo(() => roundedRectGeometry(0.42, 0.12, 0.06), []);
  const map = slide === 1 && videoTexture ? videoTexture : imageTexture;
  const front = PHONE_D / 2;

  return (
    <group>
      <RoundedBox args={[PHONE_W, PHONE_H, PHONE_D]} radius={0.08} smoothness={6}>
        <meshPhysicalMaterial color="#dfe9ec" metalness={0.92} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} />
      </RoundedBox>
      <mesh geometry={bezelGeometry} position={[0, 0, front + 0.001]}>
        <meshStandardMaterial color="#05090a" roughness={0.3} />
      </mesh>
      <mesh geometry={screenGeometry} position={[0, 0, front + 0.002]}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      <mesh geometry={islandGeometry} position={[0, SCREEN_H / 2 - 0.13, front + 0.004]}>
        <meshBasicMaterial color="#030505" />
      </mesh>
      {/* Back: a frosted glass panel with the NEM colours */}
      <mesh position={[0, 0, -front - 0.001]} rotation={[0, Math.PI, 0]} geometry={bezelGeometry}>
        <meshPhysicalMaterial color="#bfeff2" roughness={0.35} metalness={0.2} clearcoat={1} />
      </mesh>
      <RoundedBox args={[0.035, 0.4, 0.07]} radius={0.014} position={[PHONE_W / 2 + 0.012, 0.62, 0]}>
        <meshStandardMaterial color="#cfdde1" metalness={0.95} roughness={0.2} />
      </RoundedBox>
      <RoundedBox args={[0.035, 0.27, 0.07]} radius={0.014} position={[-PHONE_W / 2 - 0.012, 0.82, 0]}>
        <meshStandardMaterial color="#cfdde1" metalness={0.95} roughness={0.2} />
      </RoundedBox>
      <RoundedBox args={[0.035, 0.27, 0.07]} radius={0.014} position={[-PHONE_W / 2 - 0.012, 0.48, 0]}>
        <meshStandardMaterial color="#cfdde1" metalness={0.95} roughness={0.2} />
      </RoundedBox>
      {!reducedMotion && <ScreenSweep front={front} />}
    </group>
  );
}

function ScreenSweep({ front }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = (clock.elapsedTime % 7) / 7;
    ref.current.position.x = THREE.MathUtils.lerp(-1.5, 1.5, t);
    ref.current.material.opacity = Math.sin(t * Math.PI) * 0.06;
  });
  return (
    <mesh ref={ref} position={[0, 0, front + 0.006]} rotation={[0, 0, -0.5]}>
      <planeGeometry args={[0.4, 4.2]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/* ---------- Numi, the polar bear ---------- */

function Numi({ height }) {
  const texture = useLoader(THREE.TextureLoader, numiWave);
  const map = useMemo(() => {
    const t = texture.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [texture]);
  const aspect = texture.image.width / texture.image.height;
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.7) * 0.04;
    ref.current.position.y = height / 2 + Math.abs(Math.sin(clock.elapsedTime * 1.7)) * 0.04;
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

/* ---------- Ice and health accents ---------- */

function IceShard({ position, scale = 1, spin = 1, reducedMotion }) {
  const ref = useRef();
  const seed = useMemo(() => position[0] * 3.1 + position[1] * 1.7, [position]);
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return;
    const t = clock.elapsedTime + seed;
    ref.current.rotation.y = t * 0.4 * spin;
    ref.current.rotation.x = Math.sin(t * 0.5) * 0.4;
    ref.current.position.y = position[1] + Math.sin(t * 0.8) * 0.12;
  });
  return (
    <mesh ref={ref} position={position} scale={[scale * 0.62, scale, scale * 0.62]}>
      <octahedronGeometry args={[0.34, 0]} />
      <meshPhysicalMaterial color="#f2fdff" emissive="#9fe9f5" emissiveIntensity={0.25} roughness={0.06} metalness={0.05} transparent opacity={0.9} clearcoat={1} iridescence={0.6} iridescenceIOR={1.3} flatShading />
    </mesh>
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
    const beat = 1 + Math.max(0, Math.sin(t * 5.2)) ** 8 * 0.12;
    ref.current.scale.setScalar(scale * beat);
    ref.current.rotation.y = Math.sin(t * 0.6) * 0.5;
    ref.current.position.y = position[1] + Math.sin(t * 0.9) * 0.1;
  });
  return (
    <mesh ref={ref} geometry={geometry} position={position} scale={scale}>
      <meshPhysicalMaterial color="#6fe3f2" emissive="#2187aa" emissiveIntensity={0.2} roughness={0.12} clearcoat={1} />
    </mesh>
  );
}

function FrostRing({ radius, tilt, reducedMotion, speed = 0.15 }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (!ref.current || reducedMotion) return;
    ref.current.rotation.z += delta * speed;
  });
  return (
    <group rotation={tilt}>
      <mesh ref={ref}>
        <torusGeometry args={[radius, 0.018, 16, 200]} />
        <meshPhysicalMaterial color="#e8fdff" roughness={0.08} transparent opacity={0.7} clearcoat={1} iridescence={1} iridescenceIOR={1.4} />
      </mesh>
    </group>
  );
}

/* ---------- Choreography ---------- */

function Stage({ slide, onVideoEnded, reducedMotion, progress, pointer }) {
  const phoneRig = useRef();
  const numiRig = useRef();
  const accents = useRef();
  const { viewport, camera, size } = useThree();
  const view = viewport.getCurrentViewport(camera, [0, 0, 0]);
  const aspect = size.width / size.height;
  const narrow = aspect < 0.85;
  const scale = Math.min(1.05, (view.width * (narrow ? 0.56 : 0.5)) / PHONE_W, (view.height * 0.72) / PHONE_H);
  const halfH = (PHONE_H * scale) / 2;
  // Before scrolling the phone peeks up below the headline; scrolling lifts it to the centre.
  const startTop = view.height / 2 - view.height * (narrow ? 0.76 : 0.72);
  const startY = startTop - halfH;
  const endY = narrow ? -0.05 : -0.08;
  const numiHeight = narrow ? 0.95 * scale : 1.2 * scale;
  const numiX = narrow ? PHONE_W * scale * 0.4 : PHONE_W * scale * 0.72;

  useFrame((state, delta) => {
    const p = clamp01(progress.current.value);
    const e = ease(p);
    const t = state.clock.elapsedTime;
    const idle = reducedMotion ? 0 : 1;

    if (phoneRig.current) {
      const g = phoneRig.current;
      g.position.y = THREE.MathUtils.lerp(startY, endY, e) + Math.sin(t * 0.9) * 0.05 * idle;
      g.position.z = THREE.MathUtils.lerp(-0.6, 0.2, e);
      const rx = THREE.MathUtils.lerp(-0.42, 0.02, e) + pointer.current.y * 0.08;
      const ry = THREE.MathUtils.lerp(0.5, -0.16, e) + pointer.current.x * 0.22 + Math.sin(t * 0.4) * 0.05 * idle;
      const rz = THREE.MathUtils.lerp(0.1, 0, e);
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 4, delta);
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry, 4, delta);
      g.rotation.z = THREE.MathUtils.damp(g.rotation.z, rz, 4, delta);
    }
    if (numiRig.current) {
      const n = numiRig.current;
      // Numi slides in from the side and settles at the phone's base as you scroll.
      n.position.x = THREE.MathUtils.lerp(numiX + 0.55, numiX, e);
      n.position.y = THREE.MathUtils.lerp(startY - halfH * 0.35, endY - halfH * 0.98, e);
      n.position.z = 0.9;
      n.rotation.y = pointer.current.x * 0.15;
    }
    if (accents.current) {
      accents.current.position.y = THREE.MathUtils.lerp(-0.9, 0, e);
      accents.current.rotation.y = THREE.MathUtils.damp(accents.current.rotation.y, pointer.current.x * 0.12, 3, delta);
    }
  });

  const spread = narrow ? view.width * 0.42 : Math.min(view.width * 0.36, 3.4);

  return (
    <>
      <group ref={phoneRig} scale={scale}>
        <Phone slide={slide} onVideoEnded={onVideoEnded} reducedMotion={reducedMotion} />
        <group position={[0, -PHONE_H / 2 + 0.05, 0]}>
          <FrostRing radius={1.35} tilt={[1.5, 0, 0.06]} reducedMotion={reducedMotion} />
          <FrostRing radius={1.85} tilt={[1.5, 0, -0.04]} reducedMotion={reducedMotion} speed={-0.1} />
        </group>
      </group>
      <group ref={numiRig}>
        <Numi height={numiHeight} />
      </group>
      <group ref={accents}>
        <Heart position={[-spread * 0.92, narrow ? 0.2 : 0.9, 0.4]} scale={narrow ? 0.3 : 0.42} reducedMotion={reducedMotion} />
        <IceShard position={[spread * 0.9, 1.35, -0.4]} scale={narrow ? 0.7 : 1} reducedMotion={reducedMotion} />
        <IceShard position={[-spread * 1.05, -0.9, 0.2]} scale={narrow ? 0.55 : 0.8} spin={-1} reducedMotion={reducedMotion} />
        <IceShard position={[spread * 1.12, -0.55, 0.5]} scale={0.55} reducedMotion={reducedMotion} />
        <IceShard position={[-spread * 1.15, 2.15, -1.2]} scale={0.45} spin={-1} reducedMotion={reducedMotion} />
      </group>
    </>
  );
}

function Scene(props) {
  const { reducedMotion, progress } = props;
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 5, 5]} intensity={1.5} />
      <directionalLight position={[-5, 1, 2]} intensity={0.7} color="#9fecb8" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 5, 4]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#59e0f4" position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#b8a8ff" position={[6, 0, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#9fecb8" position={[0, -5, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 4, 1]} />
      </Environment>
      <AuroraWarp reducedMotion={reducedMotion} progress={progress} />
      <Stage {...props} />
      {!reducedMotion && <Sparkles count={90} scale={[10, 7, 4]} size={3.4} speed={0.4} color="#ffffff" opacity={0.95} />}
    </>
  );
}

export default function ArcticHeroScene({ slide, onVideoEnded, reducedMotion, active, progress }) {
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
      dpr={[1, 1.5]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, CAMERA_Z], fov: FOV }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <Scene slide={slide} onVideoEnded={onVideoEnded} reducedMotion={reducedMotion} progress={progress} pointer={pointer} />
      </Suspense>
    </Canvas>
  );
}

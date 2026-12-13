import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * Health-AI set pieces for the 3D layers, in the same calm frosted-glass look as the heart:
 * a DNA double helix, a capsule, a water drop, an AI node cluster and a heartbeat ribbon.
 * Each object is built once, merged into one or two meshes, and sized to about 1 unit tall,
 * so the scenes can place, scale and spin them like any other mesh.
 */

export function GlassMaterial({ color = "#e9fbff", glow = "#8fe3f2", glowIntensity = 0.22, opacity = 0.86 }) {
  return (
    <meshPhysicalMaterial
      color={color}
      emissive={glow}
      emissiveIntensity={glowIntensity}
      roughness={0.14}
      metalness={0.04}
      clearcoat={1}
      clearcoatRoughness={0.08}
      iridescence={0.35}
      iridescenceIOR={1.3}
      transparent
      opacity={opacity}
    />
  );
}

const up = new THREE.Vector3(0, 1, 0);

/* A cylinder from a to b, as geometry (for merging). */
function rodGeometry(a, b, radius, segments = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const geometry = new THREE.CylinderGeometry(radius, radius, dir.length(), segments, 1);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()));
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  geometry.translate(mid.x, mid.y, mid.z);
  return geometry;
}

function sphereAt(p, r, detail = 12) {
  const geometry = new THREE.SphereGeometry(r, detail, Math.round(detail * 0.75));
  geometry.translate(p.x, p.y, p.z);
  return geometry;
}

/* Strip uv/normal differences so merge works across primitive types. */
function clean(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  Object.keys(g.attributes).forEach((name) => {
    if (name !== "position" && name !== "normal") g.deleteAttribute(name);
  });
  return g;
}

function helixGeometry() {
  const parts = [];
  const turns = 1.15;
  const rungs = 11;
  const height = 1.9;
  const radius = 0.36;
  const strand = (phase) => {
    const pts = [];
    for (let i = 0; i <= 48; i += 1) {
      const t = i / 48;
      const a = t * Math.PI * 2 * turns + phase;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height - height / 2, Math.sin(a) * radius));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.065, 12, false);
  };
  parts.push(strand(0), strand(Math.PI));
  for (let i = 0; i < rungs; i += 1) {
    const t = (i + 0.5) / rungs;
    const a = t * Math.PI * 2 * turns;
    const y = t * height - height / 2;
    const p = new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
    const q = new THREE.Vector3(-p.x, y, -p.z);
    parts.push(rodGeometry(p, q, 0.032), sphereAt(p, 0.1), sphereAt(q, 0.1));
  }
  return mergeGeometries(parts.map(clean));
}

export function Helix() {
  const geometry = useMemo(() => helixGeometry(), []);
  return (
    <mesh geometry={geometry}>
      <GlassMaterial color="#a6ecf4" glow="#2187aa" glowIntensity={0.22} opacity={0.92} />
    </mesh>
  );
}

function capsuleHalf() {
  const r = 0.3;
  const pts = [];
  for (let i = 0; i <= 16; i += 1) {
    const th = (i / 16) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(0.0001, Math.sin(th) * r), -0.62 + r - Math.cos(th) * r));
  }
  pts.push(new THREE.Vector2(r, 0));
  pts.push(new THREE.Vector2(0.0001, 0));
  return new THREE.LatheGeometry(pts, 40);
}

export function Capsule() {
  const half = useMemo(() => capsuleHalf(), []);
  return (
    <group rotation={[0, 0, 0.9]}>
      <mesh geometry={half}>
        <GlassMaterial color="#8fe6ef" glow="#2187aa" glowIntensity={0.2} opacity={0.9} />
      </mesh>
      <mesh geometry={half} rotation={[Math.PI, 0, 0]}>
        <GlassMaterial color="#ffffff" glow="#ccecd4" glowIntensity={0.18} opacity={0.92} />
      </mesh>
    </group>
  );
}

function dropGeometry() {
  const pts = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = (i / 40) * Math.PI;
    pts.push(new THREE.Vector2(Math.max(0.0001, Math.sin(t) * Math.sin(t / 2) * 0.48), Math.cos(t) * 0.55));
  }
  const geometry = new THREE.LatheGeometry(pts, 40);
  geometry.translate(0, -0.05, 0);
  return geometry;
}

export function Droplet() {
  const geometry = useMemo(() => dropGeometry(), []);
  return (
    <mesh geometry={geometry}>
      <GlassMaterial color="#b4effa" glow="#59e0f4" glowIntensity={0.26} opacity={0.88} />
    </mesh>
  );
}

const NODES = [
  [0, 0.42, 0.1], [-0.42, 0.12, -0.1], [0.4, 0.18, -0.12], [-0.22, -0.34, 0.14],
  [0.26, -0.3, 0.1], [0, -0.02, 0.32], [0.05, 0.05, -0.36],
].map((p) => new THREE.Vector3(...p));

function neuralGeometry() {
  const links = [];
  NODES.forEach((a, i) => NODES.forEach((b, j) => {
    if (j > i && a.distanceTo(b) < 0.62) links.push(rodGeometry(a, b, 0.024, 8));
  }));
  const nodes = NODES.map((p, i) => sphereAt(p, i === 5 ? 0.13 : 0.095, 16));
  return { links: mergeGeometries(links.map(clean)), nodes: mergeGeometries(nodes.map(clean)) };
}

/* A small AI node cluster: glowing nodes joined by fine glass links. */
export function NeuralCluster() {
  const { links, nodes } = useMemo(() => neuralGeometry(), []);
  return (
    <group>
      <mesh geometry={links}>
        <GlassMaterial color="#a8e8c4" glow="#8bdaa1" glowIntensity={0.3} opacity={0.85} />
      </mesh>
      <mesh geometry={nodes}>
        <meshPhysicalMaterial color="#d9f9ff" emissive="#2187aa" emissiveIntensity={0.45} roughness={0.2} clearcoat={1} />
      </mesh>
    </group>
  );
}

function ecgGeometry() {
  const raw = [[-1, 0], [-0.55, 0], [-0.42, 0.12], [-0.32, -0.06], [-0.2, 0], [-0.12, 0.62], [-0.02, -0.42], [0.08, 0.08], [0.2, 0], [0.38, 0.1], [0.5, 0], [1, 0]];
  const pts = raw.map(([x, y]) => new THREE.Vector3(x * 0.62, y * 0.62, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.12), 160, 0.05, 12, false);
}

/* A heartbeat line as a soft glass ribbon. */
export function EcgRibbon() {
  const geometry = useMemo(() => ecgGeometry(), []);
  return (
    <mesh geometry={geometry}>
      <GlassMaterial color="#8fe3ee" glow="#2187aa" glowIntensity={0.32} opacity={0.94} />
    </mesh>
  );
}


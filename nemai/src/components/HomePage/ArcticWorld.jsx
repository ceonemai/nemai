/*
 * The calm polar backdrop behind every section after the hero: a fixed, CSS-only layer
 * (soft sky gradient and two slow aurora washes). No WebGL here, so scrolling stays light.
 * Numi appears in the sections themselves (How it works, Download) as plain images.
 */
export default function ArcticWorld() {
  return (
    <div className="aw-layer" aria-hidden="true">
      <div className="aw-aurora aw-aurora-a" />
      <div className="aw-aurora aw-aurora-b" />
    </div>
  );
}

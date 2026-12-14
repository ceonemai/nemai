import { SCREENS } from "./screens";

/*
 * A static iPhone frame around a real app screenshot.
 * The screen keeps the app's own 1179 x 2556 ratio, so screenshots are never stretched or redrawn.
 * Without a screenshot it shows a clearly marked placeholder naming the screen that is needed.
 */
export default function Phone({ screen, alt = "", needed, neededLabel = "Screenshot needed", className = "", eager = false }) {
  const src = screen ? SCREENS[screen] : null;
  return (
    <div className={`phone ${className}`}>
      <div className="phone-body">
        <div className={`phone-screen ${src ? "" : "is-placeholder"}`}>
          {src ? (
            <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" width="588" height="1275" />
          ) : (
            <div className="phone-ph" role="img" aria-label={`${neededLabel}: ${needed}`}>
              <span className="ph-tag">{neededLabel}</span>
              <span className="phone-ph-name">{needed}</span>
            </div>
          )}
          <span className="phone-island" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/* Inline marker for copy or visuals still to be supplied. */
export function Placeholder({ children, label = "Placeholder", className = "" }) {
  return (
    <div className={`ph-box ${className}`}>
      <span className="ph-tag">{label}</span>
      <span>{children}</span>
    </div>
  );
}

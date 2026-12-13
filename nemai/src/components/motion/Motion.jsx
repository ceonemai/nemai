import { useInView } from "./useReveal";

/*
 * Shared motion primitives for the editorial redesign.
 * They only add wrapper markup around existing copy; the words themselves are passed through untouched.
 */

/* Hover "text roll": the label slides up and an aria-hidden copy rolls in from below. */
export function TextRoll({ children, className = "" }) {
  return (
    <span className={`roll ${className}`}>
      <span className="roll-a">{children}</span>
      <span className="roll-b" aria-hidden="true">{children}</span>
    </span>
  );
}

/* One masked line of a heading. Use several inside <RevealLines>. */
export function Line({ children, className = "" }) {
  return (
    <span className={`rl-mask ${className}`}>
      <span className="rl-inner">{children}</span>
    </span>
  );
}

/* A heading whose <Line> children slide up out of overflow masks, staggered, once. */
export function RevealLines({ as = "h2", className = "", instant = false, delay = 0, children, ...rest }) {
  const Tag = as;
  const [ref, inView] = useInView({ instant });
  return (
    <Tag
      ref={ref}
      className={`reveal-lines ${inView ? "is-in" : ""} ${className}`}
      style={delay ? { "--rl-delay": `${delay}ms` } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/* Infinite marquee strip. Decorative only: hidden from assistive tech, pauses on hover. */
export function Marquee({ items, className = "" }) {
  const row = (
    <ul className="marquee-row">
      {items.map((item, i) => (
        <li key={`${item}-${i}`}>
          <span>{item}</span>
          <i className="marquee-star">✳</i>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`marquee ${className}`} aria-hidden="true">
      <div className="marquee-track">
        {row}
        {row}
      </div>
    </div>
  );
}

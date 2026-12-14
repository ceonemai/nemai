import { useEffect, useRef, useState } from "react";
import QR from "qrcode";
import { track } from "../../lib/analytics";

/* QR code to the App Store listing, shown on desktop once the app is live. */
export default function QRCode({ url, caption }) {
  const [svg, setSvg] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    let cancelled = false;
    QR.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#12313c", light: "#0000" } })
      .then((markup) => { if (!cancelled) setSvg(markup); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [url]);

  useEffect(() => {
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        track("qr_code_view");
        observer.disconnect();
      }
    }, { threshold: 0.6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <figure className="qr" ref={ref}>
      <div className="qr-code" role="img" aria-label={caption} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

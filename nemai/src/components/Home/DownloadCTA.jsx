import { useState } from "react";
import { launchConfig } from "../../config/launch";
import { getDownloadState } from "../../lib/platform";
import { track } from "../../lib/analytics";
import { withCampaign } from "../../lib/utm";
import NotifyForm from "./NotifyForm";
import QRCode from "./QRCode";
import Tx from "./Tx";

const BADGE = `${import.meta.env.BASE_URL}app%20screenshot/en-us.svg`;

/*
 * Every download button reads the same state (config/launch.js):
 * coming soon -> App Store badge, disabled, with a "Coming soon" tag + Notify me
 * live, iPhone -> App Store listing in the same tab
 * live, desktop -> App Store in a new tab + QR code
 * live, Android -> "Android is coming later" + Notify me
 */
export default function DownloadCTA({ t, position, secondary = null, showQr = true }) {
  const [{ status, platform, appStoreUrl }] = useState(getDownloadState);
  const href = withCampaign(appStoreUrl, launchConfig.providerToken);

  if (status === "live" && platform === "android") {
    return (
      <div className={`dl dl-${position}`}>
        <p className="dl-android"><Tx>{t.android}</Tx></p>
        <NotifyForm t={t} platform="android" position={position} label={t.androidNotifyLabel} />
        {secondary && <div className="dl-row">{secondary}</div>}
      </div>
    );
  }

  if (status === "live") {
    const desktop = platform === "desktop";
    return (
      <div className={`dl dl-${position} ${desktop && showQr ? "has-qr" : ""}`}>
        <div className="dl-main">
          <div className="dl-row">
            <a
              className="dl-badge"
              href={href}
              target={desktop ? "_blank" : undefined}
              rel={desktop ? "noopener noreferrer" : undefined}
              onClick={() => track("download_click", { position, platform })}
            >
              <img src={BADGE} alt={t.badgeAlt} width="150" height="50" />
            </a>
            {secondary}
          </div>
          <p className="dl-small"><Tx>{t.available}</Tx></p>
        </div>
        {desktop && showQr && <QRCode url={href} caption={t.qrCaption} />}
      </div>
    );
  }

  return (
    <div className={`dl dl-${position}`}>
      <div className="dl-row">
        {/* Official App Store badge, shown disabled until the app is live: not a link, not focusable */}
        <span className="dl-badge is-disabled" role="img" aria-label={t.comingSoon} title={t.comingSoon}>
          <img src={BADGE} alt="" width="150" height="50" />
          <span className="dl-badge-tag" aria-hidden="true">{t.soonTag}</span>
        </span>
        {secondary}
      </div>
      <NotifyForm t={t} platform="pre-launch" position={position} />
      <p className="dl-small"><Tx>{t.available}</Tx></p>
    </div>
  );
}

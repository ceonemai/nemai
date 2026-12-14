import { useState } from "react";
import { launchConfig } from "../../config/launch";
import { getDownloadState } from "../../lib/platform";
import { track } from "../../lib/analytics";
import { withCampaign } from "../../lib/utm";
import NotifyForm from "./NotifyForm";
import QRCode from "./QRCode";
import Tx from "./Tx";

const BADGE = `${import.meta.env.BASE_URL}app%20screenshot/en-us.svg`;

function AppleMark() {
  return (
    <svg viewBox="0 0 17 20" width="15" height="18" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1ZM11.6 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5Z" />
    </svg>
  );
}

/*
 * Every download button reads the same state (config/launch.js):
 * coming soon -> "Coming soon to the App Store" + Notify me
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
        <span className="dl-soon"><AppleMark /><span><Tx>{t.comingSoon}</Tx></span></span>
        {secondary}
      </div>
      <NotifyForm t={t} platform="pre-launch" position={position} />
      <p className="dl-small"><Tx>{t.available}</Tx></p>
    </div>
  );
}

import { useId, useState } from "react";
import { NOTIFY_ENDPOINT } from "../../config/launch";
import { track } from "../../lib/analytics";
import { getUtm } from "../../lib/utm";
import Tx from "./Tx";

/* "Notify me" email sign-up, used before launch and for Android visitors. */
export default function NotifyForm({ t, platform, position, label }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [message, setMessage] = useState("");

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!email || status === "sending") return;
    setStatus("sending");
    setMessage("");
    try {
      // text/plain avoids a CORS preflight to Google Apps Script (same as the footer form)
      const response = await fetch(NOTIFY_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ email, source: "notify_me", platform, position, ...getUtm() }),
      });
      const data = await response.json().catch(() => ({}));
      if (data.responseCode === 409 || data.status === "duplicate") {
        setStatus("done");
        setMessage(t.notifyDuplicate);
      } else if (data.responseCode >= 400) {
        setStatus("error");
        setMessage(t.notifyError);
      } else {
        setStatus("done");
        setMessage(t.notifyDone);
        setEmail("");
        track("notify_me_signup", { platform, position });
      }
    } catch {
      setStatus("error");
      setMessage(t.notifyError);
    }
  };

  return (
    <form className="notify" onSubmit={onSubmit} noValidate={false}>
      <label className="notify-label" htmlFor={id}><Tx>{label || t.notifyLabel}</Tx></label>
      <div className="notify-row">
        <input
          id={id}
          type="email"
          required
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={status === "sending"}
        />
        <button type="submit" disabled={status === "sending"}>
          {status === "sending" ? t.notifySending : t.notifyButton}
        </button>
      </div>
      <p className={`notify-msg is-${status}`} role="status" aria-live="polite">{message}</p>
    </form>
  );
}

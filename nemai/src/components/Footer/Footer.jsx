import React, { useState } from "react";
import "./Footer.css";
import { Link } from "react-router-dom";
import useRouteLang from "../../lib/useRouteLang";
import { getChrome } from "../../content/chrome";
import { Line, RevealLines, TextRoll } from "../motion/Motion";
import nemLogo from "../../assets/images/NEM_LOGO_ALT.png";
import discordIcon from "../../assets/images/icons/discord.svg";
import xIcon from "../../assets/images/icons/x.png";


/* Thai has no spaces between words, so the browser can break inside one; the spaces in the copy mark
   where a line may break, and each phrase between them stays whole. */
const phrases = (text) =>
  text.split(" ").map((part, i, all) => (
    <span key={i} className="footer-phrase">{part}{i < all.length - 1 ? " " : ""}</span>
  ));

export default function Footer() {
  const lang = useRouteLang();
  const t = getChrome(lang).footer;
  /* English pages keep the server's own wording; Thai pages always use the Thai copy */
  const say = (serverText, fallback) => (lang === "en" && serverText) || fallback;
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // 'idle' | 'loading' | 'success' | 'error'
  const [message, setMessage] = useState("");
  const [isHiding, setIsHiding] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;

    setStatus("loading");
    setMessage("");
    setIsHiding(false);

    try {
      // NOTE: Using text/plain to avoid CORS preflight (OPTIONS request) with Google Apps Script
      const response = await fetch("https://script.google.com/macros/s/AKfycbzmyQ91Gu4v-HEt-g6rAz9eVVDKeY9cmOedfkF28vswfZOUG-6Kap068bgMP3qHe8PHSw/exec", {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.responseCode === 409 || data.status === "duplicate") {
        setStatus("error");
        setMessage(say(data.message, t.duplicate));
      } else if (data.responseCode === 400) {
        setStatus("error");
        setMessage(say(data.message, t.invalid));
      } else if (data.responseCode === 500) {
        setStatus("error");
        setMessage(say(data.message, t.serverError));
      } else if (data.responseCode === 200 || data.status === "success" || response.ok) {
        setStatus("success");
        setMessage(t.success);
        setEmail("");
      } else {
        setStatus("error");
        setMessage(say(data.message, t.error));
      }

      // Hide message after 5 seconds
      setTimeout(() => {
        setIsHiding(true);
        setTimeout(() => {
          setMessage("");
          setStatus("idle");
          setIsHiding(false);
        }, 300);
      }, 5000);

    } catch (error) {
      console.error("Subscription error:", error);
      setStatus("error");
      setMessage(t.error);

      // Hide message after 5 seconds
      setTimeout(() => {
        setIsHiding(true);
        setTimeout(() => {
          setMessage("");
          setStatus("idle");
          setIsHiding(false);
        }, 300);
      }, 5000);
    }
  };

  return (
    <footer className="footer" lang={lang}>
      <div className="footer-top">

        {/* LEFT SIDE */}
        <div className="footer-left">
          <RevealLines className="footer-signoff" key={lang}>
            <Line>{phrases(t.headline[0])}</Line>
            <Line>{phrases(t.headline[1])}</Line>
          </RevealLines>
        </div>

        {/* RIGHT SIDE */}
        <div className="footer-right">
          <p className="subscribe-label">{t.subscribeLabel}</p>
          <form onSubmit={handleSubmit} className="subscribe-form">
            <input
              type="email"
              aria-label={t.emailLabel}
              placeholder={t.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === "loading"}
              required
            />
            <button type="submit" disabled={status === "loading"}>
              <TextRoll>{status === "loading" ? t.subscribing : t.subscribe}</TextRoll>
            </button>
          </form>
          {message && (
            <div className={`subscribe-message ${status} ${isHiding ? "hiding" : ""}`}>
              {message}
            </div>
          )}
        </div>

      </div>

      <div className="footer-bottom">

        {/* LOGO */}
        <div className="footer-brand">
          <img src={nemLogo} alt="NEM AI logo" />
        </div>

        {/* LINKS */}
        <div className="footer-links">
          <Link to="/privacy-policies"><TextRoll>{t.privacy}</TextRoll></Link>
          <Link to="/terms-of-service"><TextRoll>{t.terms}</TextRoll></Link>
        </div>
        {/* SOCIAL */}
        <div className="footer-socials">

          <a href="https://x.com/nemai_io" className="social-icon" aria-label="X">
            <img src={xIcon} alt="X" />
          </a>

          <a href="https://discord.gg/xdeUYtwnnb" className="social-icon discord-white" aria-label="Discord">
            <img src={discordIcon} alt="Discord" />
          </a>

        </div>

      </div>

      <div className="footer-copyright">
        © 2026 NEM AI
      </div>
    </footer>
  );
}
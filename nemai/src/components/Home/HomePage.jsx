import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getContent } from "../../content";
import { track } from "../../lib/analytics";
import usePageMeta from "./usePageMeta";
import Phone, { Placeholder } from "./Phone";
import DownloadCTA from "./DownloadCTA";
import LanguageSwitch from "./LanguageSwitch";
import Tx from "./Tx";
import { LangContext } from "./langContext";
import numiSit from "../../assets/images/numi-sit.webp";
import numiHello from "../../assets/images/numi-hello.webp";
import logomark from "../../assets/images/LogogramFullColor.png";
import "./Home.css";

/* Thin curves echoing the header of the NEM AI app's Home screen. */
function Waves({ className }) {
  return (
    <svg className={className} viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M-20 420 C 220 360, 420 500, 640 430 S 1020 330, 1240 400" />
      <path d="M-20 470 C 260 420, 460 560, 700 480 S 1040 400, 1240 450" />
      <path d="M-20 140 C 300 220, 600 60, 900 140 S 1140 200, 1240 160" />
    </svg>
  );
}

function SectionHead({ label, title, id, children, className = "" }) {
  return (
    <header className={`sec-head ${className}`}>
      {label && <p className="sec-label"><Tx>{label}</Tx></p>}
      <h2 id={id}><Tx>{title}</Tx></h2>
      {children}
    </header>
  );
}

function Highlights({ items, className = "" }) {
  return (
    <ul className={`highlights ${className}`}>
      {items.map((item) => (
        <li key={item.title}>
          <h3><Tx>{item.title}</Tx></h3>
          <p><Tx>{item.body}</Tx></p>
        </li>
      ))}
    </ul>
  );
}

/*
 * Numi peeks in once, then sways. Pointing at or tapping Numi plays one hop on an inner layer,
 * so the entrance animation on the outer layer is never restarted.
 */
function Numi({ hello }) {
  const [hopping, setHopping] = useState(false);
  return (
    <div className="hero-numi" aria-hidden="true" onMouseEnter={() => setHopping(true)} onClick={() => setHopping(true)}>
      <span className="numi-bubble">{hello}</span>
      <div className={`numi-body ${hopping ? "is-hopping" : ""}`} onAnimationEnd={(e) => e.animationName === "numi-hop-once" && setHopping(false)}>
        <img src={numiHello} alt="" width="520" height="669" draggable="false" />
      </div>
    </div>
  );
}

function Hero({ c }) {
  const t = c.hero;
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-card">
        <Waves className="hero-waves" />
        <LanguageSwitch current={c.lang} label={c.ui.languageLabel} className="hero-lang" />
        <div className="hero-copy">
          <h1 id="hero-title"><Tx>{t.headline}</Tx></h1>
          <p className="hero-tagline"><Tx>{t.tagline}</Tx></p>
          <p className="hero-desc"><Tx>{t.description}</Tx></p>
          <DownloadCTA
            t={c.download}
            position="hero"
            secondary={<a className="btn-ghost" href="#how"><Tx>{t.secondary}</Tx></a>}
          />
        </div>
        <div className="hero-visual">
          <Phone screen="home" alt={t.screenAlt} eager className="hero-phone" />
          <Numi hello={t.numiHello} />
        </div>
      </div>
    </section>
  );
}

function Meet({ c }) {
  const t = c.meet;
  return (
    <section className="sec meet" id="features" aria-labelledby="meet-title">
      <div className="wrap">
        <div className="meet-head">
          <SectionHead title={t.headline} id="meet-title" />
          <div className="meet-intro">
            <p className="lead"><Tx>{t.intro}</Tx></p>
            <ul className="pillars" aria-label={t.headline}>
              {t.pillars.map((p) => <li key={p}><Tx>{p}</Tx></li>)}
            </ul>
          </div>
        </div>
        <ul className="meet-cards" data-anim>
          {t.cards.map((card, i) => (
            <li className="meet-card" key={card.title} style={{ "--i": i }}>
              <div className="meet-card-text">
                <h3><Tx>{card.title}</Tx></h3>
                <p><Tx>{card.body}</Tx></p>
              </div>
              <div className="meet-card-visual">
                <Phone screen={card.screen} alt={card.alt} needed={card.needed} neededLabel={c.ui.screenshotNeeded} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function How({ c }) {
  const t = c.how;
  return (
    <section className="sec how" id="how" aria-labelledby="how-title">
      <div className="wrap">
        <SectionHead title={t.headline} id="how-title" className="is-center" />
        <ol className="how-steps" data-anim>
          {t.steps.map((step, i) => (
            <li className="how-step" key={step.title} style={{ "--i": i }}>
              <Phone screen={step.screen} alt={step.alt} needed={step.needed} neededLabel={c.ui.screenshotNeeded} />
              <div className="how-text">
                <span className="how-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <h3><Tx>{step.title}</Tx></h3>
                <p><Tx>{step.body}</Tx></p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Intelligence({ c }) {
  const t = c.intelligence;
  return (
    <section className="sec intel" id="intelligence" aria-labelledby="intel-title">
      <div className="wrap intel-grid">
        <div className="intel-copy">
          <SectionHead label={t.label} title={t.headline} id="intel-title">
            <p className="lead"><Tx>{t.description}</Tx></p>
          </SectionHead>
          <Highlights items={t.highlights} className="is-two" />
          <p className="supporting"><Tx>{t.supporting}</Tx></p>
        </div>
        <div className="intel-visual" data-anim>
          <Phone screen="home" alt={t.dashboardAlt} className="intel-phone-a" />
          <Phone screen="chat" alt={t.chatAlt} className="intel-phone-b" />
        </div>
      </div>
    </section>
  );
}

function Privacy({ c }) {
  const t = c.privacy;
  return (
    <section className="sec privacy" id="privacy" aria-labelledby="privacy-title">
      <div className="wrap privacy-grid">
        <div className="privacy-visual" data-anim>
          <Phone needed={t.needed} neededLabel={c.ui.screenshotNeeded} className="privacy-phone" />
          <div className="consent-chip" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2 0 3.3 1.1 4 2.2.7-1.1 2-2.2 4-2.2 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21Z" /></svg>
            <span>{t.healthDataChip}</span>
            <span className="consent-toggle"><span /></span>
          </div>
        </div>
        <div className="privacy-copy">
          <SectionHead label={t.label} title={t.headline} id="privacy-title">
            <p className="lead"><Tx>{t.description}</Tx></p>
          </SectionHead>
          <Highlights items={t.highlights} className="is-two" />
          <p className="supporting"><Tx>{t.supporting}</Tx></p>
          <Link className="btn-solid" to="/privacy-policies" onClick={() => track("privacy_policy_click", { position: "privacy_section" })}>
            {t.button}
          </Link>
        </div>
      </div>
    </section>
  );
}

function Emergency({ c }) {
  const t = c.emergency;
  return (
    <section className="sec emergency" id="emergency" aria-labelledby="emergency-title">
      <div className="wrap">
        <div className="emergency-grid">
          <div className="emergency-copy">
            <SectionHead label={t.label} title={t.headline} id="emergency-title">
              <p className="lead"><Tx>{t.description}</Tx></p>
            </SectionHead>
            <Highlights items={t.highlights} />
          </div>
          <div className="emergency-visual">
            <Phone needed={t.needed} neededLabel={c.ui.screenshotNeeded} className="emergency-phone" />
            <figure className="levels" data-anim>
              <figcaption><Tx>{t.levelsTitle}</Tx></figcaption>
              <ol>
                {t.levels.map((l, i) => (
                  <li key={l.level} className={`lvl lvl-${l.color}`} style={{ "--i": i }}>
                    <span className="lvl-dot" aria-hidden="true">{l.level}</span>
                    <span className="lvl-name"><span className="sr-only">{t.levelWord} {l.level}: </span><Tx>{l.name}</Tx></span>
                  </li>
                ))}
              </ol>
            </figure>
          </div>
        </div>
        <p className="supporting emergency-supporting"><Tx>{t.supporting}</Tx></p>
        <aside className="notice" aria-labelledby="notice-title">
          <svg className="notice-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 3v2M12 19v2M3 12h2M19 12h2M12 8v4.5M12 16h.01" /><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          <div>
            <h3 id="notice-title"><Tx>{t.noticeTitle}</Tx></h3>
            <p><Tx>{t.notice}</Tx></p>
            <Link to={t.noticePath}><Tx>{t.noticeLink}</Tx></Link>
          </div>
        </aside>
      </div>
    </section>
  );
}

function About({ c }) {
  const t = c.about;
  return (
    <section className="sec about" id="about" aria-labelledby="about-title">
      <div className="wrap">
        <div className="about-top">
          <SectionHead label={t.label} title={t.headline} id="about-title" />
          <p className="lead"><Tx>{t.description}</Tx></p>
        </div>
        <div className="about-cols">
          {[t.mission, t.vision, t.direction].map((block) => (
            <div key={block.title}>
              <h3><Tx>{block.title}</Tx></h3>
              <p><Tx>{block.body}</Tx></p>
            </div>
          ))}
        </div>
        <blockquote className="about-closing">
          <img src={logomark} alt="" aria-hidden="true" width="56" height="48" />
          <p><Tx>{t.closing}</Tx></p>
        </blockquote>
        <div className="about-people">
          <div>
            <h3><Tx>{t.teamTitle}</Tx></h3>
            <div className="team-ph">
              {[0, 1, 2].map((i) => <span key={i} className="team-avatar" aria-hidden="true" />)}
            </div>
            <Placeholder label={c.ui.placeholder}>{t.teamNeeded}</Placeholder>
          </div>
          <div>
            <h3><Tx>{t.milestonesTitle}</Tx></h3>
            <Placeholder label={c.ui.placeholder}>{t.milestonesNeeded}</Placeholder>
          </div>
        </div>
      </div>
    </section>
  );
}

function Faq({ c }) {
  const t = c.faq;
  return (
    <section className="sec faq" id="faq" aria-labelledby="faq-title">
      <div className="wrap faq-grid">
        <SectionHead title={t.headline} id="faq-title" />
        <div className="faq-list">
          {t.items.map((item) => (
            <details
              key={item.q}
              onToggle={(e) => e.currentTarget.open && track("faq_open", { question: item.q })}
            >
              <summary>
                <span><Tx>{item.q}</Tx></span>
                <span className="faq-icon" aria-hidden="true" />
              </summary>
              <div className="faq-answer">
                {item.a && <p><Tx>{item.a}</Tx></p>}
                {item.needed && <Placeholder label={c.ui.placeholder}>{item.needed}</Placeholder>}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Final({ c }) {
  const t = c.final;
  return (
    <section className="sec final" id="download" aria-labelledby="final-title">
      <div className="wrap">
        <div className="final-card">
          <Waves className="final-waves" />
          <div className="final-copy">
            <SectionHead label={t.label} title={t.headline} id="final-title">
              <p className="lead"><Tx>{t.description}</Tx></p>
            </SectionHead>
            <DownloadCTA t={c.download} position="final_cta" />
            <p className="final-supporting"><Tx>{t.supporting}</Tx></p>
          </div>
          <div className="final-visual" data-anim>
            <Phone screen="chat" alt={c.intelligence.chatAlt} className="final-phone" />
            <img className="final-numi" src={numiSit} alt="" aria-hidden="true" width="520" height="587" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HomePage({ lang = "en" }) {
  const c = getContent(lang);
  const { hash } = useLocation();
  usePageMeta({ lang: c.lang, title: c.meta.title, description: c.meta.description, path: lang === "th" ? "/th/" : "/" });

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  /* Section motion: each [data-anim] block gets .is-in once it is on screen. Blocks only start
     hidden after this runs (.motion-ready), so nothing is lost without JS or with reduced motion. */
  const mainRef = useRef(null);
  useEffect(() => {
    const root = mainRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const blocks = root.querySelectorAll("[data-anim]");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        // Also reveal a block that a fast or janky scroll carried past, so nothing stays hidden.
        if ((e.isIntersecting && e.intersectionRatio >= 0.2) || e.boundingClientRect.top < 0) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      }),
      { rootMargin: "0px 0px -12% 0px", threshold: [0, 0.2] },
    );
    blocks.forEach((b) => io.observe(b));
    root.classList.add("motion-ready");
    // A single-frame jump (fast fling, jank) can carry a block from below the screen to above it
    // without any observer callback, so also sweep for blocks that are already above the screen.
    let frame = 0;
    const sweep = () => {
      frame = 0;
      blocks.forEach((b) => {
        if (!b.classList.contains("is-in") && b.getBoundingClientRect().bottom < 0) {
          b.classList.add("is-in");
          io.unobserve(b);
        }
      });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(sweep); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [lang]);

  return (
    <LangContext.Provider value={c.lang}>
    <main className="v2" lang={c.lang} ref={mainRef}>
      <Hero c={c} />
      <Meet c={c} />
      <How c={c} />
      <Intelligence c={c} />
      <Privacy c={c} />
      <Emergency c={c} />
      <About c={c} />
      <Faq c={c} />
      <Final c={c} />
    </main>
    </LangContext.Provider>
  );
}

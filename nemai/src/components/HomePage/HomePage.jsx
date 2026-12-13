import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import logomark from "../../assets/images/LogogramFullColor.png";
import numiWave from "../../assets/images/numi-wave.webp";
import DownloadCTA from "./DownloadCTA";
import ArcticHero from "./ArcticHero";
import ArcticWorld from "./ArcticWorld";
import useScrollReveal from "./useScrollReveal";
import useScrollDepth from "../motion/useScrollDepth";
import { Line, Marquee, RevealLines } from "../motion/Motion";
import MeetNEM from "../MeetNEM/MeetNEM";
import HowItWorks from "../HowItWorks/HowItWorks";
import Intelligence from "../Intelligence/Intelligence";
import "./HomePage.css";
import "./ArcticWorld.css";

// Words already used on the page, repeated as a decorative strip.
const marqueeWords = [
  "Chat with your health data",
  "Personalized insights & trends",
  "Emergency guidance",
  "Connect your devices",
  "Apple Health",
  "Wearables",
];

function SectionHeading({ eyebrow, lines, children }) {
  return (
    <div className="section-heading">
      <span className="home-eyebrow">{eyebrow}</span>
      <RevealLines>
        {lines.map((line, i) => <Line key={i}>{line}</Line>)}
      </RevealLines>
      {children && <p>{children}</p>}
    </div>
  );
}

export default function HomePage() {
  const { hash } = useLocation();
  useScrollReveal();
  useScrollDepth();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <main className="home home-world">
      <ArcticWorld />
      <ArcticHero />

      <Marquee items={marqueeWords} className="home-marquee" />

      <MeetNEM />

      <HowItWorks />

      <Intelligence />

      <section className="home-section trust-section" id="trust">
        <div className="home-container trust-grid">
          <SectionHeading eyebrow="04 / PRIVACY & TRUST" lines={["Your health is personal.", <em>That matters.</em>]}>
            Health information deserves thoughtful care. We're preparing clear details about how NEM AI approaches data and responsible AI.
          </SectionHeading>
          <div className="trust-details">
            <div><span>01</span><p>Permissions &amp; connected data</p><small>Details to be provided</small></div>
            <div><span>02</span><p>Synchronization &amp; security</p><small>Details to be provided</small></div>
            <div><span>03</span><p>Responsible AI &amp; safety</p><small>Details to be provided</small></div>
            <Link className="text-link" to="/privacy-policies">Read our privacy policy <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section className="home-section emergency-section" id="emergency">
        <div className="home-container emergency-panel">
          <div><span className="home-eyebrow">05 / WHEN TIMING MATTERS</span><RevealLines><Line>Because timing</Line><Line><em>saves lives.</em></Line></RevealLines></div>
          <div className="emergency-copy">
            <p>Emergency medicine is an important part of NEM AI's expertise. Our broader mission is to help people find clarity in everyday health and in moments when decisions matter.</p>
            <span className="review-label">Emergency guidance details and availability pending confirmation</span>
            <p className="safety-note">NEM AI is not a replacement for a healthcare professional or emergency services. In an emergency, contact your local emergency services.</p>
          </div>
        </div>
      </section>

      <section className="home-section about-section" id="about">
        <div className="home-container about-grid">
          <div className="about-mark"><img src={logomark} alt="" /><span>HEALTH, WITH A HUMAN PERSPECTIVE.</span></div>
          <div>
            <SectionHeading eyebrow="06 / ABOUT NEM AI" lines={["A healthier future", <em>feels personal.</em>]}>
              We're building NEM AI to help people better understand their health and make more informed decisions, wherever they are in their health journey.
            </SectionHeading>
            <p className="about-placeholder">Company background and long-term vision to be added.</p>
          </div>
        </div>
      </section>

      <section className="home-section final-section" id="download">
        <div className="home-container final-panel">
          <span className="home-eyebrow">YOUR HEALTH JOURNEY, WITH NEM AI</span>
          <RevealLines><Line>A little more understanding</Line><Line><em>starts here.</em></Line></RevealLines>
          <p>Meet your Personal Health AI.</p>
          <DownloadCTA placement="final" />
          <span className="final-star" aria-hidden="true">✳</span>
          <img className="final-numi" src={numiWave} alt="" aria-hidden="true" loading="lazy" decoding="async" />
        </div>
      </section>
    </main>
  );
}

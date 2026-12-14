import "./Navbar.css";
import logo from "../../assets/images/NEM_LOGO.png";
import discordIcon from "../../assets/images/icons/discord.svg";
import xIcon from "../../assets/images/icons/x.png";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { langFromPath } from "../../lib/useRouteLang";
import { getChrome } from "../../content/chrome";

function Navbar() {

  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const lang = langFromPath(location.pathname);
  const { home, nav: t } = getChrome(lang);

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  /* Logo and About: scroll up on this language's home page, otherwise go there
     (the page transition puts the new page at the top). */
  const onHome = location.pathname === home || location.pathname + "/" === home;
  const goHome = () => {
    if (onHome) window.scrollTo({ top: 0, behavior: "smooth" });
    else navigate(home);
  };

  /* =========================
     SCROLL EFFECT
  ========================= */

  useEffect(() => {

    const handleScroll = () => {

      if (window.scrollY > 60) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }

    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => window.removeEventListener("scroll", handleScroll);

  }, []);

  /* Mobile menu: close on Escape and when the screen grows past the mobile layout; keep the page
     behind it from scrolling while it is open. (Each page mounts its own Navbar, so a page change
     closes it too.) */
  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 768) setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      html.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [isMobileMenuOpen]);

  return (

    <nav className={`navbar ${scrolled ? "scrolled" : ""} ${isMobileMenuOpen ? "menu-open" : ""}`} lang={lang}>

      {/* LOGO */}

      <div
        className="logo"
        onClick={goHome}
      >
        <img src={logo} alt="NEM AI Logo" />
      </div>

      {/* NAV LINKS (DESKTOP) */}

      <ul className="nav-links">
        <li>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              goHome();
            }}
          >
            {t.about}
          </a>
        </li>

        <li>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              navigate("/blog");
            }}
          >
            {t.blog}
          </a>
        </li>

        <li>
          <a
            href="https://nem-ai.gitbook.io/doc#"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.docs}
          </a>
        </li>

      </ul>

      {/* Tap anywhere outside the mobile menu to close it */}
      <div
        className={`mobile-menu-scrim ${isMobileMenuOpen ? "open" : ""}`}
        aria-hidden="true"
        onClick={closeMobileMenu}
      />

      <button
        type="button"
        className={`mobile-menu-toggle ${isMobileMenuOpen ? "open" : ""}`}
        aria-label={isMobileMenuOpen ? t.closeMenu : t.openMenu}
        aria-expanded={isMobileMenuOpen}
        aria-controls="mobile-nav-menu"
        onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* RIGHT SIDE */}

      <div
        className={`nav-right ${isMobileMenuOpen ? "open" : ""}`}
        id="mobile-nav-menu"
      >

        <div className="mobile-social-row" style={{ "--i": 0 }}>
          <a
            href="https://x.com/nemai_io"
            target="_blank"
            rel="noopener noreferrer"
            className="social-icon"
            onClick={closeMobileMenu}
          >
            <img src={xIcon} alt="X" />
          </a>

          <a
            href="https://discord.gg/xdeUYtwnnb"
            target="_blank"
            rel="noopener noreferrer"
            className="social-icon"
            onClick={closeMobileMenu}
          >
            <img src={discordIcon} alt="Discord" />
          </a>
        </div>

        {/* MOBILE MENU LINKS */}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            closeMobileMenu();
            goHome();
          }}
          className="mobile-about" style={{ "--i": 1 }}
        >
          {t.about}
        </a>

        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("/blog");
            closeMobileMenu();
          }}
          className="mobile-blog" style={{ "--i": 2 }}
        >
          {t.blog}
        </a>

        <a
          href="https://nem-ai.gitbook.io/doc#"
          target="_blank"
          rel="noopener noreferrer"
          className="mobile-docs" style={{ "--i": 3 }}
          onClick={closeMobileMenu}
        >
          {t.docs}
        </a>

        <div className="mobile-menu-divider" aria-hidden="true" style={{ "--i": 4 }}></div>

        <button
          className="nav-btn"
          style={{ "--i": 5 }}
          // disabled={import.meta.env.PROD}
          onClick={() => {
            // ใช้ VITE_APP_URL จาก env (ตอน Deploy) หรือ fallback ไปที่ localhost (สำหรับ Local)
            const redirectUrl = import.meta.env.VITE_APP_URL || "http://localhost:5174";
            closeMobileMenu();
            window.open(redirectUrl, "_blank");
          }}
        >
          {t.goToApp}
        </button>

      </div>

    </nav>

  );

}

export default Navbar;
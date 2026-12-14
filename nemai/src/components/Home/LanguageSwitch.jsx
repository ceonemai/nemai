import { Link } from "react-router-dom";
import { track } from "../../lib/analytics";

const OPTIONS = [
  { lang: "en", label: "EN", to: "/", name: "English" },
  { lang: "th", label: "TH", to: "/th/", name: "ไทย" },
];

export default function LanguageSwitch({ current, label, className = "" }) {
  return (
    <nav className={`lang ${className}`} aria-label={label}>
      {OPTIONS.map((o) => (
        <Link
          key={o.lang}
          to={o.to}
          lang={o.lang}
          hrefLang={o.lang}
          aria-label={o.name}
          aria-current={current === o.lang ? "page" : undefined}
          onClick={() => current !== o.lang && track("language_switch", { from: current, to: o.lang })}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

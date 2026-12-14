import { Link } from "react-router-dom";
import { getContent } from "../../content";
import usePageMeta from "../Home/usePageMeta";
import "./HealthNotice.css";

export default function HealthNotice({ lang = "en" }) {
  const t = getContent(lang).healthNotice;
  usePageMeta({ lang, title: t.metaTitle, description: t.body[0], path: lang === "th" ? "/th/health-notice" : "/health-notice" });
  return (
    <main className="health-notice" lang={lang}>
      <article>
        <h1>{t.title}</h1>
        {t.body.map((p) => <p key={p}>{p}</p>)}
        <Link to={t.home}>{t.back}</Link>
      </article>
    </main>
  );
}

import { Link } from "react-router-dom";
import { getContent } from "../../content";
import usePageMeta from "../Home/usePageMeta";
import "./HealthNotice.css";

export default function HealthNotice() {
  const t = getContent("en").healthNotice;
  usePageMeta({ title: t.metaTitle, description: t.body[0], path: "/health-notice" });
  return (
    <main className="health-notice">
      <article>
        <h1>{t.title}</h1>
        {t.body.map((p) => <p key={p}>{p}</p>)}
        <Link to="/">{t.back}</Link>
      </article>
    </main>
  );
}

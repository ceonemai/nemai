// Serialises the editor's sections back to the HTML shape legal documents are stored in:
//   <intro html>
//   <section>
//     <h2>Topic</h2>
//     …detail…
//   </section>
// so the website and the mobile app read new versions exactly like the existing ones.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cleanTopic } from "./legalSections";

const escapeHtml = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function markdownToHtml(markdown) {
  const text = String(markdown || "").trim();
  if (!text) return "";
  return renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, text));
}

export function toHtml({ intro = "", sections = [] }) {
  const parts = [];
  const introHtml = markdownToHtml(intro);
  if (introHtml) parts.push(introHtml);
  sections.forEach((section) => {
    // A "## " line inside a detail would read as a new section; keep it a sub-heading.
    const detail = String(section.detail || "").replace(/^##(?=\s)/gm, "###");
    parts.push(`<section>\n<h2>${escapeHtml(cleanTopic(section.topic))}</h2>\n${markdownToHtml(detail)}\n</section>`);
  });
  return `${parts.join("\n\n")}\n`;
}

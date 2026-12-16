import { createElement } from "react";
import { defaultSchema } from "rehype-sanitize";

// Shared by the public legal pages and the admin portal preview, so both render documents the same way.

// Splits the document into one card per top-level "##" heading (or <h2> for HTML),
// so content from the backend keeps the same section layout as the static pages.
// The page header already shows the title and "Last updated", so drop any H1
// and "Last updated ..." line that the document has before its first section.
const INTRO_HEADER_PATTERNS = {
  markdown: [/^\s*#\s[^\n]*$/gm, /^\s*[*_]*\s*last updated\b[^\n]*$/gim],
  html: [/<h1\b[^>]*>[\s\S]*?<\/h1>/gi, /<p\b[^>]*>(?:\s*<[^>]+>)*\s*last updated\b[\s\S]*?<\/p>/gi],
};

// Splits the document into one card per top-level "##" heading (or <h2> for HTML),
// so content from the backend keeps the same section layout as the static pages.
// Stored HTML wraps each section in <section>…</section>; the page draws its own
// card per chunk, so those wrapper tags are removed rather than split in half.
export function splitIntoSections(content, format) {
  const isHtml = format === "html";
  const text = isHtml ? String(content || "").replace(/<\/?section\b[^>]*>/gi, "") : String(content || "");
  const pattern = isHtml ? /(?=<h2[\s>])/i : /^(?=##\s)/m;
  const chunks = text.split(pattern);
  const sectionStart = isHtml ? /^\s*<h2[\s>]/i : /^##\s/;
  if (chunks.length && !sectionStart.test(chunks[0])) {
    chunks[0] = INTRO_HEADER_PATTERNS[isHtml ? "html" : "markdown"].reduce((acc, re) => acc.replace(re, ""), chunks[0]);
    // An intro left with only empty wrapper tags has nothing to show.
    if (!chunks[0].replace(/<[^>]*>/g, "").trim()) chunks[0] = "";
  }
  return chunks.map((chunk) => chunk.trim()).filter(Boolean);
}

function getText(node) {
  if (!node) return "";
  if (node.type === "text") return node.value;
  return (node.children || []).map(getText).join("");
}

// Adds data-label to each table cell from its column header, which the
// mobile card layout of the legal tables uses (td::before { content: attr(data-label) }).
export function rehypeTableLabels() {
  const visit = (node) => {
    if (node.type === "element" && node.tagName === "table") {
      const rows = [];
      const collectRows = (n) => {
        if (n.type === "element" && n.tagName === "tr") rows.push(n);
        else (n.children || []).forEach(collectRows);
      };
      collectRows(node);
      const headerRow = rows.find((row) =>
        row.children.some((cell) => cell.type === "element" && cell.tagName === "th")
      );
      if (headerRow) {
        const labels = headerRow.children
          .filter((cell) => cell.type === "element")
          .map((cell) => getText(cell).trim());
        rows
          .filter((row) => row !== headerRow)
          .forEach((row) => {
            row.children
              .filter((cell) => cell.type === "element" && cell.tagName === "td")
              .forEach((cell, index) => {
                if (labels[index]) {
                  cell.properties = { ...cell.properties, dataLabel: labels[index] };
                }
              });
          });
      }
    }
    (node.children || []).forEach(visit);
  };
  return (tree) => visit(tree);
}

// Drop <style>/<script> together with their text, instead of leaving the CSS/JS as visible text.
export const sanitizeSchema = { ...defaultSchema, strip: ["script", "style"] };

// Wraps tables so they scroll on small screens (same markup the static pages use).
export const markdownComponents = {
  table: ({ children }) =>
    createElement("div", { className: "legal-table-wrapper" }, createElement("table", { className: "legal-table" }, children)),
};

// Legal documents are stored as one markdown string. The public pages split it into one card
// per "## " heading (see LegalDocumentPage.jsx), so the editor works on the same units:
//   intro    : anything before the first "## " (usually empty)
//   sections : { topic: heading text, detail: markdown body }
// toMarkdown(fromMarkdown(x)) keeps the public rendering identical.

import { blocksToMarkdown } from "./htmlToMarkdown";

let nextKey = 1;
export const newSectionKey = () => `s${nextKey++}`;

export function emptySection() {
  return { key: newSectionKey(), topic: "", detail: "" };
}

export function fromMarkdown(content = "") {
  const text = String(content).replace(/\r\n/g, "\n");
  const chunks = text.split(/^(?=##\s)/m);
  let intro = "";
  const sections = [];
  chunks.forEach((chunk, index) => {
    if (index === 0 && !/^##\s/.test(chunk)) {
      intro = chunk.trim();
      return;
    }
    const newline = chunk.indexOf("\n");
    const heading = (newline === -1 ? chunk : chunk.slice(0, newline)).replace(/^##\s+/, "").trim();
    const detail = newline === -1 ? "" : chunk.slice(newline + 1).trim();
    sections.push({ key: newSectionKey(), topic: heading, detail });
  });
  return { intro, sections };
}

// HTML documents (content_format "html", the older storage format) are converted to
// markdown sections: each <h2> (bare, or wrapping a <section>) becomes a section, and
// its content becomes editable markdown. Saving stores the document as markdown.
// Anything before the first section (e.g. an <h1> title and a "Last Updated" line) becomes
// the intro, so nothing in the stored document is lost.
export function fromHtml(content = "") {
  const doc = new DOMParser().parseFromString(`<div>${content}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  const introNodes = [];
  const sections = [];
  let current = null;

  const startSection = (heading) => {
    current = { key: newSectionKey(), topic: cleanTopic(heading.textContent), nodes: [] };
    sections.push(current);
  };

  Array.from(root.childNodes).forEach((node) => {
    if (node.nodeType === 1 && node.tagName === "H2") {
      startSection(node);
      return;
    }
    // <section><h2>Topic</h2>…</section>
    const firstHeading = node.nodeType === 1 && node.firstElementChild?.tagName === "H2" ? node.firstElementChild : null;
    if (firstHeading) {
      startSection(firstHeading);
      current.nodes.push(...Array.from(node.childNodes).filter((child) => child !== firstHeading));
      current = null;
      return;
    }
    if (current) current.nodes.push(node);
    else introNodes.push(node);
  });

  return {
    intro: blocksToMarkdown(introNodes, { keepH1: true }),
    sections: sections.map(({ key, topic, nodes }) => ({ key, topic, detail: blocksToMarkdown(nodes) })),
  };
}

export function parseDocument(content, format) {
  return format === "html" ? fromHtml(content) : fromMarkdown(content);
}

// Topics are one line; a stray "\n" or leading "#" would break the split above.
export const cleanTopic = (topic) => String(topic || "").replace(/\s+/g, " ").replace(/^#+\s*/, "").trim();

export function toMarkdown({ intro = "", sections = [] }) {
  const parts = [];
  if (intro.trim()) parts.push(intro.trim());
  sections.forEach((section) => {
    const topic = cleanTopic(section.topic);
    // A "## " line inside a detail would start a new public card; demote it to "###".
    const detail = String(section.detail || "").replace(/^##(?=\s)/gm, "###").trim();
    parts.push(detail ? `## ${topic}\n\n${detail}` : `## ${topic}`);
  });
  return `${parts.join("\n\n")}\n`;
}

export function validateSections(sections) {
  const problems = [];
  if (!sections.length) problems.push("Add at least one section.");
  sections.forEach((section, index) => {
    if (!cleanTopic(section.topic)) problems.push(`Section ${index + 1} needs a topic.`);
    if (!String(section.detail || "").trim()) problems.push(`Section ${index + 1} needs some detail.`);
  });
  return problems;
}

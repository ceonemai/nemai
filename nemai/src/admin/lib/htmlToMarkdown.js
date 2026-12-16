// Converts the HTML that older legal documents were stored in (h1/h2, <section>, p, ul/ol,
// strong/em, a, br, tables) into the markdown the admin editor and the public page use.
// Unknown tags keep their text, so nothing written in the document is lost.
import { tableToMarkdown } from "./markdownTable";

const collapse = (text) => text.replace(/\s+/g, " ");

function inline(node) {
  if (node.nodeType === 3) return collapse(node.textContent);
  if (node.nodeType !== 1) return "";
  const tag = node.tagName;
  const inner = () => Array.from(node.childNodes).map(inline).join("");
  if (tag === "BR") return "  \n";
  if (tag === "STRONG" || tag === "B") return wrapInline(inner(), "**");
  if (tag === "EM" || tag === "I") return wrapInline(inner(), "*");
  if (tag === "CODE") return wrapInline(inner(), "`");
  if (tag === "A") {
    const text = inner().trim();
    const href = node.getAttribute("href") || "";
    if (!href) return text;
    return `[${text || href}](${href})`;
  }
  return inner();
}

// Keep the markers tight around the words: "** Bold:**" would not render as bold.
function wrapInline(text, marker) {
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match[2]) return text;
  return `${match[1]}${marker}${match[2]}${marker}${match[3]}`;
}

const tidy = (text) =>
  text
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, (spaces) => (spaces.length >= 2 && line.trim() ? "  " : "")).replace(/^[ \t]+/, ""))
    .join("\n")
    .trim();

function list(node, depth) {
  const ordered = node.tagName === "OL";
  const items = Array.from(node.children).filter((child) => child.tagName === "LI");
  return items
    .map((li, index) => {
      const marker = ordered ? `${index + 1}. ` : "- ";
      const indent = "  ".repeat(depth);
      const nested = [];
      const text = Array.from(li.childNodes)
        .map((child) => {
          if (child.nodeType === 1 && (child.tagName === "UL" || child.tagName === "OL")) {
            nested.push(list(child, depth + 1));
            return "";
          }
          if (child.nodeType === 1 && child.tagName === "P") return ` ${inline(child)} `;
          return inline(child);
        })
        .join("");
      const line = `${indent}${marker}${tidy(collapse(text))}`;
      return nested.length ? `${line}\n${nested.join("\n")}` : line;
    })
    .join("\n");
}

function table(node) {
  const rows = Array.from(node.querySelectorAll("tr")).map((tr) =>
    Array.from(tr.children).map((cell) => tidy(collapse(inline(cell))).replace(/\|/g, "\\|")),
  );
  return rows.length ? tableToMarkdown(rows) : "";
}

// Block-level conversion: returns markdown blocks separated by blank lines.
export function blocksToMarkdown(nodes, { keepH1 = false } = {}) {
  const blocks = [];
  let pendingInline = "";
  const flush = () => {
    const text = tidy(collapse(pendingInline));
    if (text) blocks.push(text);
    pendingInline = "";
  };

  nodes.forEach((node) => {
    if (node.nodeType !== 1) {
      pendingInline += inline(node);
      return;
    }
    const tag = node.tagName;
    if (/^H[1-6]$/.test(tag)) {
      flush();
      // Inside a section, every sub-heading is level 3 so it never starts a new public card.
      const text = tidy(collapse(inline(node)));
      if (text) blocks.push(`${keepH1 && tag === "H1" ? "#" : "###"} ${text}`);
    } else if (tag === "P") {
      flush();
      const text = tidy(Array.from(node.childNodes).map(inline).join(""));
      if (text) blocks.push(text);
    } else if (tag === "UL" || tag === "OL") {
      flush();
      blocks.push(list(node, 0));
    } else if (tag === "TABLE") {
      flush();
      const markdown = table(node);
      if (markdown) blocks.push(markdown);
    } else if (tag === "BLOCKQUOTE") {
      flush();
      const inner = blocksToMarkdown(Array.from(node.childNodes));
      if (inner) blocks.push(inner.split("\n").map((line) => `> ${line}`.trimEnd()).join("\n"));
    } else if (tag === "HR") {
      flush();
      blocks.push("---");
    } else if (["SECTION", "DIV", "ARTICLE", "MAIN", "HEADER", "FOOTER"].includes(tag)) {
      flush();
      const inner = blocksToMarkdown(Array.from(node.childNodes));
      if (inner) blocks.push(inner);
    } else {
      pendingInline += inline(node);
    }
  });
  flush();
  return blocks.join("\n\n");
}

export function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  return blocksToMarkdown(Array.from(doc.body.firstElementChild.childNodes));
}

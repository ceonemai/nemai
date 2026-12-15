import { Component, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { fetchCurrentLegalDocument } from "../../services/legalApi";

function formatLegalDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// The page header already shows the title and "Last updated", so drop any H1
// and "Last updated ..." line that the document has before its first section.
const INTRO_HEADER_PATTERNS = {
  markdown: [/^\s*#\s[^\n]*$/gm, /^\s*[*_]*\s*last updated\b[^\n]*$/gim],
  html: [/<h1\b[^>]*>[\s\S]*?<\/h1>/gi, /<p\b[^>]*>(?:\s*<[^>]+>)*\s*last updated\b[\s\S]*?<\/p>/gi],
};

// Splits the document into one card per top-level "##" heading (or <h2> for HTML),
// so content from the backend keeps the same section layout as the static pages.
function splitIntoSections(content, format) {
  const pattern = format === "html" ? /(?=<h2[\s>])/i : /^(?=##\s)/m;
  const chunks = content.split(pattern);
  const sectionStart = format === "html" ? /^<h2[\s>]/i : /^##\s/;
  if (!sectionStart.test(chunks[0])) {
    chunks[0] = INTRO_HEADER_PATTERNS[format].reduce((text, re) => text.replace(re, ""), chunks[0]);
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
function rehypeTableLabels() {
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
const sanitizeSchema = { ...defaultSchema, strip: ["script", "style"] };

const markdownComponents = {
  table: ({ children }) => (
    <div className="legal-table-wrapper">
      <table className="legal-table">{children}</table>
    </div>
  ),
};

function LegalDocumentContent({ type, className = "", fallbackTitle, renderFallback }) {
  const [document, setDocument] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    window.scrollTo(0, 0);
    const controller = new AbortController();

    fetchCurrentLegalDocument(type, controller.signal)
      .then((data) => {
        setDocument(data);
        setStatus("success");
      })
      .catch((error) => {
        if (error?.name === "AbortError") return;
        console.error(`Failed to load legal document "${type}":`, error);
        setStatus("error");
      });

    return () => controller.abort();
  }, [type]);

  // If the backend is unreachable or has no published version, show the
  // copy bundled with the site so the page is never empty.
  if (status === "error" && renderFallback) {
    return renderFallback();
  }

  const format = document?.content_format === "html" ? "html" : "markdown";
  const sections = status === "success" ? splitIntoSections(document.content, format) : [];
  const lastUpdated = formatLegalDate(document?.effective_at || document?.published_at);

  return (
    <div className={`legal-page ${className}`.trim()}>
      <div className="legal-content-wrapper">
        <div className="legal-header">
          <h1>{document?.title || fallbackTitle}</h1>
          {lastUpdated && <p className="last-updated">Last updated: {lastUpdated}</p>}
        </div>

        <div className="legal-body" aria-busy={status === "loading"}>
          {status === "loading" && (
            <section className="legal-section">
              <p>Loading…</p>
            </section>
          )}

          {status === "error" && (
            <section className="legal-section">
              <p>
                We couldn&apos;t load this document right now. Please try again later, or
                email <a href="mailto:info@nemai.io">info@nemai.io</a>.
              </p>
            </section>
          )}

          {sections.map((section, index) => (
            <section className="legal-section" key={index}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], rehypeTableLabels]}
                components={markdownComponents}
              >
                {section}
              </ReactMarkdown>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

// If rendering the backend document throws, show the bundled copy instead of
// letting the error unmount the whole app (a blank page).
class LegalDocumentErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("Failed to render legal document:", error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.renderFallback ? this.props.renderFallback() : null;
    }
    return this.props.children;
  }
}

export default function LegalDocumentPage(props) {
  return (
    <LegalDocumentErrorBoundary renderFallback={props.renderFallback}>
      <LegalDocumentContent {...props} />
    </LegalDocumentErrorBoundary>
  );
}

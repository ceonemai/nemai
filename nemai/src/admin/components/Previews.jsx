import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import { markdownComponents, rehypeTableLabels, sanitizeSchema, splitIntoSections } from "../../components/Footer/legalMarkdown";
import { formatBlogDateShort, estimateReadMinutes, formatReadTimeLabel, markdownToPlainText } from "../../utils/blogFormat";
import "../../components/Footer/TermsOfService.css";
import "../../components/Footer/PrivacyPolicies.css";
import "../../components/Blog/BlogDetailPage.css";

// Same markup, classes and markdown pipeline as the public legal pages.
export function LegalPreview({ title, content, effectiveAt, type }) {
  const sections = splitIntoSections(content || "", "markdown");
  const date = effectiveAt ? new Date(effectiveAt) : new Date();
  const lastUpdated = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="ap-preview-frame" aria-label="Website preview">
      <div className="ap-preview-bar"><span /><span /><span /><em>nemai.io{type === "privacy_policy" ? "/privacy-policies" : "/terms-of-service"}</em></div>
      <div className={`ap-preview-page legal-page ${type === "privacy_policy" ? "privacy-page" : ""}`}>
        <div className="legal-content-wrapper">
          <div className="legal-header">
            <h1>{title || "Untitled"}</h1>
            <p className="last-updated">Last updated: {lastUpdated}</p>
          </div>
          <div className="legal-body">
            {sections.length === 0 && <section className="legal-section"><p>Nothing to preview yet. Add a section.</p></section>}
            {sections.map((section, index) => (
              <section className="legal-section" key={index}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], rehypeTableLabels]} components={markdownComponents}>
                  {section}
                </ReactMarkdown>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Same markup and classes as BlogDetailPage.
export function BlogPreview({ post }) {
  const cover = post.image_urls?.[0];
  const readTime = formatReadTimeLabel(estimateReadMinutes(markdownToPlainText(post.content)));
  return (
    <div className="ap-preview-frame" aria-label="Website preview">
      <div className="ap-preview-bar"><span /><span /><span /><em>nemai.io/blog/{post.id || "new"}</em></div>
      <div className="ap-preview-page blog-detail-page">
        <article className="blog-detail-shell">
          <div className="blog-detail-content">
            <header className="blog-detail-header">
              <div className="blog-detail-topline">
                <span>{formatBlogDateShort(post.published_at || new Date().toISOString())}</span>
                <span aria-hidden="true">&middot;</span>
                <span>{readTime}</span>
              </div>
              <h1>{post.title || "Untitled post"}</h1>
            </header>
            {cover ? (
              <img className="blog-detail-hero" src={cover} alt="" />
            ) : (
              <div className="blog-detail-hero blog-detail-hero-placeholder" aria-hidden="true"><span>NEM AI Insight</span></div>
            )}
            <section className="blog-markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]}>
                {post.content || "Nothing to preview yet."}
              </ReactMarkdown>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}

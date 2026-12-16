import { Link } from "react-router-dom";
import { useAdmin } from "../AdminContext";
import { LEGAL_TYPES } from "../config";
import { useLoad } from "../lib/useLoad";
import { currentPublished, latestDraft, scheduledPublished } from "../lib/legalVersions";
import { ErrorState, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { formatDate, formatDateTime } from "../lib/format";
import { IconBlog, IconDoc, IconMegaphone, IconShield } from "../components/Icons";

async function loadOverview(api, signal) {
  const [legal, blog] = await Promise.allSettled([api.listLegal({ limit: 100 }, signal), api.listBlog({ limit: 100 }, signal)]);
  if (signal.aborted) throw new DOMException("aborted", "AbortError");
  return {
    legal: legal.status === "fulfilled" ? legal.value?.items || [] : null,
    legalError: legal.status === "rejected" ? legal.reason : null,
    blog: blog.status === "fulfilled" ? blog.value?.items || [] : null,
    blogTotal: blog.status === "fulfilled" ? blog.value?.total ?? 0 : 0,
    blogError: blog.status === "rejected" ? blog.reason : null,
  };
}

export default function DashboardPage() {
  const { api, admin } = useAdmin();
  const overview = useLoad((signal) => loadOverview(api, signal), []);
  const data = overview.data;

  const activity = data
    ? [
        ...(data.legal || []).map((doc) => ({
          key: `legal-${doc.id}`,
          when: doc.updated_at,
          title: `${Object.values(LEGAL_TYPES).find((t) => t.type === doc.type)?.label} ${doc.version}`,
          status: doc.status,
          to: `/admin-portal/legal/${Object.values(LEGAL_TYPES).find((t) => t.type === doc.type)?.slug}`,
          kind: "Legal",
        })),
        ...(data.blog || []).map((post) => ({
          key: `blog-${post.id}`,
          when: post.updated_at,
          title: post.title,
          status: post.status || "published",
          to: `/admin-portal/blog/${post.id}`,
          kind: "Blog",
        })),
      ]
        .sort((a, b) => new Date(b.when) - new Date(a.when))
        .slice(0, 8)
    : [];

  return (
    <>
      <PageHeader title="Dashboard" description={`Signed in as ${admin?.email}. Here's the state of NEM AI's public content.`} />

      {overview.status === "loading" && !data && <Spinner label="Loading overview" />}
      {overview.status === "error" && !data && <ErrorState message={overview.error?.message} onRetry={overview.reload} />}

      {data && (
        <>
          <div className="ap-stats">
            {Object.values(LEGAL_TYPES).map((meta) => {
              const docs = (data.legal || []).filter((doc) => doc.type === meta.type);
              const live = currentPublished(docs);
              const draft = latestDraft(docs);
              const scheduled = scheduledPublished(docs)[0];
              return (
                <Link key={meta.type} to={`/admin-portal/legal/${meta.slug}`} className="ap-stat">
                  <span className="ap-stat-icon">{meta.type === "privacy_policy" ? <IconShield /> : <IconDoc />}</span>
                  <span className="ap-stat-label">{meta.label}</span>
                  {data.legal === null ? (
                    <span className="ap-stat-value ap-muted">Unavailable</span>
                  ) : (
                    <>
                      <span className="ap-stat-value">{live ? live.version : "Not published"}</span>
                      <span className="ap-stat-foot">
                        {live ? `Live since ${formatDate(live.effective_at)}` : "Website shows built-in copy"}
                        {scheduled && <StatusBadge status="scheduled">Scheduled</StatusBadge>}
                        {draft && <StatusBadge status="draft">Draft in progress</StatusBadge>}
                      </span>
                    </>
                  )}
                </Link>
              );
            })}
            <Link to="/admin-portal/blog" className="ap-stat">
              <span className="ap-stat-icon"><IconBlog /></span>
              <span className="ap-stat-label">Blog posts</span>
              {data.blog === null ? (
                <span className="ap-stat-value ap-muted">Unavailable</span>
              ) : (
                <>
                  <span className="ap-stat-value">{data.blog.filter((p) => (p.status || "published") === "published").length} <small>published</small></span>
                  <span className="ap-stat-foot">{data.blog.filter((p) => p.status === "draft").length} drafts</span>
                </>
              )}
            </Link>
            <Link to="/admin-portal/announcements" className="ap-stat is-muted">
              <span className="ap-stat-icon"><IconMegaphone /></span>
              <span className="ap-stat-label">Announcements</span>
              <span className="ap-stat-value"><StatusBadge status="soon" /></span>
              <span className="ap-stat-foot">Broadcasts to app users</span>
            </Link>
          </div>

          {(data.legalError || data.blogError) && (
            <ErrorState title="Part of the overview couldn't load" message={(data.legalError || data.blogError)?.message} onRetry={overview.reload} />
          )}

          <div className="ap-dash-grid">
            <section className="ap-card">
              <h2 className="ap-card-title">Recent changes</h2>
              {activity.length === 0 ? (
                <p className="ap-muted">Nothing edited yet.</p>
              ) : (
                <ul className="ap-activity">
                  {activity.map((item) => (
                    <li key={item.key}>
                      <Link to={item.to}>
                        <span className="ap-activity-kind">{item.kind}</span>
                        <strong>{item.title}</strong>
                        <StatusBadge status={item.status} />
                        <time dateTime={item.when}>{formatDateTime(item.when)}</time>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="ap-card">
              <h2 className="ap-card-title">Quick actions</h2>
              <div className="ap-quick">
                <Link to="/admin-portal/blog/new" className="ap-quick-link"><IconBlog /> Write a blog post</Link>
                <Link to="/admin-portal/legal/terms-of-service" className="ap-quick-link"><IconDoc /> Update Terms of Service</Link>
                <Link to="/admin-portal/legal/privacy-policy" className="ap-quick-link"><IconShield /> Update Privacy Policy</Link>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}

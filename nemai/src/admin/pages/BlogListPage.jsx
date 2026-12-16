import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAdmin } from "../AdminContext";
import { useLoad } from "../lib/useLoad";
import { useToast } from "../components/Toasts";
import { Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { formatDate, formatDateTime } from "../lib/format";
import { IconPlus, IconTrash } from "../components/Icons";

const FILTERS = [
  { value: "", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" },
];

export default function BlogListPage() {
  const { api } = useAdmin();
  const notify = useToast();
  const navigate = useNavigate();
  const posts = useLoad((signal) => api.listBlog({ limit: 100 }, signal), []);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const items = useMemo(() => posts.data?.items || [], [posts.data]);
  const counts = useMemo(
    () => ({ "": items.length, published: items.filter((p) => p.status === "published").length, draft: items.filter((p) => p.status === "draft").length }),
    [items]
  );
  const visible = items.filter(
    (post) => (!filter || post.status === filter) && (!search.trim() || `${post.title} ${post.author_name}`.toLowerCase().includes(search.trim().toLowerCase()))
  );

  const replace = (updated) => posts.setData({ ...posts.data, items: items.map((p) => (p.id === updated.id ? updated : p)) });

  const toggle = async (post) => {
    setBusyId(post.id);
    try {
      const updated = post.status === "published" ? await api.unpublishBlog(post.id) : await api.publishBlog(post.id, { published_at: post.published_at });
      replace(updated);
      notify(updated.status === "published" ? `"${post.title}" is live.` : `"${post.title}" is now a draft.`);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    setBusyId(deleting.id);
    try {
      await api.deleteBlog(deleting.id);
      posts.setData({ ...posts.data, items: items.filter((p) => p.id !== deleting.id), total: (posts.data.total || 1) - 1 });
      notify(`"${deleting.title}" deleted.`);
      setDeleting(null);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Blog"
        description="Write, publish and manage the posts on nemai.io/blog."
        actions={<Button variant="primary" icon={<IconPlus />} onClick={() => navigate("/admin-portal/blog/new")}>New post</Button>}
      />

      {posts.status === "loading" && !posts.data && <Spinner label="Loading posts" />}
      {posts.status === "error" && !posts.data && <ErrorState title="Couldn't load blog posts" message={posts.error?.message} onRetry={posts.reload} />}

      {posts.data && (
        <section className="ap-card ap-card-flush">
          <div className="ap-table-toolbar">
            <div className="ap-segmented" role="tablist" aria-label="Filter by status">
              {FILTERS.map((option) => (
                <button key={option.value} type="button" role="tab" aria-selected={filter === option.value} className={filter === option.value ? "is-active" : ""} onClick={() => setFilter(option.value)}>
                  {option.label} <span>{counts[option.value]}</span>
                </button>
              ))}
            </div>
            <input type="search" className="ap-input ap-search" placeholder="Search title or author" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search posts" />
          </div>

          {items.length === 0 ? (
            <EmptyState title="No posts yet" action={<Button variant="primary" icon={<IconPlus />} onClick={() => navigate("/admin-portal/blog/new")}>Write the first post</Button>}>
              Posts you create start as drafts and only appear on the website once published.
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState title="No posts match">Try another filter or search.</EmptyState>
          ) : (
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead>
                  <tr>
                    <th scope="col">Post</th>
                    <th scope="col">Status</th>
                    <th scope="col">Publish date</th>
                    <th scope="col">Last updated</th>
                    <th scope="col"><span className="ap-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((post) => (
                    <tr key={post.id}>
                      <td>
                        <Link to={`/admin-portal/blog/${post.id}`} className="ap-post-cell">
                          {post.image_urls?.[0] ? <img src={post.image_urls[0]} alt="" loading="lazy" /> : <span className="ap-thumb-empty" aria-hidden="true" />}
                          <span>
                            <strong>{post.title}</strong>
                            <small>{post.author_name}</small>
                          </span>
                        </Link>
                      </td>
                      <td><StatusBadge status={post.status || "published"} /></td>
                      <td>{formatDate(post.published_at)}</td>
                      <td>{formatDateTime(post.updated_at)}</td>
                      <td className="ap-row-actions">
                        <Button size="sm" busy={busyId === post.id && !deleting} onClick={() => toggle(post)}>
                          {post.status === "published" ? "Unpublish" : "Publish"}
                        </Button>
                        <button type="button" className="ap-icon-btn is-danger" aria-label={`Delete ${post.title}`} title="Delete" onClick={() => setDeleting(post)}>
                          <IconTrash />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <ConfirmDialog open={Boolean(deleting)} title="Delete this post?" confirmLabel="Delete post" tone="danger" busy={Boolean(deleting) && busyId === deleting?.id} onClose={() => setDeleting(null)} onConfirm={remove}>
        <strong>{deleting?.title}</strong> will be removed from the admin portal{deleting?.status === "published" ? " and from nemai.io/blog" : ""}. This can&apos;t be undone here.
      </ConfirmDialog>
    </>
  );
}

import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAdmin } from "../AdminContext";
import { useLoad, useUnsavedWarning } from "../lib/useLoad";
import { useToast } from "../components/Toasts";
import { Button, ConfirmDialog, ErrorState, Field, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { formatDateTime } from "../lib/format";
import { IconBack, IconExternal, IconPlus, IconTrash } from "../components/Icons";
import MarkdownEditor from "../components/MarkdownEditor";
import { BlogPreview } from "../components/Previews";

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const toDateInput = (value) => {
  const date = value ? new Date(value) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// Keeps the original time of day when only the date changes, so re-saving doesn't shift the post.
const fromDateInput = (dateText, previous) => {
  const base = previous ? new Date(previous) : new Date();
  const [y, m, d] = dateText.split("-").map(Number);
  base.setFullYear(y, m - 1, d);
  return base.toISOString();
};

export default function BlogEditorPage() {
  const { id } = useParams();
  const { api } = useAdmin();
  const isNew = id === "new";
  // Right after the first save the URL changes from /new to the post's id; keep the same editor
  // (and its tab and scroll position) instead of reloading it.
  const [createdId, setCreatedId] = useState(null);
  const justCreated = createdId !== null && createdId === id;
  const post = useLoad((signal) => (isNew || justCreated ? Promise.resolve(null) : api.getBlog(id, signal)), [id]);

  if (justCreated) return <BlogEditor key="new" post={null} onCreated={setCreatedId} />;
  if (!isNew && post.status === "loading") return <Spinner label="Loading post" />;
  if (!isNew && post.status === "error") {
    return (
      <>
        <BackLink />
        <ErrorState title={post.error?.status === 404 ? "Post not found" : "Couldn't load this post"} message={post.error?.message} onRetry={post.error?.status === 404 ? undefined : post.reload} />
      </>
    );
  }
  return <BlogEditor key={isNew ? "new" : id} post={post.data} onCreated={setCreatedId} />;
}

function BackLink() {
  return (
    <Link to="/admin-portal/blog" className="ap-back"><IconBack /> All posts</Link>
  );
}

function formFrom(post) {
  return {
    title: post?.title || "",
    author_name: post?.author_name || "NEM AI Team",
    cover: post?.image_urls?.[0] || "",
    gallery: post?.image_urls?.slice(1) || [],
    date: toDateInput(post?.published_at),
    content: post?.content || "",
  };
}

function BlogEditor({ post: loaded, onCreated }) {
  const { api } = useAdmin();
  const notify = useToast();
  const navigate = useNavigate();
  const [post, setPost] = useState(loaded);
  const [saved, setSaved] = useState(() => formFrom(loaded));
  const [form, setForm] = useState(saved);
  const [tab, setTab] = useState("edit");
  const [busy, setBusy] = useState(null); // "save" | "publish" | "unpublish" | "delete"
  const [confirm, setConfirm] = useState(null); // "publish" | "delete"
  const [showErrors, setShowErrors] = useState(false);

  const isNew = !post;
  const isPublished = post?.status === "published";
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const images = [form.cover, ...form.gallery].map((u) => u.trim()).filter(Boolean);
  const errors = {
    title: form.title.trim() ? "" : "Add a title.",
    author_name: form.author_name.trim() ? "" : "Add an author name.",
    cover: form.cover.trim() && !isHttpUrl(form.cover.trim()) ? "Use a full https:// image link." : "",
    gallery: form.gallery.some((u) => u.trim() && !isHttpUrl(u.trim())) ? "Every image link must start with https://." : "",
    content: form.content.trim() ? "" : "Write some content.",
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const body = () => ({
    title: form.title.trim(),
    author_name: form.author_name.trim(),
    content: form.content.trim(),
    image_urls: images,
    published_at: fromDateInput(form.date, post?.published_at),
  });

  const previewPost = useMemo(() => ({ id: post?.id, title: form.title, content: form.content, image_urls: images, published_at: fromDateInput(form.date, post?.published_at) }), [form, post]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = async () => {
    const result = isNew ? await api.createBlog({ ...body(), status: "draft" }) : await api.updateBlog(post.id, body());
    setPost(result);
    const next = formFrom(result);
    setSaved(next);
    setForm(next);
    if (isNew) {
      onCreated(String(result.id));
      navigate(`/admin-portal/blog/${result.id}`, { replace: true });
    }
    return result;
  };

  const run = async (kind, action) => {
    setShowErrors(true);
    if (kind !== "unpublish" && kind !== "delete" && hasErrors) {
      notify("Fix the highlighted fields first.", "error");
      return;
    }
    setBusy(kind);
    try {
      await action();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  };

  const save = () =>
    run("save", async () => {
      await persist();
      notify(isPublished ? "Changes are live on the website." : "Draft saved.");
    });

  const publish = () =>
    run("publish", async () => {
      const draft = dirty || isNew ? await persist() : post;
      const published = await api.publishBlog(draft.id, { published_at: fromDateInput(form.date, draft.published_at) });
      setPost(published);
      notify("Post published.");
    });

  const unpublish = () =>
    run("unpublish", async () => {
      setPost(await api.unpublishBlog(post.id));
      notify("Post moved back to drafts. It's no longer on the website.");
    });

  const remove = () =>
    run("delete", async () => {
      await api.deleteBlog(post.id);
      notify("Post deleted.");
      navigate("/admin-portal/blog", { replace: true });
    });

  return (
    <>
      <PageHeader
        back={<BackLink />}
        title={isNew ? "New post" : form.title || "Untitled post"}
        description={
          <span className="ap-editor-meta">
            <StatusBadge status={isNew ? "draft" : post.status || "published"}>{isNew ? "New draft" : undefined}</StatusBadge>
            {!isNew && <span className="ap-muted">Last updated {formatDateTime(post.updated_at)}</span>}
            {dirty && <span className="ap-unsaved">Unsaved changes</span>}
          </span>
        }
        actions={
          <>
            {isPublished && (
              <a className="ap-btn ap-btn-ghost ap-btn-md" href={`/blog/${post.id}`} target="_blank" rel="noopener noreferrer"><IconExternal /><span>View live</span></a>
            )}
            {!isNew && (
              <button type="button" className="ap-icon-btn is-danger ap-icon-btn-lg" aria-label="Delete post" title="Delete post" onClick={() => setConfirm("delete")}><IconTrash /></button>
            )}
            {isPublished ? (
              <>
                <Button busy={busy === "unpublish"} onClick={unpublish}>Unpublish</Button>
                <Button variant="primary" busy={busy === "save"} disabled={!dirty} onClick={save}>Update live post</Button>
              </>
            ) : (
              <>
                <Button busy={busy === "save"} disabled={!dirty && !isNew} onClick={save}>Save draft</Button>
                <Button variant="primary" onClick={() => { setShowErrors(true); if (hasErrors) notify("Fix the highlighted fields first.", "error"); else setConfirm("publish"); }}>Publish…</Button>
              </>
            )}
          </>
        }
      />

      <div className="ap-blog-layout">
        <section className="ap-card ap-editor">
          <div className="ap-editor-head">
            <h2 className="ap-card-title">Content</h2>
            <div className="ap-tabs" role="tablist" aria-label="View">
              <button type="button" role="tab" aria-selected={tab === "edit"} className={tab === "edit" ? "is-active" : ""} onClick={() => setTab("edit")}>Edit</button>
              <button type="button" role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "is-active" : ""} onClick={() => setTab("preview")}>Preview</button>
            </div>
          </div>
          {tab === "preview" ? (
            <BlogPreview post={previewPost} />
          ) : (
            <div className="ap-editor-body">
              <Field label="Title" htmlFor="post-title" error={showErrors && errors.title}>
                <input id="post-title" className="ap-input ap-input-lg" value={form.title} onChange={(e) => update({ title: e.target.value })} placeholder="Post title" />
              </Field>
              <Field label="Content" htmlFor="post-content" error={showErrors && errors.content}>
                <MarkdownEditor id="post-content" value={form.content} onChange={(value) => update({ content: value })} rows={22} placeholder="Write the post. Use the toolbar for headings, lists, links and tables." invalid={showErrors && Boolean(errors.content)} />
              </Field>
            </div>
          )}
        </section>

        <aside className="ap-card ap-side-panel" aria-label="Post settings">
          <h2 className="ap-card-title">Details</h2>
          <Field label="Author" htmlFor="post-author" error={showErrors && errors.author_name}>
            <input id="post-author" className="ap-input" value={form.author_name} onChange={(e) => update({ author_name: e.target.value })} />
          </Field>
          <Field label="Publish date" htmlFor="post-date" hint="Shown on the post and used to order the blog.">
            <input id="post-date" type="date" className="ap-input" value={form.date} onChange={(e) => e.target.value && update({ date: e.target.value })} />
          </Field>
          <Field label="Cover image link" htmlFor="post-cover" hint="Shown on the blog list and at the top of the post." error={errors.cover}>
            <input id="post-cover" className="ap-input" value={form.cover} onChange={(e) => update({ cover: e.target.value })} placeholder="https://…" inputMode="url" />
          </Field>
          <div className="ap-cover">
            {form.cover && isHttpUrl(form.cover.trim()) ? <img src={form.cover.trim()} alt="Cover preview" /> : <span>No cover image</span>}
          </div>
          <div className="ap-field">
            <span className="ap-label">More images</span>
            {form.gallery.map((url, index) => (
              <div className="ap-input-row" key={index}>
                <input className="ap-input" value={url} aria-label={`Image ${index + 2} link`} onChange={(e) => update({ gallery: form.gallery.map((u, i) => (i === index ? e.target.value : u)) })} placeholder="https://…" />
                <button type="button" className="ap-icon-btn is-danger" aria-label={`Remove image ${index + 2}`} onClick={() => update({ gallery: form.gallery.filter((_, i) => i !== index) })}><IconTrash /></button>
              </div>
            ))}
            {errors.gallery && <p className="ap-field-error">{errors.gallery}</p>}
            <Button size="sm" variant="ghost" icon={<IconPlus />} onClick={() => update({ gallery: [...form.gallery, ""] })}>Add image link</Button>
          </div>
        </aside>
      </div>

      <ConfirmDialog open={confirm === "publish"} title="Publish this post?" confirmLabel="Publish" busy={busy === "publish"} onClose={() => setConfirm(null)} onConfirm={publish}>
        <strong>{form.title}</strong> will appear on nemai.io/blog{dirty || isNew ? ". Your changes are saved first" : ""}.
      </ConfirmDialog>
      <ConfirmDialog open={confirm === "delete"} title="Delete this post?" confirmLabel="Delete post" tone="danger" busy={busy === "delete"} onClose={() => setConfirm(null)} onConfirm={remove}>
        <strong>{post?.title}</strong> will be removed{isPublished ? " from the website and" : ""} from the admin portal. This can&apos;t be undone here.
      </ConfirmDialog>
    </>
  );
}

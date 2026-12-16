import { useMemo, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { useAdmin } from "../AdminContext";
import { legalTypeBySlug } from "../config";
import { useLoad } from "../lib/useLoad";
import { currentPublished, latestDraft, scheduledPublished } from "../lib/legalVersions";
import { Button, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { formatDate, formatDateTime } from "../lib/format";
import { IconExternal, IconPlus } from "../components/Icons";
import LegalEditor from "./LegalEditor";

// One page per document type: the versions on the right, the selected version on the left.
export default function LegalPage() {
  const { slug } = useParams();
  const meta = legalTypeBySlug(slug);
  if (!meta) return <Navigate to="/admin-portal" replace />;
  return <LegalPageContent key={meta.type} meta={meta} />;
}

function LegalPageContent({ meta }) {
  const { api } = useAdmin();
  const versions = useLoad((signal) => api.listLegal({ type: meta.type }, signal).then((data) => data?.items || []), [meta.type]);
  const [selection, setSelection] = useState(null); // document id, "new", or null = default pick

  const documents = useMemo(() => versions.data || [], [versions.data]);
  const live = currentPublished(documents);
  const scheduled = scheduledPublished(documents);
  const draft = latestDraft(documents);

  const selected =
    selection === "new"
      ? "new"
      : documents.find((doc) => doc.id === selection) || draft || live || (documents.length ? documents[0] : null);

  const onSaved = (saved) => {
    versions.setData([saved, ...documents.filter((doc) => doc.id !== saved.id)]);
    setSelection(saved.id);
  };

  const startDraftFrom = (source) => setSelection({ new: true, source });

  if (versions.status === "loading" && !versions.data) {
    return (
      <>
        <PageHeader title={meta.label} />
        <Spinner label="Loading versions" />
      </>
    );
  }

  if (versions.status === "error" && !versions.data) {
    return (
      <>
        <PageHeader title={meta.label} />
        <ErrorState title={`Couldn't load the ${meta.label}`} message={versions.error?.message} onRetry={versions.reload} />
      </>
    );
  }

  const creating = selection === "new" || selection?.new;
  const editorDoc = creating ? null : selected;
  const source = selection?.source || (selection === "new" ? live || draft : null);

  return (
    <>
      <PageHeader
        title={meta.label}
        description={
          live
            ? <>Live version <strong>{live.version}</strong>, in effect since {formatDate(live.effective_at)}.</>
            : "No published version yet. The website shows its built-in copy until you publish one."
        }
        actions={
          <>
            <a className="ap-btn ap-btn-ghost ap-btn-md" href={meta.publicPath} target="_blank" rel="noopener noreferrer">
              <IconExternal /><span>View on website</span>
            </a>
            {!draft && (
              <Button variant="primary" icon={<IconPlus />} onClick={() => startDraftFrom(live)}>
                New draft
              </Button>
            )}
          </>
        }
      />

      <div className="ap-legal-layout">
        <div className="ap-legal-main">
          {documents.length === 0 && !creating ? (
            <EmptyState
              title={`No ${meta.label} versions yet`}
              action={<Button variant="primary" icon={<IconPlus />} onClick={() => setSelection("new")}>Create the first version</Button>}
            >
              Start a draft with sections for each topic. Nothing goes live until you publish.
            </EmptyState>
          ) : (
            <LegalEditor
              key={creating ? `new-${source?.id || "blank"}` : editorDoc?.id}
              meta={meta}
              document={editorDoc}
              source={source}
              documents={documents}
              isLive={editorDoc && live && editorDoc.id === live.id}
              hasOtherDraft={Boolean(draft && (!editorDoc || draft.id !== editorDoc.id))}
              onSaved={onSaved}
              onStartDraft={startDraftFrom}
              onOpenDraft={() => setSelection(draft.id)}
              onCancelNew={() => setSelection(null)}
            />
          )}
        </div>

        <aside className="ap-card ap-versions" aria-label="Versions">
          <h2>Versions</h2>
          {creating && (
            <button type="button" className="ap-version is-selected">
              <span className="ap-version-top"><strong>New draft</strong><StatusBadge status="draft">Unsaved</StatusBadge></span>
              <small>{source ? `Copied from ${source.version}` : "Blank"}</small>
            </button>
          )}
          {documents.length === 0 && !creating && <p className="ap-muted">No versions yet.</p>}
          {documents.map((doc) => {
            const isLive = live && doc.id === live.id;
            const isScheduled = scheduled.some((item) => item.id === doc.id);
            return (
              <button
                type="button"
                key={doc.id}
                className={`ap-version ${!creating && editorDoc?.id === doc.id ? "is-selected" : ""}`}
                onClick={() => setSelection(doc.id)}
                aria-current={!creating && editorDoc?.id === doc.id ? "true" : undefined}
              >
                <span className="ap-version-top">
                  <strong>{doc.version}</strong>
                  {isLive ? (
                    <StatusBadge status="published">Live</StatusBadge>
                  ) : isScheduled ? (
                    <StatusBadge status="scheduled">Scheduled</StatusBadge>
                  ) : (
                    <StatusBadge status={doc.status} />
                  )}
                </span>
                <small>
                  {doc.status === "draft"
                    ? `Edited ${formatDateTime(doc.updated_at)}`
                    : isScheduled
                      ? `Goes live ${formatDateTime(doc.effective_at)}`
                      : `Effective ${formatDate(doc.effective_at)}`}
                </small>
              </button>
            );
          })}
        </aside>
      </div>
    </>
  );
}

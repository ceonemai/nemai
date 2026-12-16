import { useMemo, useState } from "react";
import { useAdmin } from "../AdminContext";
import { useToast } from "../components/Toasts";
import { Button, ConfirmDialog, Dialog, Field, StatusBadge, Toggle } from "../components/ui";
import { formatDateTime } from "../lib/format";
import { IconDown, IconPlus, IconTrash, IconUp } from "../components/Icons";
import MarkdownEditor from "../components/MarkdownEditor";
import { LegalPreview } from "../components/Previews";
import { cleanTopic, emptySection, parseDocument, toMarkdown, validateSections } from "../lib/legalSections";
import { suggestVersion, VERSION_PATTERN } from "../lib/legalVersions";
import { useUnsavedWarning } from "../lib/useLoad";
import { toHtml } from "../lib/legalHtml";

function initialState(document, source, documents, meta) {
  const base = document || source;
  const parsed = base ? parseDocument(base.content, base.content_format) : { intro: "", sections: [emptySection()] };
  return {
    title: base?.title || meta.label,
    version: document ? document.version : suggestVersion(documents),
    requiresAcceptance: base ? base.requires_acceptance !== false : true,
    intro: parsed.intro,
    sections: parsed.sections.length ? parsed.sections : [emptySection()],
  };
}

const toDateTimeLocal = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function LegalEditor({ meta, document, source, documents, isLive, hasOtherDraft, onSaved, onStartDraft, onOpenDraft, onCancelNew }) {
  const { api } = useAdmin();
  const notify = useToast();
  const [initial] = useState(() => initialState(document, source, documents, meta));
  const [form, setForm] = useState(initial);
  const [tab, setTab] = useState(document && document.status !== "draft" ? "preview" : "edit");
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishWhen, setPublishWhen] = useState("now");
  const [publishAt, setPublishAt] = useState(() => toDateTimeLocal(new Date(Date.now() + 24 * 3600 * 1000)));
  const [removing, setRemoving] = useState(null);
  const [showErrors, setShowErrors] = useState(false);

  const readOnly = Boolean(document && document.status !== "draft");
  const isNew = !document;
  const content = useMemo(() => toMarkdown(form), [form]);
  const initialContent = useMemo(() => toMarkdown(initial), [initial]);
  const dirty =
    !readOnly &&
    (isNew || content !== initialContent || form.title !== initial.title || form.version !== initial.version || form.requiresAcceptance !== initial.requiresAcceptance);
  useUnsavedWarning(dirty);

  const sectionProblems = validateSections(form.sections);
  const versionTaken = documents.some((doc) => doc.version === form.version.trim() && doc.id !== document?.id);
  const versionError = !VERSION_PATTERN.test(form.version.trim())
    ? "Use letters, numbers, dots, dashes or underscores (no spaces)."
    : versionTaken
      ? "This version name is already used."
      : "";
  const titleError = form.title.trim() ? "" : "Add a title.";
  const problems = [titleError, versionError, ...sectionProblems].filter(Boolean);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const updateSection = (key, patch) => update({ sections: form.sections.map((s) => (s.key === key ? { ...s, ...patch } : s)) });
  const insertSection = (index) => {
    const section = emptySection();
    const sections = [...form.sections];
    sections.splice(index, 0, section);
    update({ sections });
    requestAnimationFrame(() => window.document.getElementById(`topic-${section.key}`)?.focus());
  };
  const move = (index, delta) => {
    const sections = [...form.sections];
    const [item] = sections.splice(index, 1);
    sections.splice(index + delta, 0, item);
    update({ sections });
  };
  const removeSection = (key) => update({ sections: form.sections.filter((s) => s.key !== key) });
  const toggleCollapsed = (key) =>
    setCollapsed((set) => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Save in the format the document is already stored in. Existing documents are HTML
  // (<section><h2>…</h2>…</section>), which the mobile app reads too, so they stay HTML.
  const storedFormat = (document || source)?.content_format || "html";
  const payload = () => ({
    title: form.title.trim(),
    version: form.version.trim(),
    content: storedFormat === "markdown" ? content : toHtml(form),
    content_format: storedFormat === "markdown" ? "markdown" : "html",
    requires_acceptance: form.requiresAcceptance,
  });

  const save = async () => {
    if (titleError || versionError) {
      setShowErrors(true);
      notify("Fix the highlighted fields before saving.", "error");
      return null;
    }
    setSaving(true);
    try {
      const saved = isNew
        ? await api.createLegal({ type: meta.type, ...payload() })
        : await api.updateLegal(document.id, payload());
      notify("Draft saved.");
      onSaved(saved);
      return saved;
    } catch (error) {
      notify(error.message, "error");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const openPublish = () => {
    setShowErrors(true);
    if (problems.length) {
      notify("Fix the highlighted fields before publishing.", "error");
      return;
    }
    setPublishOpen(true);
  };

  const publish = async () => {
    setPublishing(true);
    try {
      let target = document;
      if (isNew || dirty) {
        target = isNew ? await api.createLegal({ type: meta.type, ...payload() }) : await api.updateLegal(document.id, payload());
      }
      const effective = publishWhen === "later" ? new Date(publishAt) : null;
      const published = await api.publishLegal(target.id, effective ? { effective_at: effective.toISOString() } : {});
      setPublishOpen(false);
      notify(effective ? `Scheduled to go live ${formatDateTime(effective)}.` : `${meta.label} ${published.version} is live.`);
      onSaved(published);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setPublishing(false);
    }
  };

  const allCollapsed = form.sections.length > 0 && form.sections.every((s) => collapsed.has(s.key));

  return (
    <section className="ap-card ap-editor">
      <div className="ap-editor-head">
        <div className="ap-editor-meta">
          {isNew ? <StatusBadge status="draft">New draft</StatusBadge> : isLive ? <StatusBadge status="published">Live</StatusBadge> : <StatusBadge status={document.status} />}
          <span className="ap-muted">
            {isNew
              ? source ? `Copied from version ${source.version}` : "Not saved yet"
              : document.status === "draft"
                ? `Last saved ${formatDateTime(document.updated_at)}`
                : `Published ${formatDateTime(document.published_at)} by admin`}
          </span>
          {dirty && !isNew && <span className="ap-unsaved">Unsaved changes</span>}
        </div>
        <div className="ap-tabs" role="tablist" aria-label="View">
          {!readOnly && (
            <button type="button" role="tab" aria-selected={tab === "edit"} className={tab === "edit" ? "is-active" : ""} onClick={() => setTab("edit")}>Edit</button>
          )}
          <button type="button" role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "is-active" : ""} onClick={() => setTab("preview")}>Preview</button>
        </div>
      </div>

      {readOnly && (
        <div className="ap-notice">
          <p>
            Published versions can&apos;t be edited, so there&apos;s always a record of what users agreed to.
            {hasOtherDraft ? " There's already a draft in progress." : " To change it, start a new draft from this version."}
          </p>
          {hasOtherDraft ? (
            <Button onClick={onOpenDraft}>Open draft</Button>
          ) : (
            <Button variant="primary" icon={<IconPlus />} onClick={() => onStartDraft(document)}>New draft from this version</Button>
          )}
        </div>
      )}

      {tab === "preview" ? (
        <LegalPreview title={form.title} content={content} effectiveAt={document?.effective_at} type={meta.type} />
      ) : (
        <div className="ap-editor-body">
          <div className="ap-form-grid ap-form-grid-3">
            <Field label="Page title" htmlFor="legal-title" error={showErrors && titleError}>
              <input id="legal-title" className="ap-input" value={form.title} onChange={(e) => update({ title: e.target.value })} />
            </Field>
            <Field label="Version" htmlFor="legal-version" hint="A unique name, e.g. a date." error={(showErrors || versionTaken) && versionError}>
              <input id="legal-version" className="ap-input" value={form.version} onChange={(e) => update({ version: e.target.value })} />
            </Field>
            <div className="ap-field">
              <span className="ap-label">App sign-in</span>
              <Toggle
                id="legal-acceptance"
                checked={form.requiresAcceptance}
                onChange={(value) => update({ requiresAcceptance: value })}
                label="Ask users to accept"
                description="App users must accept this version before continuing."
              />
            </div>
          </div>

          {form.intro && (
            <Field label="Page header (title and &quot;Last Updated&quot; line, shown above the sections)" htmlFor="legal-intro">
              <MarkdownEditor id="legal-intro" value={form.intro} onChange={(value) => update({ intro: value })} rows={3} />
            </Field>
          )}

          <div className="ap-sections-head">
            <h3>Sections <span className="ap-count">{form.sections.length}</span></h3>
            {form.sections.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(form.sections.map((s) => s.key)))}>
                {allCollapsed ? "Expand all" : "Collapse all"}
              </Button>
            )}
          </div>

          <ol className="ap-sections">
            {form.sections.map((section, index) => {
              const isCollapsed = collapsed.has(section.key);
              const topicMissing = showErrors && !cleanTopic(section.topic);
              const detailMissing = showErrors && !section.detail.trim();
              return (
                <li key={section.key} className="ap-section-item">
                  <InsertButton onClick={() => insertSection(index)} label={`Add a section before section ${index + 1}`} />
                  <div className={`ap-section ${isCollapsed ? "is-collapsed" : ""} ${topicMissing || detailMissing ? "has-error" : ""}`}>
                    <div className="ap-section-bar">
                      <span className="ap-section-num" aria-hidden="true">{index + 1}</span>
                      <input
                        id={`topic-${section.key}`}
                        className={`ap-input ap-topic ${topicMissing ? "is-invalid" : ""}`}
                        value={section.topic}
                        placeholder="Topic, e.g. 3. Data We Collect"
                        aria-label={`Section ${index + 1} topic`}
                        onChange={(e) => updateSection(section.key, { topic: e.target.value })}
                      />
                      <div className="ap-section-tools">
                        <button type="button" className="ap-icon-btn" onClick={() => toggleCollapsed(section.key)} aria-expanded={!isCollapsed} aria-label={isCollapsed ? "Expand section" : "Collapse section"} title={isCollapsed ? "Expand" : "Collapse"}>
                          <span className={`ap-chevron ${isCollapsed ? "" : "is-open"}`} aria-hidden="true" />
                        </button>
                        <button type="button" className="ap-icon-btn" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move section up" title="Move up"><IconUp /></button>
                        <button type="button" className="ap-icon-btn" disabled={index === form.sections.length - 1} onClick={() => move(index, 1)} aria-label="Move section down" title="Move down"><IconDown /></button>
                        <button
                          type="button"
                          className="ap-icon-btn is-danger"
                          disabled={form.sections.length === 1}
                          onClick={() => (section.topic.trim() || section.detail.trim() ? setRemoving(section) : removeSection(section.key))}
                          aria-label="Delete section"
                          title="Delete section"
                        >
                          <IconTrash />
                        </button>
                      </div>
                    </div>
                    {!isCollapsed && (
                      <div className="ap-section-detail">
                        <MarkdownEditor
                          value={section.detail}
                          onChange={(value) => updateSection(section.key, { detail: value })}
                          rows={Math.min(16, Math.max(5, section.detail.split("\n").length + 1))}
                          placeholder="Detail: paragraphs, lists, links and tables."
                          ariaLabel={`Section ${index + 1} detail`}
                          invalid={detailMissing}
                        />
                        {(topicMissing || detailMissing) && (
                          <p className="ap-field-error">{topicMissing ? "Add a topic." : "Add some detail."}</p>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <button type="button" className="ap-add-section" onClick={() => insertSection(form.sections.length)}>
            <IconPlus /> Add section
          </button>
        </div>
      )}

      {!readOnly && (
        <div className="ap-editor-actions">
          {isNew && <Button onClick={onCancelNew}>Cancel</Button>}
          <span className="ap-spacer" />
          <Button onClick={save} busy={saving} disabled={!dirty && !isNew}>Save draft</Button>
          <Button variant="primary" onClick={openPublish} disabled={saving}>Publish…</Button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this section?"
        confirmLabel="Delete section"
        tone="danger"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          removeSection(removing.key);
          setRemoving(null);
        }}
      >
        <strong>{removing?.topic || "Untitled section"}</strong> and its detail will be removed from this draft.
      </ConfirmDialog>

      <Dialog
        open={publishOpen}
        onClose={() => !publishing && setPublishOpen(false)}
        title={`Publish ${meta.label} ${form.version}`}
        footer={
          <>
            <Button onClick={() => setPublishOpen(false)} disabled={publishing}>Cancel</Button>
            <Button variant="primary" busy={publishing} onClick={publish} disabled={publishWhen === "later" && !publishAt}>
              {publishWhen === "later" ? "Schedule" : "Publish now"}
            </Button>
          </>
        }
      >
        <div className="ap-dialog-text">
          <p>This replaces the {meta.label} on nemai.io{form.requiresAcceptance ? " and asks every app user to accept it" : ""}. Published versions can&apos;t be edited afterwards.</p>
          {dirty && <p>Your unsaved changes are saved first.</p>}
        </div>
        <fieldset className="ap-radio-group">
          <legend className="ap-label">When should it take effect?</legend>
          <label><input type="radio" name="when" checked={publishWhen === "now"} onChange={() => setPublishWhen("now")} /> Now</label>
          <label><input type="radio" name="when" checked={publishWhen === "later"} onChange={() => setPublishWhen("later")} /> On a date</label>
          {publishWhen === "later" && (
            <input type="datetime-local" className="ap-input" value={publishAt} min={toDateTimeLocal(new Date())} onChange={(e) => setPublishAt(e.target.value)} aria-label="Effective date and time" />
          )}
        </fieldset>
      </Dialog>
    </section>
  );
}

function InsertButton({ onClick, label }) {
  return (
    <button type="button" className="ap-insert" onClick={onClick} aria-label={label} title="Add section here">
      <span aria-hidden="true"><IconPlus /></span>
    </button>
  );
}

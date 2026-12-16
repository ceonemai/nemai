import { useEffect, useRef } from "react";

export function Button({ variant = "secondary", size = "md", busy = false, icon, children, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`ap-btn ap-btn-${variant} ap-btn-${size} ${busy ? "is-busy" : ""} ${className}`.trim()}
      disabled={busy || props.disabled}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy ? <span className="ap-spinner ap-spinner-sm" aria-hidden="true" /> : icon}
      {children && <span>{children}</span>}
    </button>
  );
}

const STATUS_LABELS = { draft: "Draft", published: "Published", archived: "Archived", soon: "Coming soon" };

export function StatusBadge({ status, children }) {
  return <span className={`ap-badge ap-badge-${status}`}>{children || STATUS_LABELS[status] || status}</span>;
}

export function Spinner({ label = "Loading" }) {
  return (
    <div className="ap-loading" role="status">
      <span className="ap-spinner" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="ap-empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry }) {
  return (
    <div className="ap-error" role="alert">
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function PageHeader({ title, description, actions, back }) {
  return (
    <header className="ap-page-header">
      <div>
        {back}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="ap-page-actions">{actions}</div>}
    </header>
  );
}

export function Field({ label, hint, error, htmlFor, children }) {
  return (
    <div className={`ap-field ${error ? "has-error" : ""}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <p className="ap-field-error">{error}</p> : hint && <p className="ap-field-hint">{hint}</p>}
    </div>
  );
}

export function Toggle({ id, checked, onChange, label, description }) {
  return (
    <label className="ap-toggle" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="ap-toggle-track" aria-hidden="true"><span /></span>
      <span className="ap-toggle-text">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
    </label>
  );
}

// Native <dialog>: focus trap, Escape and the backdrop come from the browser.
export function Dialog({ open, onClose, title, children, footer, size = "md" }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`ap-dialog ap-dialog-${size}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="ap-dialog-title"
    >
      {open && (
        <div className="ap-dialog-body">
          <h2 id="ap-dialog-title">{title}</h2>
          {children}
          {footer && <div className="ap-dialog-footer">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel, tone = "primary", busy, onConfirm, onClose }) {
  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} busy={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="ap-dialog-text">{children}</div>
    </Dialog>
  );
}

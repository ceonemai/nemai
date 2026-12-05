import { useEffect, useRef, useState } from "react";

export function LocalChatImage({ file, className }) {
  const imageRef = useRef(null);

  useEffect(() => {
    const preview = URL.createObjectURL(file);
    imageRef.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [file]);

  return <img ref={imageRef} alt={file.name} className={className} />;
}

export function DraftChatImage({ file, uploading, uploadError, onRemove, onRetry, onPreview, disabled }) {
  return (
    <div className="chat-draft-item">
      <div className={`chat-draft-image${uploading ? " is-uploading" : ""}${uploadError ? " has-error" : ""}`}>
        <button
          type="button"
          className="chat-draft-preview"
          aria-label={`Preview ${file.name}`}
          onClick={onPreview}
        >
          <LocalChatImage file={file} />
        </button>
        {uploading && <span className="chat-draft-spinner" role="status" aria-label="Uploading" />}
        <button
          type="button"
          className="chat-draft-remove"
          aria-label={`Remove ${file.name}`}
          onClick={onRemove}
          disabled={disabled}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {uploadError && (
        <button
          type="button"
          className="chat-draft-retry"
          aria-label={`Retry upload for ${file.name}`}
          onClick={onRetry}
          disabled={disabled}
        >
          {uploadError} · Retry
        </button>
      )}
    </div>
  );
}

const IMAGE_SUGGESTIONS = [
  "What condition might this image show?",
  "Is this serious or dangerous?",
  "Should I see a doctor about this?",
  "Can you explain what this image shows?"
];

export function ChatImageSuggestions({ onSelect }) {
  return (
    <div className="chat-image-suggestions" role="group" aria-label="Suggested questions">
      {IMAGE_SUGGESTIONS.map((text) => (
        <button key={text} type="button" className="chat-image-suggestion" onClick={() => onSelect(text)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function ChatImageLightbox({ file, onClose }) {
  useEffect(() => {
    if (!file) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [file, onClose]);

  if (!file) return null;
  return (
    <div className="chat-lightbox" role="dialog" aria-modal="true" aria-label={file.name} onClick={onClose}>
      <button type="button" className="chat-lightbox-close" aria-label="Close preview" onClick={onClose}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <LocalChatImage file={file} className="chat-lightbox-image" />
    </div>
  );
}

export function ChatImage({ id, apiUrl, getAuthHeaders }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${id}/${attempt}`;
    let objectUrl;

    async function load() {
      try {
        const response = await fetch(`${apiUrl}/files/${encodeURIComponent(id)}`, {
          headers: await getAuthHeaders(false),
          cache: "no-store",
          signal: controller.signal
        });
        if (!response.ok) throw new Error("Image unavailable");
        const image = await response.blob();
        if (!controller.signal.aborted) {
          objectUrl = URL.createObjectURL(image);
          setResult({ key, url: objectUrl });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ key, error: true });
      }
    }

    load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, attempt, apiUrl, getAuthHeaders]);

  if (result?.key !== `${id}/${attempt}`) return <span role="status">Loading image…</span>;
  if (result.error) {
    return <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry image</button>;
  }
  return <img className="chat-message-image" src={result.url} alt="Attachment" />;
}

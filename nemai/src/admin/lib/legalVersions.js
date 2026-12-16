// Picks the document the website shows now: the newest published version whose effective date has passed
// (mirrors customer-service GetCurrentByType: status published, effective_at <= now, newest first).
export function currentPublished(documents, now = new Date()) {
  return (
    documents
      .filter((doc) => doc.status === "published" && doc.effective_at && new Date(doc.effective_at) <= now)
      .sort((a, b) => new Date(b.effective_at) - new Date(a.effective_at) || b.id - a.id)[0] || null
  );
}

export function scheduledPublished(documents, now = new Date()) {
  return documents.filter((doc) => doc.status === "published" && doc.effective_at && new Date(doc.effective_at) > now);
}

export function latestDraft(documents) {
  return documents.filter((doc) => doc.status === "draft").sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))[0] || null;
}

// Suggests a free version label like "2026-12-16", then "2026-12-16.2", ...
export function suggestVersion(documents, now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const base = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const taken = new Set(documents.map((doc) => doc.version));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 100; i += 1) if (!taken.has(`${base}.${i}`)) return `${base}.${i}`;
  return `${base}.${Date.now()}`;
}

export const VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

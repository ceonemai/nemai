import { CUSTOMER_SERVICE_URL } from "../config/serviceUrls";

const LEGAL_DOCUMENTS_API = `${CUSTOMER_SERVICE_URL}/api/v1/legal-documents`;

export const LEGAL_DOCUMENT_TYPES = {
  privacyPolicy: "privacy_policy",
  termsOfUse: "terms_of_use",
};

// Fetches the current effective, published version of a Legal Document.
// Response shape: { status, message, data: { id, type, version, title, content, content_format, effective_at, ... }, error }
export async function fetchCurrentLegalDocument(type, signal) {
  const response = await fetch(
    `${LEGAL_DOCUMENTS_API}?type=${encodeURIComponent(type)}`,
    { signal }
  );

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Unable to parse server response.");
  }

  if (!response.ok) {
    throw new Error(payload?.message || "Unable to load this document.");
  }

  const document = payload?.data;
  if (!document || typeof document.content !== "string" || !document.content.trim()) {
    throw new Error("Legal document not found.");
  }

  return document;
}

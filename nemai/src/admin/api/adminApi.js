import { CUSTOMER_SERVICE_URL } from "../../config/serviceUrls";

const ADMIN_API = `${CUSTOMER_SERVICE_URL}/api/v1/admin`;

export class AdminApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

// Every admin call carries the Privy access token; customer-service checks the
// signature and the email allowlist on each request.
// The token getter can be swapped later (setTokenGetter) so the client itself
// stays the same object for the whole session.
export function createAdminApi(initialGetAccessToken) {
  let getAccessToken = initialGetAccessToken;

  async function request(path, { method = "GET", body, signal } = {}) {
    const token = await getAccessToken();
    if (!token) throw new AdminApiError("Your session has expired. Sign in again.", 401, "no_token");

    let response;
    try {
      response = await fetch(`${ADMIN_API}${path}`, {
        method,
        signal,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new AdminApiError("Can't reach the NEM AI server. Check your connection and try again.", 0, "network");
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const message =
        payload?.error?.message ||
        payload?.message ||
        (typeof payload?.error === "string" ? payload.error : "") ||
        `Request failed (${response.status}).`;
      throw new AdminApiError(message, response.status, payload?.error?.code);
    }
    return payload?.data ?? null;
  }

  const query = (params) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") search.set(key, value);
    });
    const text = search.toString();
    return text ? `?${text}` : "";
  };

  return {
    setTokenGetter(next) {
      getAccessToken = next;
    },
    me: (signal) => request("/me", { signal }),

    listLegal: ({ type, status, page = 1, limit = 100 } = {}, signal) =>
      request(`/legal-documents${query({ type, status, page, limit })}`, { signal }),
    createLegal: (body) => request("/legal-documents", { method: "POST", body }),
    updateLegal: (id, body) => request(`/legal-documents/${id}`, { method: "PATCH", body }),
    publishLegal: (id, body = {}) => request(`/legal-documents/${id}/publish`, { method: "POST", body }),
    archiveLegal: (id) => request(`/legal-documents/${id}/archive`, { method: "POST" }),

    listBlog: ({ status, page = 1, limit = 100 } = {}, signal) =>
      request(`/blog-posts${query({ status, page, limit })}`, { signal }),
    getBlog: (id, signal) => request(`/blog-posts/${id}`, { signal }),
    createBlog: (body) => request("/blog-posts", { method: "POST", body }),
    updateBlog: (id, body) => request(`/blog-posts/${id}`, { method: "PATCH", body }),
    deleteBlog: (id) => request(`/blog-posts/${id}`, { method: "DELETE" }),
    publishBlog: (id, body = {}) => request(`/blog-posts/${id}/publish`, { method: "POST", body }),
    unpublishBlog: (id) => request(`/blog-posts/${id}/unpublish`, { method: "POST" }),
  };
}

// Admin portal settings. Who is an admin is decided by customer-service (ADMIN_EMAILS);
// this list is only used to word the sign-in screen, never to grant access.
export const ADMIN_BASE = "/admin-portal";

export const LEGAL_TYPES = {
  terms_of_use: {
    type: "terms_of_use",
    slug: "terms-of-service",
    label: "Terms of Service",
    publicPath: "/terms-of-service",
  },
  privacy_policy: {
    type: "privacy_policy",
    slug: "privacy-policy",
    label: "Privacy Policy",
    publicPath: "/privacy-policies",
  },
};

export const legalTypeBySlug = (slug) =>
  Object.values(LEGAL_TYPES).find((entry) => entry.slug === slug) || null;

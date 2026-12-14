/* Navbar and footer copy, shared by every page. Thai pages are the ones under /th. */
const en = {
  home: "/",
  nav: {
    about: "About",
    blog: "Blog",
    docs: "Docs",
    goToApp: "Go to App",
    openMenu: "Open navigation menu",
    closeMenu: "Close navigation menu",
  },
  footer: {
    headline: ["Empower emergency response", "with intelligent real-time AI."],
    subscribeLabel: "Subscribe to stay updated",
    emailLabel: "Email address",
    emailPlaceholder: "Email *",
    subscribe: "Subscribe",
    subscribing: "Subscribing...",
    success: "Thank you for subscribing!",
    duplicate: "Email already subscribed",
    invalid: "Invalid request",
    serverError: "Internal server error. Please try again later.",
    error: "Something went wrong. Please try again later.",
    privacy: "Privacy Policies",
    terms: "Terms of Service",
  },
};

const th = {
  home: "/th/",
  nav: {
    about: "เกี่ยวกับเรา",
    blog: "บล็อก",
    docs: "เอกสาร",
    goToApp: "เข้าสู่แอป",
    openMenu: "เปิดเมนู",
    closeMenu: "ปิดเมนู",
  },
  footer: {
    headline: ["ยกระดับการรับมือเหตุฉุกเฉิน", "ด้วย AI อัจฉริยะแบบเรียลไทม์"],
    subscribeLabel: "สมัครรับข่าวสารจากเรา",
    emailLabel: "อีเมล",
    emailPlaceholder: "อีเมล *",
    subscribe: "สมัครรับข่าวสาร",
    subscribing: "กำลังสมัคร...",
    success: "ขอบคุณที่สมัครรับข่าวสาร!",
    duplicate: "อีเมลนี้สมัครไว้แล้ว",
    invalid: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีเมล",
    serverError: "ระบบขัดข้อง กรุณาลองใหม่ภายหลัง",
    error: "เกิดข้อผิดพลาด กรุณาลองใหม่ภายหลัง",
    privacy: "นโยบายความเป็นส่วนตัว",
    terms: "ข้อกำหนดการให้บริการ",
  },
};

export const CHROME = { en, th };
export const getChrome = (lang) => CHROME[lang] || en;

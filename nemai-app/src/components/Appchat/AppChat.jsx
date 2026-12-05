// =========================================
// File: src/components/Appchat/AppChat.jsx
// =========================================

import { useState, useEffect, useRef, useMemo, memo, useCallback } from "react";
import { usePrivy, getAccessToken as getAccessTokenFallback } from "@privy-io/react-auth";
import { useLocation, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
/* eslint-disable-next-line no-unused-vars */
import { motion, AnimatePresence } from "framer-motion";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import "./AppChat.css";
import logo from "../../../../nemai/src/assets/images/LogogramFullColor.png";
import { buildChatMessagePayload, CHAT_IMAGE_TYPES, MAX_CHAT_IMAGE_BYTES, MAX_CHAT_IMAGES } from "../../config/chatApi";
import {
  CHAT_AI_API_VERSION,
  CHAT_AI_SERVICE_URL,
  CUSTOMER_SERVICE_URL
} from "../../config/serviceUrls";
import { MobileNavigationHeader, PrimaryNavigation } from "../Navigation/AppShell";
import { ChatImage, ChatImageLightbox, ChatImageSuggestions, DraftChatImage, LocalChatImage } from "./ChatImages";
import { rehypeChatReplyFormatting } from "./chatReplyFormatting";

const apiUrl = CHAT_AI_SERVICE_URL;
const customerApiUrl = CUSTOMER_SERVICE_URL;
const chatImagesEnabled = CHAT_AI_API_VERSION === "v2";

const GENERIC_ERROR_MSG = "Sorry, something went wrong. Please try again later.";
const VALIDATION_ERROR_MSG = "Please check your message and try again.";
const AUTH_ERROR_MSG = "Your session has expired. Please log in again.";
const QUOTA_ERROR_MSG = "⚠️ **Daily limit reached**\n\nYou’ve reached today’s usage limit for chat messages. Please try again later.";
const UPSTREAM_ERROR_MSG = "The AI service is temporarily unavailable. Please try again later.";
const SYSTEM_BUSY_MSG = "⚠️ **System is busy**\n\nThe system is currently handling many requests. Please try again later.";
const SYSTEM_BUSY_PATTERNS = [
  "sorry, system is busy",
  "system is busy",
  "handling many requests"
];

const SIDEBAR_SMOOTH_STORAGE_KEY = "nemai-sidebar-smooth-until";
const SIDEBAR_SMOOTH_DURATION_MS = 360;

// rehype plugin: add className to <p> that starts with "Disclaimer"
const rehypeDisclaimerClass = () => (tree) => {
  const getTextContent = (node) => {
    if (!node || typeof node !== "object") return "";
    if (node.type === "text" && typeof node.value === "string") return node.value;
    if (!Array.isArray(node.children)) return "";
    return node.children.map(getTextContent).join("");
  };

  const walk = (node) => {
    if (!node || typeof node !== "object") return;

    if (node.type === "element" && node.tagName === "p") {
      const text = getTextContent(node).trim();
      if (text.startsWith("⚠️Disclaimer")) {
        node.properties = node.properties || {};
        const existing = node.properties.className;
        const classes = Array.isArray(existing)
          ? existing
          : existing
            ? [existing]
            : [];

        if (!classes.includes("chat-disclaimer-note")) classes.push("chat-disclaimer-note");
        node.properties.className = classes;
      }
    }

    if (Array.isArray(node.children)) node.children.forEach(walk);
  };

  walk(tree);
};

const ProfileDOBDropdown = ({ value, onChange }) => {
  const pad2 = (n) => String(n).padStart(2, "0");

  const parseValue = (raw) => {
    const str = String(raw ?? "").trim();
    if (!str) return { year: "", month: "", day: "" };

    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return { year: "", month: "", day: "" };

    const year = String(m[1]);
    const month = String(Number(m[2]));
    const day = String(Number(m[3]));
    return { year, month, day };
  };

  const [parts, setParts] = useState(() => parseValue(value));

  useEffect(() => {
    setParts(parseValue(value));
  }, [value]);

  const yearNum = Number(parts.year);
  const monthNum = Number(parts.month);
  const dayNum = Number(parts.day);

  const isYearValid = Number.isFinite(yearNum) && String(parts.year).length === 4;
  const isMonthValid = Number.isFinite(monthNum) && monthNum >= 1 && monthNum <= 12;
  const isDayValid = Number.isFinite(dayNum) && dayNum >= 1 && dayNum <= 31;

  const daysInMonth = (() => {
    if (!isYearValid || !isMonthValid) return 31;
    // monthNum: 1..12 => Date(year, month, 0) => last day of previous month
    return new Date(yearNum, monthNum, 0).getDate();
  })();

  useEffect(() => {
    // If current day exceeds daysInMonth after month/year change, clamp it.
    if (!parts.day) return;
    if (!isYearValid || !isMonthValid) return;

    const currentDay = Number(parts.day);
    if (!Number.isFinite(currentDay)) return;

    if (currentDay > daysInMonth) {
      setParts((prev) => ({ ...prev, day: String(daysInMonth) }));
    }
  }, [daysInMonth, isYearValid, isMonthValid]); // eslint-disable-line react-hooks/exhaustive-deps

  const years = (() => {
    const now = new Date().getFullYear();
    const start = now - 120;
    const arr = [];
    for (let y = now; y >= start; y -= 1) arr.push(String(y));
    return arr;
  })();

  const months = Array.from({ length: 12 }, (_, i) => String(i + 1));

  const selectedDay = parts.day ? Number(parts.day) : 0;

  const emitIfComplete = (nextParts) => {
    const y = nextParts.year;
    const m = nextParts.month;
    const d = nextParts.day;

    if (!y || !m || !d) {
      onChange("");
      return;
    }

    const yN = Number(y);
    const mN = Number(m);
    const dN = Number(d);

    if (!Number.isFinite(yN) || yN <= 0) {
      onChange("");
      return;
    }
    if (!Number.isFinite(mN) || mN < 1 || mN > 12) {
      onChange("");
      return;
    }
    const dim = new Date(yN, mN, 0).getDate();
    if (!Number.isFinite(dN) || dN < 1 || dN > dim) {
      onChange("");
      return;
    }

    onChange(`${yN}-${pad2(mN)}-${pad2(dN)}`);
  };

  const handlePartChange = (key, nextValue) => {
    const nextParts = { ...parts, [key]: nextValue };

    // when month changes, clear day if it becomes invalid (will also be clamped by effect)
    if (key === "month" && nextValue) {
      const yN = Number(nextParts.year);
      const mN = Number(nextValue);
      if (Number.isFinite(yN) && Number.isFinite(mN)) {
        const dim = new Date(yN, mN, 0).getDate();
        const dN = Number(nextParts.day);
        if (nextParts.day && (Number.isNaN(dN) || dN > dim)) {
          nextParts.day = String(dim);
        }
      }
    }

    setParts(nextParts);
    emitIfComplete(nextParts);
  };

  const dayOptions = Array.from({ length: daysInMonth }, (_, i) => String(i + 1));

  return (
    <div className="profile-dob-dropdown">
      <div className="profile-dob-row">
        <select
          className="profile-dob-select"
          value={parts.day || ""}
          onChange={(e) => handlePartChange("day", e.target.value)}
          aria-label="Day"
          disabled={!isYearValid || !isMonthValid}
        >
          <option value="">DD</option>
          {dayOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <span className="profile-dob-sep">/</span>

        <select
          className="profile-dob-select"
          value={parts.month || ""}
          onChange={(e) => handlePartChange("month", e.target.value)}
          aria-label="Month"
        >
          <option value="">MM</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {pad2(Number(m))}
            </option>
          ))}
        </select>

        <span className="profile-dob-sep">/</span>

        <select
          className="profile-dob-select"
          value={parts.year || ""}
          onChange={(e) => handlePartChange("year", e.target.value)}
          aria-label="Year"
        >
          <option value="">YYYY</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

    </div>
  );
};

export default function AppChat() {
  const { ready, logout, user, getAccessToken: getAccessTokenFromHook } = usePrivy();
  const navigate = useNavigate();
  const location = useLocation();

  const [messages, setMessages] = useState([
    { id: 1, role: "assistant", content: "Hi, I'm NEM AI. How can I help you today?" }
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingMessage, setPendingMessage] = useState(null);
  const [draftImages, setDraftImages] = useState([]);
  const [chatSendError, setChatSendError] = useState("");
  const uploadingImages = draftImages.some((image) => !image.attachment && !image.uploadError);
  const attachmentsReady = draftImages.every((image) => image.attachment);
  const draftUploads = useRef(new Map());
  const imageInputRef = useRef(null);
  const chatTextareaRef = useRef(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const closeImagePreview = useCallback(() => setPreviewFile(null), []);
  const sendingChat = useRef(false);
  const draftRequestID = useRef(null);
  const [keepSidebarExpanded, setKeepSidebarExpanded] = useState(false);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [conversations, setConversations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Profile Popup State
  const [isProfilePopupOpen, setIsProfilePopupOpen] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [profileFormData, setProfileFormData] = useState({ name: "", birthDate: "" }); // birthDate = YYYY-MM-DD
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [deleteTargetConversation, setDeleteTargetConversation] = useState(null);
  const [isDeletingConversation, setIsDeletingConversation] = useState(false);
  const messagesEndRef = useRef(null);
  // Profile Menu & PHD State
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isPhdPopupOpen, setIsPhdPopupOpen] = useState(false);
  const [phdFormData, setPhdFormData] = useState({
    weight: "",
    height: "",
    medicalConditionIds: [],
    drugIds: [],
    allergyCategoryIds: [],
    allergyDetails: {}
  });
  const [medicalConditions, setMedicalConditions] = useState([]);
  const [drugs, setDrugs] = useState([]);
  const [allergyCategories, setAllergyCategories] = useState([]);
  const [isSavingPhd, setIsSavingPhd] = useState(false);
  const [masterDataLoading, setMasterDataLoading] = useState(false);

  const resolveAccessToken = useCallback(async () => {
    if (typeof getAccessTokenFromHook === "function") {
      const token = await getAccessTokenFromHook();
      if (token) return token;
    }

    if (typeof getAccessTokenFallback === "function") {
      const token = await getAccessTokenFallback();
      if (token) return token;
    }

    return "";
  }, [getAccessTokenFromHook]);

  // Fetch conversations history
  const getChatAuthHeaders = useCallback(async (asJson = true) => {
    const token = await resolveAccessToken();
    const headers = asJson ? { "Content-Type": "application/json" } : {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [resolveAccessToken]);

  const cancelDraftUploads = useCallback(() => {
    for (const upload of draftUploads.current.values()) upload.abort();
    draftUploads.current.clear();
  }, []);

  useEffect(() => cancelDraftUploads, [cancelDraftUploads]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const rawUntil = window.sessionStorage.getItem(SIDEBAR_SMOOTH_STORAGE_KEY);
    const until = Number(rawUntil || 0);
    if (!Number.isFinite(until) || until <= Date.now()) {
      window.sessionStorage.removeItem(SIDEBAR_SMOOTH_STORAGE_KEY);
      return undefined;
    }

    setKeepSidebarExpanded(true);
    const remainingMs = Math.max(0, until - Date.now());
    const timerId = window.setTimeout(() => {
      setKeepSidebarExpanded(false);
      window.sessionStorage.removeItem(SIDEBAR_SMOOTH_STORAGE_KEY);
    }, remainingMs);

    return () => window.clearTimeout(timerId);
  }, []);

  const smoothSidebarDuringNavigation = useCallback(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 768px)").matches) return;

    const until = Date.now() + SIDEBAR_SMOOTH_DURATION_MS;
    window.sessionStorage.setItem(SIDEBAR_SMOOTH_STORAGE_KEY, String(until));
    setKeepSidebarExpanded(true);
  }, []);

  // Robust JSON parser: handles malformed responses with prefixes or HTML
  const safeParseJson = async (response) => {
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch (err) {
      // try to strip common anti-XSSI prefix like ")]}'," or any leading non-json chars
      const cleaned = text.replace(/^[^\[\{]*/u, "");
      try {
        return JSON.parse(cleaned);
      } catch (err2) {
        console.error("safeParseJson: failed to parse JSON", err2, "original body:", text.slice(0, 1000));
        // return a wrapper so callers can gracefully handle missing fields
        return { _raw: text };
      }
    }
  };

  const fetchConversations = useCallback(async () => {
    if (!user?.id) return;
    setHistoryLoading(true);
    try {
      const response = await fetch(`${apiUrl}/conversations?limit=20`, {
        headers: await getChatAuthHeaders()
      });
      const data = await safeParseJson(response);
      const conversationList = data.data?.data || data.data || [];
      setConversations(conversationList);
    } catch (error) {
      console.error("Fetch history error:", error);
    } finally {
      setHistoryLoading(false);
    }
  }, [user?.id, getChatAuthHeaders]);

  // Load a specific conversation
  const loadConversation = async (id) => {
    if (loading || sendingChat.current) return;
    if (chatImagesEnabled) resetChatDraft();
    setLoading(true);
    setConversationId(id);
    try {
      const response = await fetch(`${apiUrl}/chat-history?conversation_id=${id}`, {
        headers: await getChatAuthHeaders()
      });
      const data = await safeParseJson(response);

      // API returns messages from oldest to newest, so render directly in order
      const historyList = data.data?.data || data.data?.conversations || [];
      const formattedMessages = historyList.flatMap(m => ([
        { id: m.id + "_u", role: "user", content: m.query, attachments: m.attachments },
        { id: m.id + "_a", role: "assistant", content: m.answer || QUOTA_ERROR_MSG }
      ]));

      setMessages(formattedMessages.length > 0 ? formattedMessages : [
        { id: 1, role: "assistant", content: "Hi, I'm NEM AI. How can I help you today?" }
      ]);
    } catch (error) {
      console.error("Load conversation error:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch history on user load
  useEffect(() => {
    if (user?.id) fetchConversations();
  }, [user?.id, fetchConversations]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const fetchUserProfile = async () => {
    setProfileLoading(true);
    try {
      const token = await resolveAccessToken();
      if (!token) {
        throw new Error("Missing access token for profile request");
      }
      const response = await fetch(`${customerApiUrl}/api/v1/users`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        cache: "no-store" // บังคับไม่ให้จำข้อมูลเก่า ขอข้อมูลใหม่สุดจาก Server เสมอ
      });
      if (response.ok) {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const data = await response.json();
          setProfileData(data.data || data);
        } else {
          console.error("Expected JSON but received:", contentType);
          setProfileData({ id: "-", email: "API returned HTML (Check URL or Proxy)" });
        }
      } else {
        console.error("Failed to fetch user profile", response.status);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    } finally {
      setProfileLoading(false);
    }
  };

  // Fetch Master Data for PHD
  const fetchMasterData = async () => {
    setMasterDataLoading(true);
    try {
      const token = await resolveAccessToken();
      if (!token) {
        throw new Error("Missing access token for master data request");
      }
      const headers = { Authorization: `Bearer ${token}` };

      const [medRes, drugsRes, allergyCatsRes] = await Promise.all([
        fetch(`${customerApiUrl}/api/v1/master/medical-conditions`, { headers }),
        fetch(`${customerApiUrl}/api/v1/master/drugs`, { headers }),
        fetch(`${customerApiUrl}/api/v1/master/allergy-categories`, { headers })
      ]);

      if (medRes.ok) { const d = await medRes.json(); setMedicalConditions(d.data || d || []); }
      if (drugsRes.ok) { const d = await drugsRes.json(); setDrugs(d.data || d || []); }
      if (allergyCatsRes.ok) { const d = await allergyCatsRes.json(); setAllergyCategories(d.data || d || []); }
    } catch (error) {
      console.error("Error fetching master data:", error);
    } finally {
      setMasterDataLoading(false);
    }
  };

  useEffect(() => {
    if (profileData && isPhdPopupOpen) {
      const mc = profileData.medical_conditions || profileData.profile?.medical_conditions || [];
      const dr = profileData.drugs || profileData.profile?.drugs || [];
      const al = profileData.user_allergies || profileData.allergies || profileData.profile?.allergies || [];
      const w = profileData.weight || profileData.profile?.weight || "";
      const h = profileData.height || profileData.profile?.height || "";

      setPhdFormData({
        weight: w ? String(w) : "",
        height: h ? String(h) : "",
        medicalConditionIds: mc.map(mc => String(mc.id)),
        drugIds: dr.map(d => String(d.id)),
        allergyCategoryIds: al.map(a => String(a.allergy_category_id || a.category_id)),
        allergyDetails: al.reduce((acc, a) => ({ ...acc, [a.allergy_category_id || a.category_id]: a.allergy }), {})
      });
    }
  }, [profileData, isPhdPopupOpen]);

  useEffect(() => {
    if (profileData && isProfilePopupOpen) {
      const pName = profileData?.profile?.name || profileData?.name || "";
      let bd = profileData?.birth_date || profileData?.profile?.birth_date || "";

      if (bd.includes("/")) {
        const [day, month, year] = bd.split("/");
        bd = `${year}-${month}-${day}`;
      } else if (bd.includes("T")) {
        bd = bd.split("T")[0];
      }

      setProfileFormData({
        name: String(pName),
        birthDate: String(bd)
      });
    }
  }, [profileData, isProfilePopupOpen]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileFormData((prev) => ({ ...prev, [name]: value }));
  };

  const normalizeToYYYYMMDD = (raw) => {
    const value = String(raw ?? "").trim();
    if (!value) return "";
    if (value.includes("/")) {
      const [day, month, year] = value.split("/");
      if (day && month && year) return `${year}-${month}-${day}`;
    }
    if (value.includes("T")) return value.split("T")[0];
    return value;
  };

  const handleSaveProfile = async () => {
    if (isSavingProfile) return;

    const name = String(profileFormData.name ?? "").trim();
    const birth_date = normalizeToYYYYMMDD(profileFormData.birthDate);

    if (!name || !birth_date) {
      alert("Please provide both Name and Date of Birth.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const token = await resolveAccessToken();
      if (!token) {
        throw new Error("Missing access token for profile update");
      }
      const payload = {
        profile: {
          name,
          birth_date
        }
      };

      const response = await fetch(`${customerApiUrl}/api/v1/users/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setIsProfilePopupOpen(false);
        fetchUserProfile();
      } else {
        console.error("Failed to save profile:", response.status);
        alert("Failed to save profile. Please try again.");
      }
    } catch (error) {
      console.error("Error saving profile:", error);
      alert("An error occurred. Please connect to the internet and try again.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const openPhdPopup = () => {
    setIsPhdPopupOpen(true);
    fetchUserProfile(); // เรียก API GET /api/v1/users ใหม่ทุกครั้งที่เปิดเพื่อให้ได้ข้อมูลล่าสุด
    if (medicalConditions.length === 0) fetchMasterData();
  };

  const handlePhdChange = (e) => {
    const { name, value } = e.target;
    setPhdFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAllergyDetailChange = (categoryId, value) => {
    setPhdFormData(prev => ({ ...prev, allergyDetails: { ...prev.allergyDetails, [categoryId]: value } }));
  };

  const weightNum = Number(phdFormData.weight);
  const heightNum = Number(phdFormData.height);
  const isWeightOutOfBounds = phdFormData.weight !== "" && (weightNum < 2 || weightNum > 300);
  const isHeightOutOfBounds = phdFormData.height !== "" && (heightNum < 30 || heightNum > 300);

  const isPhdValid =
    phdFormData.weight !== "" && !isWeightOutOfBounds &&
    phdFormData.height !== "" && !isHeightOutOfBounds &&
    phdFormData.allergyCategoryIds.every(
      id => phdFormData.allergyDetails[id] && phdFormData.allergyDetails[id].trim() !== ""
    );

  const handleSavePhd = async () => {
    setIsSavingPhd(true);
    try {
      // แปลงรูปแบบวันที่เหมือนใน SetupProfile (เผื่อกรณี API ส่งกลับมามี / หรือ T)
      let formattedBirthDate = profileData?.birth_date || profileData?.profile?.birth_date || "";
      if (formattedBirthDate.includes("/")) {
        const [day, month, year] = formattedBirthDate.split("/");
        formattedBirthDate = `${year}-${month}-${day}`;
      } else if (formattedBirthDate.includes("T")) {
        formattedBirthDate = formattedBirthDate.split("T")[0]; // ตัดเอาเฉพาะ YYYY-MM-DD
      }

      const token = await resolveAccessToken();
      if (!token) {
        throw new Error("Missing access token for PHD update");
      }

      const payload = {
        allergies: phdFormData.allergyCategoryIds.map(id => ({
          allergy: phdFormData.allergyDetails[id] || "",
          category_id: Number(id)
        })),
        drug_ids: phdFormData.drugIds.map(Number),
        medical_condition_ids: phdFormData.medicalConditionIds.map(Number),
        profile: {
          birth_date: formattedBirthDate,
          country_id: Number(profileData?.country_id || profileData?.profile?.country_id || 0),
          gender: profileData?.gender || profileData?.profile?.gender || "",
          height: Number(phdFormData.height),
          name: profileData?.name || profileData?.profile?.name || "-",
          weight: Number(phdFormData.weight)
        }
      };

      console.log("Submit Payload:", payload);

      const response = await fetch(`${customerApiUrl}/api/v1/users/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify(payload)
      });

      if (response.ok) { setIsPhdPopupOpen(false); fetchUserProfile(); }
      else { alert("Failed to save PHD."); }
    } catch (error) {
      console.error(error);
      alert("Error saving PHD.");
    } finally { setIsSavingPhd(false); }
  };

  const toggleProfilePopup = () => {
    const willOpen = !isProfilePopupOpen;
    setIsProfilePopupOpen(willOpen);
    if (willOpen) {
      fetchUserProfile(); // ดึงข้อมูล Profile ใหม่ทุกครั้งเช่นกัน
    }
  };

  const sendMessageToBackend = async (text, { attachmentIds, clientRequestId } = {}) => {
    const response = await fetch(`${apiUrl}/chat-messages`, {
      method: "POST",
      headers: await getChatAuthHeaders(),
      body: JSON.stringify(buildChatMessagePayload({
        apiVersion: CHAT_AI_API_VERSION,
        query: text,
        conversationId,
        attachmentIds,
        clientRequestId
      }))
    });

    const data = await response.json().catch(() => ({}));
    const responseData = data.data || {};

    if (!response.ok) {
      const error = {
        status: response.status,
        message: data.message || data.error || "Unknown error",
        error: data.error || "",
        data: responseData
      };

      if (response.status === 401) {
        await logout();
      }

      throw error;
    }

    if (responseData.answer && isSystemBusyAnswer(responseData.answer)) {
      return {
        answer: SYSTEM_BUSY_MSG,
        conversation_id: responseData.conversation_id || "",
        message_id: responseData.message_id
      };
    }

    if (!chatImagesEnabled && responseData.conversation_id) {
      setConversationId(responseData.conversation_id);
    }

    return {
      answer: responseData.answer || "",
      conversation_id: responseData.conversation_id || "",
      message_id: responseData.message_id
    };
  };

  const isSystemBusyAnswer = (answer) => {
    const normalized = String(answer || "").toLowerCase();
    return SYSTEM_BUSY_PATTERNS.some((pattern) => normalized.includes(pattern));
  };

  const resetChatDraft = () => {
    cancelDraftUploads();
    setInput("");
    setDraftImages([]);
    setChatSendError("");
    draftRequestID.current = null;
  };

  const selectChatImages = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    addChatImages(files);
  };

  const pasteChatImages = (event) => {
    if (!chatImagesEnabled || loading) return;
    const files = Array.from(event.clipboardData?.files || []).filter((file) => file.type.startsWith("image/"));
    if (!files.length) return;
    event.preventDefault();
    addChatImages(files);
  };

  const dropChatImages = (event) => {
    event.preventDefault();
    setIsDraggingImage(false);
    if (loading) return;
    addChatImages(Array.from(event.dataTransfer?.files || []).filter((file) => file.type.startsWith("image/")));
  };

  const addChatImages = (files) => {
    if (!files.length || sendingChat.current) return;
    if (draftImages.length + files.length > MAX_CHAT_IMAGES) {
      setChatSendError("Attach up to 3 images per message.");
      return;
    }
    if (files.some((file) => file.size > MAX_CHAT_IMAGE_BYTES || file.size === 0 || (file.type && !CHAT_IMAGE_TYPES.includes(file.type)))) {
      setChatSendError("Choose a JPEG, PNG, or WebP image up to 4 MiB.");
      return;
    }
    setChatSendError("");
    draftRequestID.current = null;
    const images = files.map((file) => ({ key: crypto.randomUUID(), file }));
    setDraftImages((current) => [...current, ...images]);
    images.forEach(startDraftUpload);
  };

  const removeChatImage = (key) => {
    draftUploads.current.get(key)?.abort();
    draftUploads.current.delete(key);
    draftRequestID.current = null;
    setChatSendError("");
    setDraftImages((current) => current.filter((image) => image.key !== key));
  };

  const uploadChatImage = async (file, signal) => {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${apiUrl}/files/upload`, {
      method: "POST",
      headers: await getChatAuthHeaders(false),
      body: form,
      signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.data?.attachment_id) {
      if (response.status === 401 && !signal.aborted) await logout();
      throw { status: response.status };
    }
    return data.data;
  };

  const startDraftUpload = async ({ key, file }) => {
    const uploads = draftUploads.current;
    uploads.get(key)?.abort();
    const controller = new AbortController();
    uploads.set(key, controller);
    try {
      const attachment = await uploadChatImage(file, controller.signal);
      if (!controller.signal.aborted) {
        setDraftImages((current) => current.map((item) => item.key === key ? { ...item, attachment } : item));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        const uploadError = error?.status === 413 || error?.status === 415 ? "Invalid image" : "Upload failed";
        setDraftImages((current) => current.map((item) => item.key === key ? { ...item, uploadError } : item));
      }
    } finally {
      if (uploads.get(key) === controller) uploads.delete(key);
    }
  };

  const retryDraftUpload = (image) => {
    setDraftImages((current) => current.map((item) => item.key === image.key ? { ...item, uploadError: "" } : item));
    startDraftUpload(image);
  };

  const sendV2Message = async () => {
    const query = input.trim();
    if ((!query && !draftImages.length) || !attachmentsReady || loading || sendingChat.current) return;
    sendingChat.current = true;
    setLoading(true);
    setChatSendError("");

    try {
      draftRequestID.current ||= crypto.randomUUID();
      const clientRequestId = draftRequestID.current;
      const attachments = draftImages.map(({ attachment, file }) => ({ ...attachment, file }));
      const userMessage = { id: `${clientRequestId}_u`, role: "user", content: query, attachments };
      setPendingMessage(userMessage);
      const result = await sendMessageToBackend(query, {
        attachmentIds: attachments.map((attachment) => attachment.attachment_id),
        clientRequestId
      });
      if (result.conversation_id) setConversationId(result.conversation_id);
      setMessages((current) => [
        ...current,
        userMessage,
        { id: `${result.message_id || clientRequestId}_a`, role: "assistant", content: result.answer }
      ]);
      if (!conversationId && result.conversation_id) fetchConversations();
      resetChatDraft();
    } catch (error) {
      const status = error?.status;
      if (status === 410 || (status === 404 && error?.error === "attachment not found")) {
        draftRequestID.current = null;
        const images = draftImages.map(({ key, file }) => ({ key, file }));
        setDraftImages(images);
        images.forEach(startDraftUpload);
        setChatSendError("An attachment expired or was removed. Send again after the images finish uploading.");
      } else if (status === 409) {
        setChatSendError(error?.error === "chat request is already being processed"
          ? "Your message is still being processed. Wait a moment, then try sending again."
          : "This message could not be sent again. Reopen the chat or remove and reattach the image.");
      } else if (status === 429) {
        setChatSendError("You’ve reached today’s chat limit.");
      } else if (status === 401 || status === 403) {
        setChatSendError(AUTH_ERROR_MSG);
      } else {
        setChatSendError("Message could not be sent. Try again.");
      }
    } finally {
      sendingChat.current = false;
      setPendingMessage(null);
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (chatImagesEnabled) return sendV2Message();
    if (!input.trim() || loading) return;

    const userMsg = { id: Date.now(), role: "user", content: input.trim() };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const isNewConversation = !conversationId;
      const { answer, conversation_id } = await sendMessageToBackend(userMsg.content);
      setMessages((m) => [...m, { id: Date.now() + 1, role: "assistant", content: answer }]);

      if (isNewConversation && conversation_id) {
        // อัปเดตประวัติใน UI ทันที (Optimistic Update)
        const newConv = {
          id: conversation_id,
          name: userMsg.content.substring(0, 30) + (userMsg.content.length > 30 ? "..." : "")
        };
        setConversations(prev => [newConv, ...prev]);

        // รอ service ประมวลผลชื่อจริงๆ สักครู่แล้วค่อยดึงประวัติมาทับ
        setTimeout(fetchConversations, 2000);
      }
    } catch (err) {
      let errorMsg = GENERIC_ERROR_MSG;

      const errorStatus = err?.status;
      const errorMessage = String(err?.message || "");
      const errorDetail = String(err?.error || "");
      const errorString = `${errorMessage} ${errorDetail} ${JSON.stringify(err || {})}`.toLowerCase();

      if (
        errorStatus === 429 ||
        errorMessage.includes("daily token limit exceeded") ||
        errorDetail.includes("daily token limit exceeded") ||
        errorString.includes("quota") ||
        errorString.includes("limit exceeded") ||
        errorString.includes("token limit")
      ) {
        errorMsg = QUOTA_ERROR_MSG;
      } else if (errorStatus === 400) {
        errorMsg = VALIDATION_ERROR_MSG;
      } else if (errorStatus === 401) {
        errorMsg = AUTH_ERROR_MSG;
      } else if (errorStatus === 502) {
        errorMsg = UPSTREAM_ERROR_MSG;
      } else if (errorStatus >= 500) {
        errorMsg = GENERIC_ERROR_MSG;
      } else if (errorMessage.includes("Run failed") || errorMessage.includes("PluginInvokeError")) {
        if (errorMessage.includes("429") || errorString.includes("quota") || errorString.includes("limit")) {
          errorMsg = QUOTA_ERROR_MSG;
        }
      }

      setMessages((m) => [...m, { id: Date.now() + 2, role: "assistant", content: errorMsg }]);
    } finally {
      setLoading(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleNewChat = () => {
    if (sendingChat.current) return;
    if (chatImagesEnabled) resetChatDraft();
    setMessages([{ id: 1, role: "assistant", content: "Hi, I'm NEM AI. How can I help you today?" }]);
    setConversationId("");
    setIsSidebarOpen(false);
  };

  const handleOpenPuffDashboard = () => {
    smoothSidebarDuringNavigation();
    setIsSidebarOpen(false);
    navigate("/dashboard");
  };

  const handleOpenChatView = () => {
    smoothSidebarDuringNavigation();
    setIsSidebarOpen(false);
    navigate("/");
  };

  const handleOpenReferrals = () => {
    smoothSidebarDuringNavigation();
    setIsSidebarOpen(false);
    navigate("/referrals");
  };

  const handleOpenQuests = () => {
    smoothSidebarDuringNavigation();
    setIsSidebarOpen(false);
    navigate("/quests");
  };

  const handleConversationClick = (id) => {
    if (id === conversationId) return;
    loadConversation(id);
    setIsSidebarOpen(false);
  };

  const handleDeleteConversation = (id, event) => {
    event?.stopPropagation();
    const targetConversation = conversations.find((conv) => conv.id === id) || { id, name: "Untitled Chat" };
    setDeleteTargetConversation(targetConversation);
  };

  const closeDeleteConfirm = () => {
    if (isDeletingConversation) return;
    setDeleteTargetConversation(null);
  };

  const confirmDeleteConversation = async () => {
    if (!deleteTargetConversation?.id || isDeletingConversation || sendingChat.current) return;

    setIsDeletingConversation(true);
    try {
      const response = await fetch(`${apiUrl}/conversations/${deleteTargetConversation.id}`, {
        method: "DELETE",
        headers: await getChatAuthHeaders()
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || `Failed to delete conversation (${response.status})`);
      }

      const deletedId = deleteTargetConversation.id;
      setConversations((prev) => prev.filter((conv) => conv.id !== deletedId));

      if (deletedId === conversationId) {
        handleNewChat();
      }

      setDeleteTargetConversation(null);
    } catch (error) {
      console.error("Delete conversation error:", error);
      alert("Failed to delete chat history.");
    } finally {
      setIsDeletingConversation(false);
    }
  };

  const displayName =
    profileData?.profile?.name ||
    profileData?.name ||
    user?.name ||
    user?.email?.address ||
    user?.google?.email ||
    "User";

  const displayEmail =
    profileData?.email ||
    user?.email?.address ||
    user?.email ||
    user?.google?.email ||
    "User";

  // เช็คว่าเริ่มแชทหรือยัง (ถ้ามีข้อความมากกว่า 1 หรือกำลังโหลด)
  const isChatStarted = messages.length > 1 || loading;
  const visibleMessages = pendingMessage ? [...messages, pendingMessage] : messages;

  const combinedMcOptions = useMemo(() => {
    const map = new Map();
    const mcData = profileData?.medical_conditions || profileData?.profile?.medical_conditions || [];
    mcData.forEach(c => {
      if (c?.id) map.set(String(c.id), c.name);
    });
    medicalConditions.forEach(c => {
      if (c?.id) map.set(String(c.id), c.name);
    });
    return Array.from(map, ([value, label]) => ({ value, label }));
  }, [profileData, medicalConditions]);

  const combinedDrugOptions = useMemo(() => {
    const map = new Map();
    const drugData = profileData?.drugs || profileData?.profile?.drugs || [];
    drugData.forEach(c => {
      if (c?.id) map.set(String(c.id), c.name);
    });
    drugs.forEach(c => {
      if (c?.id) map.set(String(c.id), c.name);
    });
    return Array.from(map, ([value, label]) => ({ value, label }));
  }, [profileData, drugs]);

  const combinedAllergyOptions = useMemo(() => {
    const map = new Map();
    const allergyData = profileData?.user_allergies || profileData?.allergies || profileData?.profile?.allergies || [];
    allergyData.forEach(a => {
      const catId = a?.allergy_category_id || a?.category_id;
      if (catId) {
        map.set(String(catId), a.category?.name || a.category_name || `Category ${catId}`);
      }
    });
    allergyCategories.forEach(c => {
      if (c?.id) map.set(String(c.id), c.name);
    });
    return Array.from(map, ([value, label]) => ({ value, label }));
  }, [profileData, allergyCategories]);

  // ป้องกันการ Re-render รัวๆ โดยโชว์ Loading จนกว่า Privy จะเตรียมสถานะ User เสร็จ
  if (!ready) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh", backgroundColor: "#f8fafc" }}>
        <svg className="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2187AA" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
        </svg>
      </div>
    );
  }

  return (
    <div className="appchat-layout">
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setIsSidebarOpen(false)}></div>
      )}

      {/* 🔹 Profile Modal (Centered) */}
      {isProfilePopupOpen && (
        <div className="profile-modal-overlay" onClick={() => setIsProfilePopupOpen(false)}>
          <div className="profile-modal" onClick={(e) => e.stopPropagation()}>
            <div className="profile-modal-header">
              <div className="profile-modal-heading">
                <h3>Edit Profile</h3>
                <p className="profile-modal-subtitle">Keep your personal details up to date</p>
              </div>
              <button className="modal-close-btn" onClick={() => setIsProfilePopupOpen(false)} aria-label="Close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="profile-modal-body">
              {profileLoading ? (
                <div className="profile-modal-loading">Loading profile...</div>
              ) : profileData ? (
                <div className="profile-modal-content">
                  <div className="profile-identity">
                    <div className="profile-modal-avatar">
                      {profileData?.email?.charAt(0).toUpperCase() || displayName.charAt(0).toUpperCase() || "U"}
                    </div>
                    <div className="profile-identity-text">
                      <span className="profile-identity-name">
                        {String(profileFormData.name ?? "").trim() || displayName}
                      </span>
                      <span className="profile-identity-email">{profileData?.email || "-"}</span>
                    </div>
                  </div>

                  <section className="profile-section">
                    <h4 className="profile-section-title">Personal information</h4>

                    <div className="profile-field">
                      <label className="profile-field-label" htmlFor="profile-name-input">
                        Name <span className="profile-field-required">*</span>
                      </label>
                      <input
                        id="profile-name-input"
                        className="profile-field-input"
                        type="text"
                        name="name"
                        placeholder="Your full name"
                        value={profileFormData.name}
                        onChange={handleProfileChange}
                      />
                    </div>

                    <div className="profile-field">
                      <span className="profile-field-label">
                        Date of birth <span className="profile-field-required">*</span>
                      </span>
                      <ProfileDOBDropdown
                        value={profileFormData.birthDate}
                        onChange={(yyyyMMdd) =>
                          setProfileFormData((prev) => ({ ...prev, birthDate: yyyyMMdd }))
                        }
                      />
                    </div>
                  </section>

                  <section className="profile-section">
                    <h4 className="profile-section-title">Account</h4>

                    <div className="profile-field">
                      <label className="profile-field-label" htmlFor="profile-email-input">Email</label>
                      <div className="profile-field-readonly">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                        <input id="profile-email-input" type="text" value={profileData?.email || "-"} disabled readOnly />
                      </div>
                      <span className="profile-field-hint">Your email is linked to your login and can't be changed.</span>
                    </div>
                  </section>
                </div>
              ) : (
                <div className="profile-modal-error">Could not load profile.</div>
              )}
            </div>

            <div className="profile-modal-footer phd-modal-footer">
              <button
                className="phd-cancel-btn"
                type="button"
                onClick={() => setIsProfilePopupOpen(false)}
                disabled={isSavingProfile}
              >
                Cancel
              </button>
              <button
                className="phd-save-btn"
                type="button"
                onClick={handleSaveProfile}
                disabled={
                  isSavingProfile ||
                  !String(profileFormData.name ?? "").trim() ||
                  !String(profileFormData.birthDate ?? "").trim()
                }
              >
                {isSavingProfile ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🔹 PHD Modal (Centered) */}
      {isPhdPopupOpen && (
        <div className="profile-modal-overlay" onClick={() => setIsPhdPopupOpen(false)}>
          <div className="profile-modal phd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="profile-modal-header">
              <div className="profile-modal-heading">
                <h3>Personal Health Data</h3>
                <p className="profile-modal-subtitle">Helps NEM give answers that fit your health profile</p>
              </div>
              <button className="modal-close-btn" onClick={() => setIsPhdPopupOpen(false)} aria-label="Close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <div className="profile-modal-body phd-modal-body">
              {profileLoading || masterDataLoading ? (
                <div className="profile-modal-loading">Loading data...</div>
              ) : (
                <div className="phd-form">
                  <section className="phd-section">
                    <div className="phd-section-head">
                      <h4 className="phd-section-title">Body measurements</h4>
                      <span className="phd-section-tag required">Required</span>
                    </div>

                    <div className="phd-measure-grid">
                      <div className="phd-field">
                        <label className="phd-field-label" htmlFor="phd-weight">Weight</label>
                        <div className={`phd-unit-input ${isWeightOutOfBounds ? "has-error" : ""}`}>
                          <input id="phd-weight" type="number" inputMode="decimal" name="weight" placeholder="65" value={phdFormData.weight} onChange={handlePhdChange} min="2" max="300" required aria-invalid={isWeightOutOfBounds || undefined} />
                          <span className="phd-unit">kg</span>
                        </div>
                        {isWeightOutOfBounds && <span className="phd-field-error">Valid range: 2 - 300 kg</span>}
                      </div>
                      <div className="phd-field">
                        <label className="phd-field-label" htmlFor="phd-height">Height</label>
                        <div className={`phd-unit-input ${isHeightOutOfBounds ? "has-error" : ""}`}>
                          <input id="phd-height" type="number" inputMode="decimal" name="height" placeholder="170" value={phdFormData.height} onChange={handlePhdChange} min="30" max="300" required aria-invalid={isHeightOutOfBounds || undefined} />
                          <span className="phd-unit">cm</span>
                        </div>
                        {isHeightOutOfBounds && <span className="phd-field-error">Valid range: 30 - 300 cm</span>}
                      </div>
                    </div>
                  </section>

                  <section className="phd-section">
                    <div className="phd-section-head">
                      <h4 className="phd-section-title">Medical history</h4>
                      <span className="phd-section-tag">Optional</span>
                    </div>

                    <div className="phd-field">
                      <div className="phd-field-label-row">
                        <span className="phd-field-icon" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>
                        </span>
                        <span className="phd-field-label">Medical conditions</span>
                      </div>
                      <MultiSelectDropdown
                        name="medicalConditionIds"
                        selectedValues={phdFormData.medicalConditionIds}
                        onChange={handlePhdChange}
                        options={combinedMcOptions}
                        placeholder="Select any conditions you have"
                      />
                    </div>

                    <div className="phd-field">
                      <div className="phd-field-label-row">
                        <span className="phd-field-icon" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"></path><path d="m8.5 8.5 7 7"></path></svg>
                        </span>
                        <span className="phd-field-label">Current medications</span>
                      </div>
                      <MultiSelectDropdown
                        name="drugIds"
                        selectedValues={phdFormData.drugIds}
                        onChange={handlePhdChange}
                        options={combinedDrugOptions}
                        placeholder="Select medications you take"
                      />
                    </div>

                    <div className="phd-field">
                      <div className="phd-field-label-row">
                        <span className="phd-field-icon" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                        </span>
                        <span className="phd-field-label">Allergies</span>
                      </div>
                      <MultiSelectDropdown
                        name="allergyCategoryIds"
                        selectedValues={phdFormData.allergyCategoryIds}
                        onChange={handlePhdChange}
                        options={combinedAllergyOptions}
                        placeholder="Select allergy types"
                      />

                      <AnimatePresence>
                        {phdFormData.allergyCategoryIds.length > 0 && (
                          <motion.div className="allergy-details-container" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                            <p className="allergy-details-hint">Tell us what you&apos;re allergic to in each category</p>
                            {phdFormData.allergyCategoryIds.map(id => {
                              const category = combinedAllergyOptions.find(c => String(c.value) === String(id));
                              return (
                                <div key={id} className="allergy-detail-input">
                                  <label className="allergy-detail-label" htmlFor={`allergy-detail-${id}`}>
                                    {category?.label} <span className="required-asterisk">*</span>
                                  </label>
                                  <input id={`allergy-detail-${id}`} type="text" className="allergy-text-input" placeholder={getAllergyPlaceholder(category?.label)} value={phdFormData.allergyDetails[id] || ""} onChange={(e) => handleAllergyDetailChange(id, e.target.value)} required />
                                </div>
                              );
                            })}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </section>
                </div>
              )}
            </div>
            <div className="profile-modal-footer phd-modal-footer">
              <button className="phd-cancel-btn" onClick={() => setIsPhdPopupOpen(false)}>Cancel</button>
              <button className="phd-save-btn" onClick={handleSavePhd} disabled={isSavingPhd || !isPhdValid}>{isSavingPhd ? "Saving..." : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {deleteTargetConversation && (
        <div className="profile-modal-overlay delete-confirm-overlay" onClick={closeDeleteConfirm}>
          <div className="delete-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="delete-confirm-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18"></path>
                <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"></path>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                <path d="M10 11v6"></path>
                <path d="M14 11v6"></path>
              </svg>
            </div>
            <div className="delete-confirm-content">
              <h3>Delete chat history?</h3>
              <p>
                This will permanently remove{" "}
                <strong>{deleteTargetConversation.name || "Untitled Chat"}</strong>{" "}
                from your history.
              </p>
            </div>
            <div className="delete-confirm-actions">
              <button type="button" className="delete-confirm-cancel" onClick={closeDeleteConfirm} disabled={isDeletingConversation}>
                Cancel
              </button>
              <button type="button" className="delete-confirm-delete" onClick={confirmDeleteConversation} disabled={isDeletingConversation}>
                {isDeletingConversation ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🔹 Sidebar (Gemini Style) */}
      <aside className={`appchat-sidebar ${isSidebarOpen ? "open" : ""} ${keepSidebarExpanded || isProfileMenuOpen ? "keep-expanded" : ""}`}>
        <div className="sidebar-header">
          <div className="brand-info">
            <img src={logo} alt="NEM AI Logo" className="sidebar-logo" />
            <div className="brand-title">NEM AI</div>
          </div>
          <button className="mobile-close-btn" onClick={() => setIsSidebarOpen(false)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <PrimaryNavigation
          hiddenItemIds={["chat"]}
          onNavigate={() => { smoothSidebarDuringNavigation(); setIsSidebarOpen(false); }}
          trailingActions={<button className="new-chat-btn sidebar-nav-btn active" onClick={handleNewChat} aria-label="New Chat"><span className="puff-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg></span><span className="sidebar-text">New Chat</span></button>}
        />

        <div className="sidebar-history">
          <div className="history-label">Recent Chats</div>
          {historyLoading && conversations.length === 0 && <div className="history-status">Loading...</div>}
          {!historyLoading && conversations.length === 0 && <div className="history-status">No history yet</div>}

          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`history-item ${conv.id === conversationId ? "active" : ""}`}
              onClick={() => handleConversationClick(conv.id)}
            >
              <span className="history-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <defs>
                    <linearGradient id="aiGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#5ce1e6" />
                      <stop offset="100%" stopColor="#3092d6" />
                    </linearGradient>
                  </defs>
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M12 6C12 8.2091 13.7909 10 16 10C13.7909 10 12 11.7909 12 14C12 11.7909 10.2091 10 8 10C10.2091 10 12 8.2091 12 6Z" fill="url(#aiGradient)" />
                </svg>
              </span>
              <span className="history-name">{conv.name || "Untitled Chat"}</span>
              <button
                type="button"
                className="history-delete-btn"
                aria-label={`Delete ${conv.name || "Untitled Chat"}`}
                onClick={(e) => handleDeleteConversation(conv.id, e)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18"></path>
                  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"></path>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6"></path>
                  <path d="M14 11v6"></path>
                </svg>
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <AnimatePresence>
            {isProfileMenuOpen && (
              <motion.div
                initial="closed"
                animate="open"
                exit="closed"
                variants={{
                  open: {
                    clipPath: "inset(0% 0% 0% 0% round 8px)",
                    transition: {
                      type: "spring",
                      bounce: 0,
                      duration: 0.5,
                      delayChildren: 0.2,
                      staggerChildren: 0.05
                    }
                  },
                  closed: {
                    clipPath: "inset(90% 50% 10% 50% round 8px)",
                    transition: {
                      type: "spring",
                      bounce: 0,
                      duration: 0.3
                    }
                  }
                }}
                className="profile-menu-popup"
              >
                <motion.div
                  variants={{ open: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }, closed: { opacity: 0, y: 20, transition: { duration: 0.2 } } }}
                  onClick={() => { setIsProfileMenuOpen(false); toggleProfilePopup(); }} className="profile-menu-item">
                  Profile
                </motion.div>
                <motion.div
                  variants={{ open: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }, closed: { opacity: 0, y: 20, transition: { duration: 0.2 } } }}
                  onClick={() => { setIsProfileMenuOpen(false); openPhdPopup(); }} className="profile-menu-item">
                  Personal Health Data (PHD)
                </motion.div>
                <motion.div
                  variants={{ open: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }, closed: { opacity: 0, y: 20, transition: { duration: 0.2 } } }}
                  onClick={() => { setIsProfileMenuOpen(false); logout(); }} className="profile-menu-item logout">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                  Log out
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="user-profile" onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}>
            <div className="user-avatar">{displayName.charAt(0).toUpperCase()}</div>
            <span className="user-name">{displayEmail}</span>
          </div>
        </div>
      </aside>

      {/* 🔹 Main Chat Area */}
      <main className={`appchat-main ${isChatStarted ? "started" : "empty"}`}>
        {/* Mobile Header (Hamburger Menu) */}
        <MobileNavigationHeader onOpen={() => setIsSidebarOpen(true)} />

        <>

          <div className="chat-messages">
            {visibleMessages.map((msg) => (
              <Message key={msg.id} role={msg.role} content={msg.content} displayName={displayName} attachments={msg.attachments} getAuthHeaders={getChatAuthHeaders} />
            ))}

            {loading && (
              <div className="message-row assistant">
                <img src={logo} alt="NEM AI Logo" className="avatar bot-img" />
                <div className="bubble assistant">
                  <div className="typing"><span /><span /><span /></div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {!isChatStarted && (
            <div className="welcome-text">
              <h1>Hello, {displayName.split('@')[0]}</h1>
              <p>How can I help you today?</p>
            </div>
          )}

          <div className="chat-input-container">
            {chatImagesEnabled && !pendingMessage && draftImages.length > 0 && (
              <div className="chat-draft-images">
                {draftImages.map((image) => (
                  <DraftChatImage
                    key={image.key}
                    file={image.file}
                    uploading={!image.attachment && !image.uploadError}
                    uploadError={image.uploadError}
                    onPreview={() => setPreviewFile(image.file)}
                    disabled={loading}
                    onRemove={() => removeChatImage(image.key)}
                    onRetry={() => retryDraftUpload(image)}
                  />
                ))}
              </div>
            )}
            {chatImagesEnabled && chatSendError && <div className="chat-send-error" role="alert">{chatSendError}</div>}
            <div
              className={`input-box${isDraggingImage ? " is-dragging" : ""}`}
              onDragOver={chatImagesEnabled ? (event) => { event.preventDefault(); setIsDraggingImage(true); } : undefined}
              onDragLeave={chatImagesEnabled ? (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setIsDraggingImage(false); } : undefined}
              onDrop={chatImagesEnabled ? dropChatImages : undefined}
            >
              {chatImagesEnabled && (
                <>
                  <input type="file" ref={imageInputRef} accept={CHAT_IMAGE_TYPES.join(",")} multiple hidden onChange={selectChatImages} />
                  <button
                    type="button"
                    className="chat-attach-button"
                    aria-label="Attach images"
                    onClick={() => imageInputRef.current?.click()}
                    disabled={loading || draftImages.length >= MAX_CHAT_IMAGES}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21.4 11.6l-8.7 8.7a5.5 5.5 0 0 1-7.8-7.8l9.4-9.4a3.5 3.5 0 0 1 5 5l-9.5 9.4a1.5 1.5 0 0 1-2.1-2.1l8.7-8.7" />
                    </svg>
                  </button>
                </>
              )}
              <textarea
                ref={chatTextareaRef}
                placeholder="Type your message..."
                value={pendingMessage ? "" : input}
                onChange={(e) => {
                  if (chatImagesEnabled) {
                    draftRequestID.current = null;
                    setChatSendError("");
                  }
                  setInput(e.target.value);
                }}
                onKeyDown={onKeyDown}
                onPaste={pasteChatImages}
                disabled={chatImagesEnabled && loading}
                rows={1}
              />
              <button onClick={handleSend} disabled={loading || !attachmentsReady || (!input.trim() && !(chatImagesEnabled && draftImages.length))}>
                {uploadingImages ? "Uploading…" : "Send"}
              </button>
            </div>
            {chatImagesEnabled && !pendingMessage && !loading && draftImages.length > 0 && attachmentsReady && !input.trim() && (
              <ChatImageSuggestions
                onSelect={(text) => {
                  draftRequestID.current = null;
                  setChatSendError("");
                  setInput(text);
                  chatTextareaRef.current?.focus();
                }}
              />
            )}
            {chatImagesEnabled && <ChatImageLightbox file={previewFile} onClose={closeImagePreview} />}
            <div className="disclaimer">NEM AI can make mistakes. Consider verifying critical information.</div>
          </div>
        </>
      </main>

      <nav className={`appchat-footer-tabbar ${location.pathname === "/referrals" ? "is-referrals" : "is-chat"}`} aria-label="Primary actions">
        <span className="footer-tab-indicator" aria-hidden="true"></span>
        <button
          type="button"
          className="footer-tab-btn active"
          onClick={handleOpenChatView}
          aria-label="Open Chat"
        >
          <span className="puff-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </span>
          <span className="footer-tab-label">Chat</span>
        </button>

        <button
          type="button"
          className="footer-tab-btn"
          onClick={handleOpenPuffDashboard}
          aria-label="Open Puff Dashboard"
        >
          <span className="puff-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
              <rect x="14" y="3" width="7" height="4" rx="1.5"></rect>
              <rect x="14" y="10" width="7" height="11" rx="1.5"></rect>
              <rect x="3" y="13" width="7" height="8" rx="1.5"></rect>
            </svg>
          </span>
          <span className="footer-tab-label">Puff Dashboard</span>
        </button>
        <button type="button" className="footer-tab-btn" onClick={handleOpenReferrals} aria-label="Open Referrals">
          <span className="puff-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
          <span className="footer-tab-label">Referrals</span>
        </button>
      </nav>
    </div>
  );
}

const MultiSelectDropdown = ({ options, selectedValues, onChange, placeholder, name }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const rawFilteredOptions = options.filter(opt => opt.label.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredOptions = rawFilteredOptions.slice(0, 100);

  const toggleSelection = (val) => {
    const newValues = selectedValues.includes(String(val)) ? selectedValues.filter(v => v !== String(val)) : [...selectedValues, String(val)];
    onChange({ target: { name, value: newValues } });
  };

  const removeValue = (e, val) => {
    e.stopPropagation();
    onChange({ target: { name, value: selectedValues.filter(v => v !== String(val)) } });
  };

  const clearAll = (e) => {
    e.stopPropagation();
    onChange({ target: { name, value: [] } });
  };

  const toggleOpen = () => {
    setIsOpen((open) => !open);
    setSearchTerm("");
  };

  const handleHeaderKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleOpen();
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  const handleItemKeyDown = (e, val) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleSelection(val);
    }
  };

  return (
    <div className={`custom-dropdown ${isOpen ? "is-open" : ""}`} ref={dropdownRef}>
      <div
        className={`dropdown-header multi-select-header ${isOpen ? "open" : ""} ${selectedValues.length ? "has-value" : ""}`}
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={toggleOpen}
        onKeyDown={handleHeaderKeyDown}
      >
        <div className="chips-container">
          {selectedValues.length > 0 ? (
            selectedValues.map(val => {
              const opt = options.find(o => o.value === String(val));
              return opt ? (
                <div key={val} className="chip">
                  <span className="chip-label">{opt.label}</span>
                  <button type="button" className="chip-remove" aria-label={`Remove ${opt.label}`} onClick={(e) => removeValue(e, val)}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
                </div>
              ) : null;
            })
          ) : (<span className="placeholder-text">{placeholder}</span>)}
        </div>
        <motion.svg animate={{ rotate: isOpen ? 180 : 0 }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="dropdown-chevron"><polyline points="6 9 12 15 18 9"></polyline></motion.svg>
      </div>
      <AnimatePresence>
        {isOpen && (
          <motion.div className="dropdown-list-container" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: "easeOut" }}>
            <div className="dropdown-search-box">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") setIsOpen(false); }} autoFocus />
            </div>
            <div className="dropdown-list" role="listbox" aria-multiselectable="true">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt) => {
                  const isSelected = selectedValues.includes(String(opt.value));
                  return (
                    <div
                      key={opt.value}
                      className={`dropdown-item ${isSelected ? "selected" : ""}`}
                      role="option"
                      aria-selected={isSelected}
                      tabIndex={0}
                      onClick={() => toggleSelection(opt.value)}
                      onKeyDown={(e) => handleItemKeyDown(e, opt.value)}
                    >
                      <span className="dropdown-checkbox" aria-hidden="true">
                        {isSelected && (<motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></motion.svg>)}
                      </span>
                      <span className="dropdown-item-label">{opt.label}</span>
                    </div>
                  );
                })
              ) : (<div className="dropdown-no-results">No results found</div>)}
            </div>
            {selectedValues.length > 0 && (
              <div className="dropdown-footer">
                <span>{selectedValues.length} selected</span>
                <button type="button" className="dropdown-clear-btn" onClick={clearAll}>Clear</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const getAllergyPlaceholder = (categoryName) => {
  if (!categoryName) return "e.g. Please specify details...";
  const name = categoryName.toLowerCase();
  if (name.includes("food")) return "e.g. Peanuts, Shellfish, Dairy...";
  if (name.includes("respiratory") || name.includes("environmental")) return "e.g. Pollen, Dust mites, Pet dander...";
  if (name.includes("skin") || name.includes("contact")) return "e.g. Latex, Nickel, Poison ivy...";
  if (name.includes("drug")) return "e.g. Penicillin, Aspirin, Ibuprofen...";
  if (name.includes("insect") || name.includes("venom")) return "e.g. Bee stings, Wasp venom...";
  return "e.g. Please specify details...";
};

const Message = memo(function Message({ role, content, displayName, attachments, getAuthHeaders }) {
  const isUser = role === "user";
  const [copied, setCopied] = useState(false);

  const getPlainTextFromMarkdown = (markdown) => {
    const text = String(markdown ?? "");

    // remove fenced code markers (keep content)
    const withoutFences = text.replace(/```[\s\S]*?\n([\s\S]*?)```/g, "$1");

    // links: [text](url) -> text
    const withoutLinks = withoutFences.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1");

    // inline code: `code` -> code
    const withoutInlineCode = withoutLinks.replace(/`([^`]+)`/g, "$1");

    // bold/italic/underline-ish: **x** *x* _x_ -> x
    let plain = withoutInlineCode
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/_([^_]+)_/g, "$1");

    // normalize multiple newlines
    plain = plain.replace(/\n{3,}/g, "\n\n");
    return plain.trim();
  };

  const handleCopy = async () => {
    if (copied) return;

    const textToCopy = getPlainTextFromMarkdown(content);

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = textToCopy;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        textarea.style.top = "-9999px";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch (e) {
      console.error("Copy message failed:", e);
    }
  };

  return (
    <div className={`message-row ${isUser ? "user" : "assistant"}`}>
      {!isUser && <img src={logo} alt="NEM AI Logo" className="avatar bot-img" />}
      <div className={`message-content ${isUser ? "user" : "assistant"}`}>
        <div className={`bubble ${isUser ? "user" : "assistant"}`}>
          {isUser ? (
            <>
              {!!attachments?.length && (
                <div className="chat-message-images">
                  {attachments.map((image) => image.file ? (
                    <LocalChatImage key={image.attachment_id} file={image.file} className="chat-message-image" />
                  ) : (
                    <ChatImage key={image.attachment_id} id={image.attachment_id} apiUrl={apiUrl} getAuthHeaders={getAuthHeaders} />
                  ))}
                </div>
              )}
              {content && <div className="user-plain-text">{String(content)}</div>}
            </>
          ) : (
            <ReactMarkdown
              rehypePlugins={[rehypeRaw, rehypeChatReplyFormatting, rehypeDisclaimerClass]}
              remarkPlugins={[remarkGfm]}
            >
              {content?.replace(/\n{3,}/g, "\n\n")}
            </ReactMarkdown>
          )}
        </div>

        {!isUser && (
          <button
            type="button"
            className={`copy-message-btn ${copied ? "copied" : ""}`}
            onClick={handleCopy}
            aria-label={copied ? "Copied bot reply" : "Copy bot reply"}
          >
            <svg
              className="copy-icon"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
            >
              {!copied ? (
                <>
                  <rect
                    x="8"
                    y="8"
                    width="10"
                    height="10"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <rect
                    x="5"
                    y="5"
                    width="10"
                    height="10"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </>
              ) : (
                <path
                  d="M20 6L9 17l-5-5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>

            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        )}
      </div>
      {isUser && <div className="avatar user">{displayName?.charAt(0).toUpperCase() || "U"}</div>}
    </div>
  );
});

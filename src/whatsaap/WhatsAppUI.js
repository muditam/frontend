// src/whatsapp/WhatsAppUI.jsx
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Box,
  Stack,
  TextField,
  IconButton,
  Typography,
  Avatar,
  Paper,
  CircularProgress,
  Divider,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  InputAdornment,
  Chip,
  Autocomplete,
  Menu,
  MenuItem,
  Tooltip,
  Snackbar,
  Alert,
  Popover,
  Drawer,
  Link,
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import SendIcon from "@mui/icons-material/Send";
import SearchIcon from "@mui/icons-material/Search";
import FilterListIcon from "@mui/icons-material/FilterList";
import AddIcon from "@mui/icons-material/Add";
import RefreshIcon from "@mui/icons-material/Refresh";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import ViewListIcon from "@mui/icons-material/ViewList";
import InsertEmoticonIcon from "@mui/icons-material/InsertEmoticon";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import DoneIcon from "@mui/icons-material/Done";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import StarIcon from "@mui/icons-material/Star";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import ReplyIcon from "@mui/icons-material/Reply";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PushPinIcon from "@mui/icons-material/PushPin";
import CloseIcon from "@mui/icons-material/Close";
import NotesIcon from "@mui/icons-material/Notes";
import HistoryIcon from "@mui/icons-material/History";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import PaymentsIcon from "@mui/icons-material/Payments";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import { io } from "socket.io-client";
import WhatsAppCartDrawer from "../pages/retention/WhatsAppCartDrawer";
 
const DEFAULT_API_BASE =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://localhost:5001"
    : "https://muditamleads-14f32a10d7f7.herokuapp.com";
const API_BASE = String(process.env.REACT_APP_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, "");
const NOTIF_SOUND_URL =
  "https://cdn.shopify.com/s/files/1/0734/7155/7942/files/new-notification-014-363678.mp3?v=1769002522";
const CONVERSATION_PAGE_SIZE = 50;

const CHAT_STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "pending_reply", label: "Pending Reply" },
  { value: "waiting_for_customer", label: "Waiting for Customer" },
  { value: "follow_up", label: "Follow-up" },
  { value: "order_issue", label: "Order Issue" },
  { value: "escalated", label: "Escalated" },
  { value: "resolved", label: "Resolved" },
];

const CHAT_STATUS_LABELS = CHAT_STATUS_OPTIONS.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});
const TICKET_CATEGORIES = {
  confirmation: [
    { value: "order_confirmation", label: "Order confirmation" },
    { value: "customer_unreachable", label: "Customer unreachable" },
    { value: "cancellation_request", label: "Cancellation request" },
  ],
  pre: [
    { value: "delayed", label: "Delayed delivery" },
    { value: "fake_remark", label: "Incorrect delivery remark" },
    { value: "pincode_reachability", label: "Address or pincode issue" },
    { value: "delivery_complaint", label: "Delivery complaint" },
    { value: "other", label: "Other pre-delivery issue" },
  ],
  post: [
    { value: "refund_request", label: "Refund request" },
    { value: "return_request", label: "Return request" },
    { value: "incomplete_order", label: "Incomplete order" },
    { value: "wrong_order", label: "Wrong order" },
    { value: "doctor_escalation", label: "Product or health concern" },
    { value: "other", label: "Other post-delivery issue" },
  ],
};
const MESSAGE_PAGE_SIZE = 15;
const TRACKING_CUTOFF_DATE = new Date("2026-03-06T00:00:00");

function isCopyableTextMessage(message = {}) {
  const text = String(message?.text || "").trim();
  const hasMedia = Boolean(
    String(message?.media?.id || "").trim() ||
    String(message?.media?.url || "").trim() ||
    String(message?.mediaUrl || "").trim() ||
    String(message?.mediaId || "").trim() ||
    String(message?.templateMeta?.headerMedia?.id || "").trim() ||
    String(message?.templateMeta?.headerMedia?.url || "").trim()
  );
  return Boolean(text) && !hasMedia;
}

function leadingMessageUrl(text = "") {
  const trimmed = String(text || "").trim();
  const match = trimmed.match(/^(https?:\/\/[^\s]+|www\.[^\s]+)/i);
  if (!match) return "";
  const url = match[1];
  return /^www\./i.test(url) ? `https://${url}` : url;
}

async function copyTextToClipboard(text = "") {
  const value = String(text || "");
  if (!value.trim()) return false;
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return true;
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  return copied;
}

const LIGHT = {
  appBg: "#f7f8fa",
  sidebarBg: "#ffffff",
  sidebarHeaderBg: "#f0f2f5",
  panelBg: "#efeae2",
  panelHeaderBg: "#f0f2f5",
  searchBg: "#f6f7f9",
  activeRowBg: "#e9f2ff",
  hoverRowBg: "#f7faff",
  border: "#dde3ea",
  text: "#111827",
  subtext: "#667085",
  muted: "#98a2b3",
  outgoingBubble: "#dcf8c6",
  incomingBubble: "#ffffff",
  unreadIncomingBubble: "#f5fbf2",
  unreadOutgoingBubble: "#d6f5bd",
  composerBg: "#f0f2f5",
  inputBg: "#ffffff",
  chipBg: "#e8f5e9",
};

/* ─── Helpers (unchanged) ─────────────────────────────────────────────────── */
function digitsOnly(v = "") { return String(v || "").replace(/\D/g, ""); }
function phone10(v = "") { const p = digitsOnly(v); return p.length >= 10 ? p.slice(-10) : p; }
function roomForPhone10(p10) { return `wa:${String(p10 || "").slice(-10)}`; }
function buildTempId(prefix = "tmp") { return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; }
function normalizeToWa(toAny = "") { const d = digitsOnly(toAny); if (!d) return ""; if (d.length === 10) return `91${d}`; return d; }
function customerPhoneFromMsg(msg) {
  const dir = String(msg?.direction || "").toUpperCase();
  if (dir === "OUTBOUND") return msg?.to || "";
  if (dir === "INBOUND") return msg?.from || "";
  return msg?.phone || msg?.to || msg?.from || "";
}
function sameCustomer(msg, p10) { return phone10(customerPhoneFromMsg(msg)) === p10; }
function mergeConversationLists(existing = [], incoming = []) {
  const byPhone = new Map();
  for (const chat of [...(existing || []), ...(incoming || [])]) {
    const key = phone10(chat?.phone) || String(chat?._id || "");
    if (!key) continue;
    const current = byPhone.get(key);
    if (!current) {
      byPhone.set(key, chat);
      continue;
    }
    const currentTime = new Date(current?.lastMessageAt || 0).getTime() || 0;
    const candidateTime = new Date(chat?.lastMessageAt || 0).getTime() || 0;
    if (candidateTime > currentTime) {
      byPhone.delete(key);
      byPhone.set(key, { ...current, ...chat });
    } else {
      byPhone.set(key, { ...chat, ...current });
    }
  }
  return Array.from(byPhone.values());
}

function useDebouncedValue(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include", cache: "no-store", ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) { const msg = data?.message || data?.error || `Request failed: ${res.status}`; const err = new Error(msg); err.status = res.status; err.data = data; throw err; }
  return data;
}

async function apiForm(path, formData) {
  const res = await fetch(`${API_BASE}${path}`, { method: "POST", credentials: "include", body: formData });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) { const msg = data?.message || `Request failed: ${res.status}`; const err = new Error(msg); err.status = res.status; err.data = data; throw err; }
  return data;
}

function formatTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function formatLastActive(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}
function formatOrderDate(ts) {
  if (!ts) return "N/A";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleString([], { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function formatMoney(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "₹0";
  return num.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
}
function isOrderBeforeTrackingCutoff(orderDate) {
  if (!orderDate) return false;
  const parsedDate = new Date(orderDate);
  if (Number.isNaN(parsedDate.getTime())) return false;
  return parsedDate < TRACKING_CUTOFF_DATE;
}
function getTrackingLink(order = {}) {
  const trackingNumber = String(order?.trackingNumber || order?.tracking_number || "").trim();
  if (!trackingNumber) return "";

  if (isOrderBeforeTrackingCutoff(order?.created_at || order?.order_date)) {
    return `https://track.shipway.com/t/${encodeURIComponent(trackingNumber)}`;
  }

  if (/^\d+$/.test(trackingNumber) && trackingNumber.length > 13) {
    return `https://www.delhivery.com/track-v2/package/${encodeURIComponent(trackingNumber)}`;
  }

  if (/^[A-Za-z0-9]+$/.test(trackingNumber) && /[A-Za-z]/.test(trackingNumber)) {
    return `https://www.dtdc.com/track-your-shipment/?awb=${encodeURIComponent(trackingNumber)}`;
  }

  return `https://www.bluedart.com/web/guest/trackdartresultthirdparty?trackFor=0&&trackNo=${encodeURIComponent(trackingNumber)}`;
}
function nameInitials(name = "") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return (parts[0][0] || "?").toUpperCase();
  return `${(parts[0][0] || "").toUpperCase()}${(parts[parts.length - 1][0] || "").toUpperCase()}`;
}
function chatDisplayName(chat) { return chat?.displayName || phone10(chat?.phone); }
function assignedToText(chat) { return chat?.assignedToLabel || ""; }
function extractApiErrorMessage(err, fallback = "Request failed") {
  const data = err?.data || {};
  return (
    data?.message ||
    data?.providerError?.errors?.[0]?.message ||
    data?.providerError?.message ||
    data?.providerError?.error ||
    data?.error ||
    err?.message ||
    fallback
  );
}
function statusChipProps(statusRaw) {
  const s = String(statusRaw || "").toUpperCase();
  if (s.includes("APPROV")) return { label: "APPROVED", sx: { bgcolor: "#e7fbf2", color: "#1b7f4b", fontWeight: 700 } };
  if (s.includes("REJECT")) return { label: "REJECTED", sx: { bgcolor: "#ffeceb", color: "#b42318", fontWeight: 700 } };
  if (s.includes("PEND") || s.includes("SUBMIT") || s.includes("REVIEW")) return { label: "PENDING", sx: { bgcolor: "#fff3dc", color: "#a15c07", fontWeight: 700 } };
  return { label: s || "UNKNOWN", sx: { bgcolor: "#f4f6f8", color: "#344054", fontWeight: 700 } };
}

function templateComponents(tpl) { return Array.isArray(tpl?.components) ? tpl.components : []; }
function isUtilityTemplate(t) { return String(t?.category || "").toUpperCase() === "UTILITY"; }
function isApprovedTemplate(t) { return String(t?.status || "").toUpperCase().includes("APPROV"); }
function pickBodyTextFromTemplate(tpl) {
  if (!tpl) return "";
  if (tpl.body) return String(tpl.body || "");
  if (tpl.bodyText) return String(tpl.bodyText || "");
  if (tpl.text) return String(tpl.text || "");
  const comps = templateComponents(tpl);
  const body = comps.find((c) => String(c?.type || "").toUpperCase() === "BODY");
  return String(body?.text || "");
}
function extractVarIndexes(bodyText = "") {
  const text = String(bodyText || "");
  const set = new Set();
  for (const m of text.matchAll(/{{\s*(\d+)\s*}}/g)) { const n = Number(m[1] || 0); if (n > 0) set.add(n); }
  return Array.from(set).sort((a, b) => a - b);
}
function applyVarsToBody(bodyText = "", varsMap = {}) {
  let out = String(bodyText || "");
  for (const [k, v] of Object.entries(varsMap)) {
    const idx = Number(k); if (!idx) continue;
    out = out.replace(new RegExp(`{{\\s*${idx}\\s*}}`, "g"), String(v ?? "") || `{{${idx}}}`);
  }
  return out;
}
function getHeaderMediaFormat(tpl) {
  if (!tpl) return "";
  const comps = templateComponents(tpl);
  const header = comps.find((c) => String(c?.type || "").toUpperCase() === "HEADER");
  const format = String(header?.format || "").toUpperCase();
  return ["IMAGE", "VIDEO", "DOCUMENT"].includes(format) ? format : "";
}
function parseTemplateJsonStruct(tpl) {
  const candidates = [
    tpl?.jsonstruct,
    tpl?.template?.jsonstruct,
    tpl?.data?.jsonstruct,
    tpl?.raw360?.jsonstruct,
    tpl?.raw360?.template?.jsonstruct,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (typeof candidate === "object") return candidate;
    if (typeof candidate !== "string") continue;
    try {
      return JSON.parse(candidate);
    } catch {}
  }

  return null;
}
function dedupeTemplateButtons(buttons = []) {
  const seen = new Set();
  return buttons.filter((button) => {
    const key = [
      button?.type,
      button?.text,
      button?.url,
      button?.phoneNumber,
      button?.payload,
    ]
      .map((value) => String(value || "").trim().toLowerCase())
      .join("|");
    if (!key.replace(/\|/g, "") || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function extractTemplateButtons(tpl) {
  const directButtons = Array.isArray(tpl?.templateMeta?.buttons)
    ? tpl.templateMeta.buttons
    : Array.isArray(tpl?.buttons)
    ? tpl.buttons
    : null;

  if (directButtons?.length) {
    return dedupeTemplateButtons(directButtons
      .map((button) => ({
        type: String(button?.type || "").trim().toUpperCase(),
        text: String(button?.text || button?.title || button?.label || "").trim(),
        url: String(button?.url || button?.href || "").trim(),
        phoneNumber: String(button?.phoneNumber || button?.phone_number || "").trim(),
        payload: String(button?.payload || button?.id || "").trim(),
      }))
      .filter((button) => button.type || button.text || button.url || button.phoneNumber || button.payload));
  }

  const buttonItems = [];
  templateComponents(tpl).forEach((component) => {
    const type = String(component?.type || "").trim().toUpperCase();
    if (type !== "BUTTONS" && type !== "BUTTON") return;
    if (Array.isArray(component?.buttons) && component.buttons.length) {
      buttonItems.push(...component.buttons);
      return;
    }
    buttonItems.push(component);
  });

  const jsonStruct = parseTemplateJsonStruct(tpl);
  const jsonButtons = Array.isArray(jsonStruct?.buttons)
    ? jsonStruct.buttons
    : Array.isArray(jsonStruct?.buttons?.buttons)
    ? jsonStruct.buttons.buttons
    : [];

  if (jsonButtons.length) {
    buttonItems.push(...jsonButtons);
  }

  return dedupeTemplateButtons(buttonItems
    .map((button) => ({
      type: String(button?.type || button?.sub_type || button?.buttonType || "").trim().toUpperCase(),
      text: String(button?.text || button?.title || button?.label || "").trim(),
      url: String(button?.url || button?.href || "").trim(),
      phoneNumber: String(button?.phoneNumber || button?.phone_number || button?.phone || button?.value || "").trim(),
      payload: String(button?.payload || button?.id || button?.value || "").trim(),
    }))
    .filter((button) => button.type || button.text || button.url || button.phoneNumber || button.payload));
}
function extractDynamicUrlButtons(tpl) {
  return extractTemplateButtons(tpl).filter((button) =>
    button.type === "URL" && /{{\s*\d+\s*}}/.test(button.url)
  );
}
function acceptForHeaderFormat(fmt) {
  const f = String(fmt || "").toUpperCase();
  if (f === "IMAGE") return "image/*";
  if (f === "VIDEO") return "video/*";
  if (f === "DOCUMENT") return ".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,application/pdf";
  return "*/*";
}

function msgKey(m) {
  return m?.waId || m?._id || m?.id ||
    `${m?.direction || "X"}_${m?.timestamp || m?.createdAt || ""}_${m?.text || ""}_${m?.media?.url || ""}_${m?.type || ""}`;
}
function messageIdentity(m) {
  const waId = String(m?.waId || "").trim();
  if (waId) return `wa:${waId}`;
  const id = String(m?._id || m?.id || "").trim();
  if (id && !id.startsWith("tmp_")) return `id:${id}`;
  const dir = String(m?.direction || "").toUpperCase();
  const from = phone10(m?.from || "");
  const to = phone10(m?.to || "");
  const phone = phone10(customerPhoneFromMsg(m) || "");
  const text = String(m?.text || "").trim().toLowerCase();
  const type = String(m?.type || "text").toLowerCase();
  const mediaId = String(m?.media?.id || "").trim();
  const mediaUrl = String(m?.media?.url || "").trim();
  const tsRaw = m?.timestamp || m?.createdAt || "";
  const tsMs = new Date(tsRaw || 0).getTime();
  const tsBucket = Number.isFinite(tsMs) && tsMs > 0 ? Math.floor(tsMs / 1000) : String(tsRaw || "");
  return `sig:${dir}|${from}|${to}|${phone}|${type}|${text}|${mediaId}|${mediaUrl}|${tsBucket}`;
}
function isLikelySameMessage(a, b) {
  const aWa = String(a?.waId || "").trim();
  const bWa = String(b?.waId || "").trim();
  if (aWa && bWa && aWa === bWa) return true;
  const aId = String(a?._id || a?.id || "").trim();
  const bId = String(b?._id || b?.id || "").trim();
  if (aId && bId && !aId.startsWith("tmp_") && !bId.startsWith("tmp_") && aId === bId) return true;

  const aDir = String(a?.direction || "").toUpperCase();
  const bDir = String(b?.direction || "").toUpperCase();
  if (aDir !== bDir) return false;
  const aType = String(a?.type || "text").toLowerCase();
  const bType = String(b?.type || "text").toLowerCase();
  if (aType !== bType) return false;
  if (aType === "text" || aType === "template") {
    if (String(a?.text || "").trim() !== String(b?.text || "").trim()) return false;
  }

  const aPhone = phone10(customerPhoneFromMsg(a) || "");
  const bPhone = phone10(customerPhoneFromMsg(b) || "");
  if (!aPhone || !bPhone || aPhone !== bPhone) return false;

  const aMediaId = String(a?.media?.id || "").trim();
  const bMediaId = String(b?.media?.id || "").trim();
  if (aMediaId && bMediaId && aMediaId !== bMediaId) return false;

  const aIsTemp = String(a?._id || "").startsWith("tmp_");
  const bIsTemp = String(b?._id || "").startsWith("tmp_");
  const aTs = new Date(a?.timestamp || a?.createdAt || 0).getTime();
  const bTs = new Date(b?.timestamp || b?.createdAt || 0).getTime();
  if (!aTs || !bTs) return aIsTemp || bIsTemp;
  const delta = Math.abs(aTs - bTs);
  if (aIsTemp || bIsTemp) return delta <= 120000;
  return delta <= 2000;
}
function normalizeStatus(s) {
  const v = String(s || "").toLowerCase().trim();
  if (!v) return v;
  if (["read", "seen"].includes(v) || v.includes("read") || v.includes("seen")) return "read";
  if (
    ["delivered", "deliver", "received"].includes(v) ||
    v.includes("deliver") ||
    v.includes("receive")
  ) return "delivered";
  if (["sent"].includes(v) || v.includes("sent") || v.includes("submit") || v.includes("queue") || v.includes("accept")) return "sent";
  if (["failed", "error"].includes(v) || v.includes("fail") || v.includes("error") || v.includes("reject") || v.includes("undeliver")) return "failed";
  return v;
}
function statusRank(status) {
  const st = normalizeStatus(status);
  if (st === "failed") return 99;
  if (st === "read") return 3;
  if (st === "delivered") return 2;
  if (st === "sent") return 1;
  return 0;
}

function MessageTicks({ status }) {
  const st = normalizeStatus(status);
  if (st === "read") return <DoneAllIcon sx={{ fontSize: 15, ml: 0.5, color: "#53bdeb" }} />;
  if (st === "delivered") return <DoneAllIcon sx={{ fontSize: 15, ml: 0.5, color: "rgba(0,0,0,0.4)" }} />;
  if (st === "sent") return <DoneIcon sx={{ fontSize: 15, ml: 0.5, color: "rgba(0,0,0,0.4)" }} />;
  if (st === "failed") return <Typography component="span" sx={{ fontSize: 12, color: "#e74c3c", ml: 0.5, fontWeight: 900 }}>!</Typography>;
  return null;
}

function UnreadBadge({ count }) {
  const n = Number(count || 0);
  if (!n) return null;
  return (
    <Box sx={{
      minWidth: 20, height: 20, px: 0.75, borderRadius: 999,
      bgcolor: "#22c55e", color: "#fff",
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      fontSize: 11, fontWeight: 700, lineHeight: 1, flexShrink: 0,
    }}>
      {n > 99 ? "99+" : n}
    </Box>
  );
}

function mediaIdFromMsg(m) { return m?.media?.id || m?.mediaId || m?.templateMeta?.headerMedia?.id || ""; }
function hasMessageMedia(m = {}) {
  return [m?.media?.id, m?.media?.url, m?.mediaId, m?.mediaUrl,
    m?.templateMeta?.headerMedia?.id, m?.templateMeta?.headerMedia?.url]
    .some((value) => Boolean(String(value || "").trim()));
}
function messageBodyText(m = {}) {
  return [m?.text, m?.caption].map((value) => String(value || "").trim()).find(Boolean) || "";
}
function messageBodyFallback(m = {}) {
  const type = String(m?.type || "").trim().toLowerCase();
  const labels = {
    image: "Photo attachment unavailable",
    sticker: "Sticker attachment unavailable",
    video: "Video attachment unavailable",
    audio: "Audio attachment unavailable",
    voice: "Voice message unavailable",
    document: "Document attachment unavailable",
    location: "Location shared",
    contacts: "Contact shared",
    contact: "Contact shared",
    interactive: "Interactive message",
    reaction: "Reaction",
    button: "Button response",
  };
  return labels[type] || (type && type !== "text" ? `Message (${type})` : "Message content unavailable");
}
function mediaUrlFromMsg(m) {
  const directUrl = m?.media?.url || m?.mediaUrl || m?.templateMeta?.headerMedia?.url || "";
  if (directUrl) return directUrl;
  const legacyUrlId = m?.media?.id || m?.mediaId || m?.templateMeta?.headerMedia?.id || "";
  return /^https?:\/\//i.test(String(legacyUrlId || "").trim()) ? legacyUrlId : "";
}
function mediaMimeFromMsg(m) {
  const tplFmt = m?.templateMeta?.headerMedia?.format;
  let guessedMime = "";
  if (tplFmt === "DOCUMENT") guessedMime = "application/pdf";
  if (tplFmt === "IMAGE") guessedMime = "image/jpeg";
  if (tplFmt === "VIDEO") guessedMime = "video/mp4";
  return m?.media?.mime || m?.mime || guessedMime || "";
}
function mediaFilenameFromMsg(m) {
  const candidates = [
    m?.templateMeta?.headerMedia?.filename,
    m?.media?.filename,
    m?.filename,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);
  const specific = candidates.find((v) => v.toLowerCase() !== "attachment");
  return specific || candidates[0] || "attachment";
}
function searchableMessageText(m = {}) {
  return [
    m?.text,
    m?.caption,
    m?.replyTo?.text,
    m?.media?.filename,
    m?.filename,
    m?.templateMeta?.name,
    m?.type,
  ].filter(Boolean).join(" ").toLowerCase();
}
function replyMessageId(m) { return String(m?._id || m?.id || "").trim(); }
function replySenderLabel(reply = {}, customerLabel = "") {
  const dir = String(reply?.direction || "").toUpperCase();
  if (dir === "OUTBOUND") return "You";
  if (dir === "INBOUND") return String(customerLabel || "").trim() || "Customer";
  return "Message";
}
function replyPreviewText(source = {}) {
  const text = messageBodyText(source);
  if (text) return text.length > 160 ? `${text.slice(0, 157)}...` : text;
  const type = String(source?.type || "").toLowerCase();
  if (type === "image") return "Photo";
  if (type === "video") return "Video";
  if (type === "audio" || type === "voice") return "Audio";
  if (type === "template") return "Template message";
  if (type === "document") return source?.media?.filename || "Document";
  if (source?.media?.filename) return source.media.filename;
  return "Message";
}
function buildReplyPayload(message = null, customerLabel = "") {
  if (!message) return null;
  const dir = String(message?.direction || "").trim().toUpperCase();
  return {
    messageId: replyMessageId(message),
    waId: String(message?.waId || "").trim(),
    text: replyPreviewText(message),
    type: String(message?.type || "text").trim(),
    direction: dir,
    from: String(message?.from || "").trim(),
    to: String(message?.to || "").trim(),
    senderLabel: dir === "INBOUND" ? String(customerLabel || "").trim() : "",
  };
}
function hasReplyContext(reply = null) {
  if (!reply) return false;
  return Boolean(
    String(reply?.messageId || "").trim() ||
    String(reply?.waId || "").trim() ||
    String(reply?.text || "").trim() ||
    String(reply?.type || "").trim()
  );
}

function hasPinnedMessage(pin = null) {
  return Boolean(String(pin?.messageId || pin?.waId || pin?.text || "").trim());
}
function pinnedMessagePreview(pin = null) {
  const text = String(pin?.text || "").trim();
  if (text) return text.length > 120 ? `${text.slice(0, 117)}...` : text;
  const type = String(pin?.type || "").toLowerCase();
  if (type === "image") return "Photo";
  if (type === "video") return "Video";
  if (type === "audio" || type === "voice") return "Audio";
  if (type === "template") return "Template message";
  if (type === "document") return "Document";
  return "Pinned message";
}
function pinnedMatchesMessage(pin = null, msg = null) {
  const pinnedWaId = String(pin?.waId || "").trim();
  const msgWaId = String(msg?.waId || "").trim();
  if (pinnedWaId && msgWaId && pinnedWaId === msgWaId) return true;
  const pinnedId = String(pin?.messageId || "").trim();
  const msgId = String(msg?._id || msg?.id || "").trim();
  return Boolean(pinnedId && msgId && pinnedId === msgId);
}

function ReplyQuote({ reply, compact = false, onClear, customerLabel = "" }) {
  if (!hasReplyContext(reply)) return null;
  return (
    <Box
      sx={{
        borderLeft: "3px solid #22c55e",
        bgcolor: "rgba(15, 23, 42, 0.06)",
        borderRadius: 1.5,
        px: compact ? 1 : 1.25,
        py: compact ? 0.55 : 0.75,
        mb: compact ? 0.75 : 1,
        display: "flex",
        alignItems: "flex-start",
        gap: 1,
        minWidth: 0,
      }}
    >
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontSize: compact ? 11 : 12, color: "#128C7E", fontWeight: 800, lineHeight: 1.2 }}>
          {replySenderLabel(reply, reply?.senderLabel || customerLabel)}
        </Typography>
        <Typography
          sx={{
            fontSize: compact ? 11.5 : 12.5,
            color: LIGHT.subtext,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            mt: 0.25,
          }}
        >
          {replyPreviewText(reply)}
        </Typography>
      </Box>
      {onClear && (
        <IconButton size="small" onClick={onClear} sx={{ p: 0.25, color: LIGHT.subtext, flexShrink: 0 }}>
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      )}
    </Box>
  );
}
function detectMediaKind({ url = "", mime = "", fallbackType = "" }) {
  const u = String(url || ""), m = String(mime || "").toLowerCase(), t = String(fallbackType || "").toLowerCase();
  if (m.startsWith("image/") || /\.(png|jpg|jpeg|webp|gif)$/i.test(u) || t === "image" || t === "sticker") return "image";
  if (m.startsWith("video/") || /\.(mp4|webm|mov|mkv)$/i.test(u) || t === "video") return "video";
  if (m.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|opus)$/i.test(u) || t === "audio" || t === "voice") return "audio";
  if (m === "application/pdf" || /\.pdf$/i.test(u) || t === "pdf" || t === "document") return "pdf";
  return "file";
}
function absolutizeMaybe(url = "") {
  const u = String(url || "").trim();
  if (!u) return "";
  if (u.startsWith("blob:")) return u;
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("/")) return `${API_BASE}${u}`;
  return u;
}
function resolveBestMediaUrl(msg) { return absolutizeMaybe(mediaUrlFromMsg(msg)); }
function mergeServerMessageWithOptimistic(serverMsg, tempMsg) {
  if (!serverMsg || !tempMsg) return serverMsg;
  const serverHasMediaUrl = Boolean(resolveBestMediaUrl(serverMsg));
  const tempHasMediaUrl = Boolean(resolveBestMediaUrl(tempMsg));
  const isTemplate = String(serverMsg?.type || "").toLowerCase() === "template";
  if (!isTemplate) return serverMsg;
  const mergedHeaderMedia = { ...(tempMsg?.templateMeta?.headerMedia || {}), ...(serverMsg?.templateMeta?.headerMedia || {}) };
  if ((!serverHasMediaUrl || !mergedHeaderMedia.url) && tempHasMediaUrl && tempMsg?.media?.url) mergedHeaderMedia.url = tempMsg.media.url;
  if (!mergedHeaderMedia.mime && tempMsg?.media?.mime) mergedHeaderMedia.mime = tempMsg.media.mime;
  if (!mergedHeaderMedia.filename && tempMsg?.media?.filename) mergedHeaderMedia.filename = tempMsg.media.filename;
  const mergedButtons = Array.isArray(serverMsg?.templateMeta?.buttons) && serverMsg.templateMeta.buttons.length
    ? serverMsg.templateMeta.buttons
    : Array.isArray(tempMsg?.templateMeta?.buttons)
    ? tempMsg.templateMeta.buttons
    : [];
  return {
    ...serverMsg,
    media: serverMsg?.media?.url ? serverMsg.media : tempMsg.media,
    templateMeta: {
      ...(tempMsg?.templateMeta || {}),
      ...(serverMsg?.templateMeta || {}),
      ...(mergedButtons.length ? { buttons: mergedButtons } : {}),
      headerMedia: Object.keys(mergedHeaderMedia).length ? mergedHeaderMedia : undefined,
    },
  };
}

function MessageMedia({ msg, isNearBottomRef, bottomRef, onPreview }) {
  const mediaId = mediaIdFromMsg(msg);
  const mime = mediaMimeFromMsg(msg);
  const filename = mediaFilenameFromMsg(msg);
  const resolvedUrl = resolveBestMediaUrl(msg);
  const fallbackType = msg?.templateMeta?.headerMedia?.format || msg?.type;
  const kind = detectMediaKind({ url: resolvedUrl, mime, fallbackType });
  const [audioBlobUrl, setAudioBlobUrl] = useState("");

  useEffect(() => {
    let cancelled = false, localBlob = "";
    async function run() {
      if (kind !== "audio" || !resolvedUrl) return;
      if (!resolvedUrl.startsWith(API_BASE)) return;
      try {
        const res = await fetch(resolvedUrl, { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const blob = await res.blob();
        localBlob = URL.createObjectURL(blob);
        if (cancelled) { try { URL.revokeObjectURL(localBlob); } catch {} return; }
        setAudioBlobUrl(localBlob);
      } catch {}
    }
    run();
    return () => { cancelled = true; if (localBlob) { try { URL.revokeObjectURL(localBlob); } catch {} } };
  }, [kind, resolvedUrl, mediaId]);

  if (!resolvedUrl) {
    if (mediaId) return <Box sx={{ mt: 0.75 }}><Typography fontSize={12} color="text.secondary">Media available but URL missing.</Typography></Box>;
    return null;
  }

  if (kind === "image") {
    return (
      <Box sx={{ mt: 0.5, borderRadius: 2, overflow: "hidden" }}>
        <Box component="img" src={resolvedUrl} alt={filename || "attachment"} loading="lazy"
          sx={{ width: 240, maxWidth: "100%", display: "block", cursor: "pointer", transition: "opacity 0.2s", "&:hover": { opacity: 0.9 } }}
          onLoad={() => { if (isNearBottomRef?.current) bottomRef?.current?.scrollIntoView({ behavior: "auto" }); }}
          onClick={() => onPreview?.({ kind: "image", url: resolvedUrl, mime, filename })} />
      </Box>
    );
  }
  if (kind === "video") {
    return (
      <Box sx={{ mt: 0.5, borderRadius: 2, overflow: "hidden" }}>
        <Box component="video" controls playsInline preload="metadata"
          sx={{ width: 280, maxWidth: "100%", display: "block", backgroundColor: "#000", cursor: "pointer" }}
          onClick={() => onPreview?.({ kind: "video", url: resolvedUrl, mime, filename })}
          onLoadedMetadata={() => { if (isNearBottomRef?.current) bottomRef?.current?.scrollIntoView({ behavior: "auto" }); }}>
          <source src={resolvedUrl} type={mime || undefined} />
        </Box>
      </Box>
    );
  }
  if (kind === "audio") {
    const src = audioBlobUrl || resolvedUrl;
    return (
      <Box sx={{ mt: 0.75 }}>
        <Box component="audio" controls preload="metadata" sx={{ width: 260, maxWidth: "100%" }}>
          <source src={src} type={mime || undefined} />
        </Box>
      </Box>
    );
  }
  if (kind === "pdf") {
    return (
      <Box sx={{ mt: 0.75, display: "flex", alignItems: "center", gap: 1, bgcolor: "rgba(15, 23, 42, 0.05)", borderRadius: 2, px: 1.5, py: 1 }}>
        <Box sx={{ fontSize: 22 }}>📄</Box>
        <Button size="small" onClick={() => window.open(resolvedUrl, "_blank", "noopener,noreferrer")} sx={{ textTransform: "none", p: 0, minWidth: 0, color: "inherit", fontWeight: 600, fontSize: 13 }}>
          {filename || "Open PDF"}
        </Button>
      </Box>
    );
  }
  return (
    <Box sx={{ mt: 0.75, display: "flex", alignItems: "center", gap: 1, bgcolor: "rgba(15, 23, 42, 0.05)", borderRadius: 2, px: 1.5, py: 1 }}>
      <Box sx={{ fontSize: 22 }}>📎</Box>
      <Button size="small" onClick={() => window.open(resolvedUrl, "_blank", "noopener,noreferrer")} sx={{ textTransform: "none", p: 0, minWidth: 0, color: "inherit", fontWeight: 600, fontSize: 13 }}>
        {filename || "Open file"}
      </Button>
    </Box>
  );
}

function TemplateBubble({ msg, onPreview }) {
  const text = messageBodyText(msg);
  const tplName = msg?.templateMeta?.name || "";
  const buttons = extractTemplateButtons(msg);
  const hasMedia = hasMessageMedia(msg);
  return (
    <Box>
      {hasMedia && <MessageMedia msg={msg} isNearBottomRef={{ current: true }} bottomRef={{ current: null }} onPreview={onPreview} />}
      {!!text && <Typography fontSize={14} whiteSpace="pre-wrap" sx={{ mt: hasMedia ? 0.75 : 0, lineHeight: 1.5 }}>{text}</Typography>}
      {!text && !hasMedia && <Typography fontSize={13} color="text.secondary" fontStyle="italic">[Template: {tplName || "unknown"}]</Typography>}
      {!!buttons.length && (
        <Stack spacing={0.75} sx={{ mt: 1 }}>
          {buttons.map((button, index) => {
            const type = String(button?.type || "").toUpperCase();
            const label =
              button?.text ||
              (type === "URL"
                ? button?.url
                : type === "PHONE_NUMBER"
                ? button?.phoneNumber
                : button?.payload) ||
              `Button ${index + 1}`;

            return (
              <Button
                key={`${type || "button"}_${index}_${label}`}
                size="small"
                variant="outlined"
                disabled
                fullWidth
                sx={{
                  justifyContent: "flex-start",
                  textTransform: "none",
                  borderRadius: 2,
                  color: "#128C7E",
                  borderColor: "rgba(18,140,126,0.22)",
                  bgcolor: "rgba(37,211,102,0.06)",
                  "&.Mui-disabled": {
                    color: "#128C7E",
                    borderColor: "rgba(18,140,126,0.18)",
                  },
                }}
              >
                {label}
              </Button>
            );
          })}
        </Stack>
      )}
      <Box sx={{ mt: 0.75 }}>
        <Chip size="small" label={tplName ? `⚡ ${tplName}` : "⚡ Template"}
          sx={{ fontSize: 10, height: 18, bgcolor: "rgba(37,211,102,0.12)", color: "#128C7E", fontWeight: 600, border: "1px solid rgba(37,211,102,0.25)" }} />
      </Box>
    </Box>
  );
}

/* ─── Avatar colors ─────────────────────────────────────────────────────── */
const AVATAR_COLORS = [
  "#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7",
  "#DDA0DD", "#98D8C8", "#F7DC6F", "#BB8FCE", "#85C1E9",
];
function avatarColor(name = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function WaAvatar({ name = "", size = 40 }) {
  const color = avatarColor(name);
  const initials = nameInitials(name);
  return (
    <Avatar sx={{
      width: size, height: size,
      bgcolor: color, color: "#fff",
      fontSize: size > 36 ? 16 : 13,
      fontWeight: 700,
      fontFamily: "'Segoe UI', sans-serif",
    }}>
      {initials}
    </Avatar>
  );
}

/* ─── Date separator ─────────────────────────────────────────────────────── */
function DateSeparator({ date }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", my: 1.5 }}>
      <Box sx={{ bgcolor: "rgba(225,245,254,0.92)", px: 2, py: 0.4, borderRadius: 99, boxShadow: "0 1px 2px rgba(0,0,0,0.08)" }}>
        <Typography sx={{ fontSize: 12, color: "#54656F", fontWeight: 500 }}>{date}</Typography>
      </Box>
    </Box>
  );
}

function buildLocalPreviewText(type = "", filename = "") {
  if (type === "image") return "📷 Photo";
  if (type === "video") return "🎥 Video";
  if (type === "audio") return "🎙️ Audio";
  return filename ? `📎 ${filename}` : "📎 Attachment";
}

function ActionPillButton({
  title,
  label,
  icon,
  onClick,
  disabled = false,
  loading = false,
}) {
  return (
    <Tooltip title={title}>
      <span>
        <Button
          size="small"
          onClick={onClick}
          disabled={disabled}
          startIcon={
            loading ? (
              <CircularProgress size={15} sx={{ color: "#22c55e" }} />
            ) : (
              icon
            )
          }
          sx={{
            textTransform: "none",
            borderRadius: 99,
            px: 1.25,
            py: 0.55,
            minWidth: 0,
            color: LIGHT.subtext,
            fontSize: 12,
            fontWeight: 600,
            bgcolor: "transparent",
            border: `1px solid ${LIGHT.border}`,
            "&:hover": {
              color: LIGHT.text,
              bgcolor: "rgba(0,0,0,0.04)",
              borderColor: "#cfd8e3",
            },
            "&.Mui-disabled": {
              color: "#9aa6b2",
              borderColor: "#e5e7eb",
            },
          }}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );
}

const StableAutocompletePaper = React.forwardRef(function StableAutocompletePaper(props, ref) {
  return (
    <Paper
      {...props}
      ref={ref}
      sx={{
        bgcolor: LIGHT.inputBg,
        borderRadius: 2,
        border: `1px solid ${LIGHT.border}`,
        color: LIGHT.text,
        ...(props?.sx || {}),
      }}
    />
  );
});

export default function WhatsAppUI() {
  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [input, setInput] = useState("");
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMoreChats, setLoadingMoreChats] = useState(false);
  const [hasMoreChats, setHasMoreChats] = useState(false);
  const [conversationCursor, setConversationCursor] = useState("");
  const [serverChatCounts, setServerChatCounts] = useState({ all: 0, unread: 0, favourite: 0 });
  const [serverAgentOptions, setServerAgentOptions] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState("");
  const [chatSortOrder, setChatSortOrder] = useState("desc");
  const [chatDateFilter, setChatDateFilter] = useState("");
  const [sortAnchor, setSortAnchor] = useState(null);
  const [agentFilter, setAgentFilter] = useState("all");
  const [chatStatusFilter, setChatStatusFilter] = useState("all");
  const [updatingChatStatus, setUpdatingChatStatus] = useState(false);
  const [chatTab, setChatTab] = useState("all"); // all | unread | favourite
  const [chatError, setChatError] = useState("");
  const [toast, setToast] = useState({ open: false, message: "", severity: "success" });
  const showToast = useCallback((message, severity = "success") => setToast({ open: true, message, severity }), []);
  const hideToast = useCallback(() => setToast((t) => ({ ...t, open: false })), []);
  const [templates, setTemplates] = useState([]);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState("");
  const [newChatLeadChoice, setNewChatLeadChoice] = useState(null);
  const [newChatLeadOptions, setNewChatLeadOptions] = useState([]);
  const [newChatLeadLoading, setNewChatLeadLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [creatingChat, setCreatingChat] = useState(false);
  const [newChatError, setNewChatError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [tplVars, setTplVars] = useState({});
  const [socketStatus, setSocketStatus] = useState("disconnected");
  const bottomRef = useRef(null);
  const conversationListRef = useRef(null);
  const prevLenRef = useRef(0);
  const isNearBottomRef = useRef(true);
  const chatScrollRef = useRef(null);
  const openedCutoffRef = useRef(0);
  const socketRef = useRef(null);
  const joinedRoomsRef = useRef(new Set());
  const refreshTimerRef = useRef(null);
  const pendingReadRef = useRef(new Map());
  const liveInboundSeenRef = useRef(new Map());
  const fallbackFetchForInboundRef = useRef(new Map());
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [oldestCursor, setOldestCursor] = useState("");
  const [favoritePhones, setFavoritePhones] = useState({});
  const [favoritesRevision, setFavoritesRevision] = useState(0);
  const conversationRequestRef = useRef(0);
  const refreshFavoriteConversations = useCallback(() => {
    // Counts are scoped by the server, not the number of locally saved phones.
    // Invalidate pre-migration reads before requesting the updated list/counts.
    conversationRequestRef.current += 1;
    setFavoritesRevision((value) => value + 1);
  }, []);
  const [favoriteSaving, setFavoriteSaving] = useState(false);
  const favoriteSavingRef = useRef(false);
  const favoritesTouchedRef = useRef(false);
  const favoritesInitializedRef = useRef(false);
  const favoriteSyncRef = useRef(Promise.resolve());
  const [cartOpen, setCartOpen] = useState(false);
  const [notesAnchorEl, setNotesAnchorEl] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [notesByPhone, setNotesByPhone] = useState({});
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesError, setNotesError] = useState("");
  const [assignableAgents, setAssignableAgents] = useState([]);
  const [assignableAgentsLoading, setAssignableAgentsLoading] = useState(false);
  const [assigningChat, setAssigningChat] = useState(false);
  const [assignChatValue, setAssignChatValue] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyByPhone, setHistoryByPhone] = useState({});
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [expandedHistoryOrders, setExpandedHistoryOrders] = useState({});
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketError, setTicketError] = useState("");
  const [ticketResult, setTicketResult] = useState(null);
  const [ticketForm, setTicketForm] = useState({ orderSourceId: "", type: "pre", category: "delayed", priority: "medium", summary: "" });
  const [quickAnchor, setQuickAnchor] = useState(null);
  const [tplAnchor, setTplAnchor] = useState(null);
  const [emojiAnchor, setEmojiAnchor] = useState(null);
  const [messageMenuAnchor, setMessageMenuAnchor] = useState(null);
  const [messageMenuMsg, setMessageMenuMsg] = useState(null);
  const [pinningMessage, setPinningMessage] = useState(false);
  const [pinnedHighlightKey, setPinnedHighlightKey] = useState("");
  const fileRef = useRef(null);
  const [fileUploading, setFileUploading] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [retryingMessageIds, setRetryingMessageIds] = useState(() => new Set());
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState("");
  const [messageSearchIndex, setMessageSearchIndex] = useState(0);
  const messageSearchRefs = useRef(new Map());
  const [tplComposeOpen, setTplComposeOpen] = useState(false);
  const [activeTplForSend, setActiveTplForSend] = useState(null);
  const [tplSendVars, setTplSendVars] = useState({});
  const [tplButtonVars, setTplButtonVars] = useState({});
  const [tplSending, setTplSending] = useState(false);
  const [tplHeaderFormat, setTplHeaderFormat] = useState("");
  const [tplHeaderFile, setTplHeaderFile] = useState(null);
  const [helpWriteLoading, setHelpWriteLoading] = useState(false);
  const [rephraseOpen, setRephraseOpen] = useState(false);
  const [rephraseStyle, setRephraseStyle] = useState("professional");
  const [rephraseLoading, setRephraseLoading] = useState(false);
  const [newHeaderFormat, setNewHeaderFormat] = useState("");
  const [newHeaderFile, setNewHeaderFile] = useState(null);
  const [tplMenuSearch, setTplMenuSearch] = useState("");
  const [attachmentPreviewOpen, setAttachmentPreviewOpen] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const notifAudioRef = useRef(null);
  const notifAudioUnlockedRef = useRef(false);
  const notifAudioCtxRef = useRef(null);
  const lastNotifKeyRef = useRef("");

  useEffect(() => { const id = setInterval(() => setNowTick(Date.now()), 1000); return () => clearInterval(id); }, []);

  const playFallbackBeep = useCallback(async () => {
    try {
      if (typeof window === "undefined") return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!notifAudioCtxRef.current) {
        notifAudioCtxRef.current = new AC();
      }
      const ctx = notifAudioCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.04, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {}
  }, []);

  const prepareNotifAudio = useCallback(() => {
    if (notifAudioRef.current) return notifAudioRef.current;
    try {
      const a = new Audio(NOTIF_SOUND_URL);
      a.preload = "auto";
      a.volume = 0.9;
      notifAudioRef.current = a;
      return a;
    } catch {
      return null;
    }
  }, []);

  const unlockNotifAudio = useCallback(async () => {
    if (notifAudioUnlockedRef.current) return;
    const a = prepareNotifAudio();
    try {
      if (a) {
        const prevVol = a.volume;
        a.volume = 0;
        await a.play();
        a.pause();
        a.currentTime = 0;
        a.volume = prevVol;
      }
      if (typeof window !== "undefined") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC && !notifAudioCtxRef.current) notifAudioCtxRef.current = new AC();
        if (notifAudioCtxRef.current?.state === "suspended") {
          await notifAudioCtxRef.current.resume();
        }
      }
      notifAudioUnlockedRef.current = true;
    } catch {}
  }, [prepareNotifAudio]);

  const playNotif = useCallback(async (key = "") => {
    if (key && lastNotifKeyRef.current === key) return;
    lastNotifKeyRef.current = key || "";
    const a = prepareNotifAudio();
    if (!a || !notifAudioUnlockedRef.current) {
      await playFallbackBeep();
      return;
    }
    try {
      a.pause();
      a.currentTime = 0;
      await a.play();
    } catch {
      await playFallbackBeep();
    }
  }, [prepareNotifAudio, playFallbackBeep]);

  useEffect(() => {
    const onInteract = () => { unlockNotifAudio(); };
    document.addEventListener("pointerdown", onInteract, { passive: true });
    document.addEventListener("keydown", onInteract, { passive: true });
    document.addEventListener("touchstart", onInteract, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onInteract);
      document.removeEventListener("keydown", onInteract);
      document.removeEventListener("touchstart", onInteract);
    };
  }, [unlockNotifAudio]);

  const activeDigits = useMemo(() => digitsOnly(activeChat?.phone), [activeChat?.phone]);
  const activeP10 = useMemo(() => phone10(activeChat?.phone), [activeChat?.phone]);
  const activeP10Ref = useRef("");
  useEffect(() => { activeP10Ref.current = activeP10 || ""; }, [activeP10]);

  const sessionUser = useMemo(() => {
    try { const raw = sessionStorage.getItem("user"); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }, []);
  const favoritesStorageKey = useMemo(
    () => `wa:favorites:${String(sessionUser?._id || sessionUser?.id || sessionUser?.email || "anon")}`,
    [sessionUser?._id, sessionUser?.id, sessionUser?.email]
  );
  const sessionRoleNorm = useMemo(
    () => String(sessionUser?.role || "").trim().toLowerCase(),
    [sessionUser?.role]
  );
  const hasTeamRole = Boolean(sessionUser?.hasTeam);
  const isAssistantTeamLeadEffective = useMemo(
    () =>
      sessionRoleNorm === "assistant team lead" ||
      (sessionRoleNorm === "retention agent" && hasTeamRole),
    [sessionRoleNorm, hasTeamRole]
  );
  const canFilterByAgent = useMemo(
    () =>
      sessionRoleNorm === "manager" ||
      sessionRoleNorm === "super admin" ||
      sessionRoleNorm === "super-admin" ||
      sessionRoleNorm === "admin" ||
      sessionRoleNorm === "developer" ||
      sessionRoleNorm === "team leader" ||
      sessionRoleNorm === "team-leader" ||
      isAssistantTeamLeadEffective,
    [sessionRoleNorm, isAssistantTeamLeadEffective]
  );
  const canAssignWhatsAppChat = sessionRoleNorm === "manager";

  const navigate = useNavigate();
  const location = useLocation();
  const urlPhone = useMemo(() => { const p = new URLSearchParams(location.search).get("phone") || ""; return digitsOnly(p); }, [location.search]);
  const urlTemplateName = useMemo(() => new URLSearchParams(location.search).get("template") || "", [location.search]);
  const urlTemplateParams = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return Object.fromEntries([...params.entries()].filter(([key]) => /^templateParam\d+$/.test(key)));
  }, [location.search]);
  const urlTemplateButtonParams = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return Object.fromEntries([...params.entries()].filter(([key]) => /^templateButtonParam\d+$/.test(key)));
  }, [location.search]);
  const lastUrlOpenedRef = useRef("");
  const agentName = useMemo(() => sessionUser?.fullName || "", [sessionUser?.fullName]);
  const getWhatsAppAccessPayload = useCallback(() => {
    const userRole = sessionUser?.role || "";
    const normalizedRole = String(userRole || "").trim().toLowerCase();
    const effectiveHasTeam =
      Boolean(sessionUser?.hasTeam) ||
      normalizedRole === "team leader" ||
      normalizedRole === "team-leader" ||
      normalizedRole === "manager" ||
      normalizedRole === "assistant team lead" ||
      (normalizedRole === "retention agent" && Boolean(sessionUser?.hasTeam));

    return {
      role: userRole,
      userName: sessionUser?.fullName || "",
      userId: sessionUser?._id || sessionUser?.id || "",
      hasTeam: effectiveHasTeam ? "true" : "false",
      chatScope:
        normalizedRole === "manager"
          ? "all"
          : normalizedRole === "team leader" || normalizedRole === "team-leader"
          ? "team"
          : effectiveHasTeam &&
            (normalizedRole === "assistant team lead" ||
              normalizedRole === "retention agent")
          ? "combined"
          : "self",
    };
  }, [
    sessionUser?._id,
    sessionUser?.id,
    sessionUser?.fullName,
    sessionUser?.role,
    sessionUser?.hasTeam,
  ]);

  useEffect(() => {
    let cancelled = false;
    favoritesTouchedRef.current = false;
    favoritesInitializedRef.current = false;

    const readCachedFavorites = () => {
      try {
        const raw = localStorage.getItem(favoritesStorageKey);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        return {};
      }
    };
    const toFavoriteMap = (phones = []) => Object.fromEntries(
      Array.from(new Set(
        (Array.isArray(phones) ? phones : [])
          .slice(0, 1000)
          .map((value) => phone10(value))
          .filter((value) => value.length === 10)
      )).slice(0, 1000).map((value) => [value, true])
    );
    const cached = toFavoriteMap(Object.keys(readCachedFavorites()));
    setFavoritePhones(cached);
    try { localStorage.setItem(favoritesStorageKey, JSON.stringify(cached)); } catch {}

    (async () => {
      try {
        const result = await api("/api/whatsapp/favorites");
        if (cancelled) return;

        let serverPhones = Array.isArray(result?.favoritePhones) ? result.favoritePhones : [];
        if (!result?.initialized) {
          // Re-read storage after the GET: a favourite may have changed while
          // the request was in flight. The endpoint merges instead of replacing.
          let latestCached = {};
          try {
            const raw = localStorage.getItem(favoritesStorageKey);
            const parsed = raw ? JSON.parse(raw) : {};
            latestCached = parsed && typeof parsed === "object" ? parsed : {};
          } catch {}
          const cachedPhones = Object.keys(latestCached).slice(0, 1000).map((value) => phone10(value)).filter((value) => value.length === 10);
          if (cachedPhones.length) {
            favoriteSyncRef.current = favoriteSyncRef.current
              .catch(() => {})
              .then(() => api("/api/whatsapp/favorites/migrate", {
                method: "POST",
                body: JSON.stringify({ favoritePhones: cachedPhones }),
              }));
            const migrated = await favoriteSyncRef.current;
            if (cancelled) return;
            refreshFavoriteConversations();
            serverPhones = Array.isArray(migrated?.favoritePhones) ? migrated.favoritePhones : cachedPhones;
          }
        }

        favoritesInitializedRef.current = true;
        if (cancelled || favoritesTouchedRef.current) return;
        const next = toFavoriteMap(serverPhones);
        setFavoritePhones(next);
        try { localStorage.setItem(favoritesStorageKey, JSON.stringify(next)); } catch {}
      } catch {
        // Keep the browser cache available during a rolling backend deployment.
      }
    })();

    return () => { cancelled = true; };
  }, [favoritesStorageKey, refreshFavoriteConversations]);

  const persistFavorites = useCallback(
    (next) => {
      setFavoritePhones(next);
      try {
        localStorage.setItem(favoritesStorageKey, JSON.stringify(next || {}));
      } catch {}
    },
    [favoritesStorageKey]
  );

  const isFavourite = useCallback(
    (phoneAny = "") => Boolean(favoritePhones[phone10(phoneAny)]),
    [favoritePhones]
  );

  const toggleFavourite = useCallback(
    async (phoneAny = "") => {
      const p10 = phone10(phoneAny);
      if (!p10 || favoriteSavingRef.current) return;
      const favourite = !Boolean(favoritePhones[p10]);
      if (favourite && Object.keys(favoritePhones).length >= 1000) {
        showToast("A maximum of 1,000 favourites is allowed", "error");
        return;
      }
      favoriteSavingRef.current = true;
      setFavoriteSaving(true);
      favoritesTouchedRef.current = true;
      const localFavoritePhones = new Set(Object.keys(favoritePhones).map((value) => phone10(value)).filter(Boolean));
      if (favourite) localFavoritePhones.add(p10);
      else localFavoritePhones.delete(p10);
      try {
        favoriteSyncRef.current = favoriteSyncRef.current
          .catch(() => {})
          .then(async () => {
            if (!favoritesInitializedRef.current) {
              await api("/api/whatsapp/favorites/migrate", {
                method: "POST",
                body: JSON.stringify({ favoritePhones: Array.from(localFavoritePhones) }),
              });
              favoritesInitializedRef.current = true;
            }
            return api(`/api/whatsapp/favorites/${encodeURIComponent(p10)}`, {
              method: "PATCH",
              body: JSON.stringify({ favourite }),
            });
          });
        const saved = await favoriteSyncRef.current;
        const next = Object.fromEntries(
          (Array.isArray(saved?.favoritePhones) ? saved.favoritePhones : [])
            .map((value) => phone10(value)).filter(Boolean).map((value) => [value, true])
        );
        favoritesInitializedRef.current = true;
        persistFavorites(next);
        refreshFavoriteConversations();
      } catch (error) {
        let reconciled = false;
        try {
          const latest = await api("/api/whatsapp/favorites");
          if (latest?.initialized && Array.isArray(latest.favoritePhones)) {
            const next = Object.fromEntries(
              latest.favoritePhones.map((value) => phone10(value)).filter(Boolean).map((value) => [value, true])
            );
            favoritesInitializedRef.current = true;
            persistFavorites(next);
            reconciled = true;
          }
        } catch {}
        refreshFavoriteConversations();
        showToast(error?.status === 409
          ? error.message
          : reconciled
            ? "Favourite sync failed. The saved server state has been restored; please retry."
            : "Favourite could not be synced. Your previous saved state was kept; please retry.", "error");
      } finally {
        favoriteSavingRef.current = false;
        setFavoriteSaving(false);
      }
    },
    [favoritePhones, persistFavorites, refreshFavoriteConversations, showToast]
  );

  const activeConversation = useMemo(() => {
    if (!activeP10) return null;
    return conversations.find((c) => phone10(c.phone) === activeP10) || null;
  }, [activeP10, conversations]);
  const activeIsFavourite = useMemo(
    () => Boolean(activeP10 && isFavourite(activeP10)),
    [activeP10, isFavourite]
  );

  const sessionInfo = useMemo(() => {
    const latestInboundMessage = [...messages].reverse().find(
      (m) => String(m?.direction || "").toUpperCase() === "INBOUND"
    );
    const inboundSource = latestInboundMessage?.timestamp ||
      latestInboundMessage?.createdAt ||
      activeConversation?.lastInboundAt ||
      "";
    const inboundExpiry = inboundSource
      ? new Date(inboundSource).getTime() + 24 * 60 * 60 * 1000
      : 0;
    const storedExpiry = activeConversation?.windowExpiresAt
      ? new Date(activeConversation.windowExpiresAt).getTime()
      : 0;
    const exp = inboundExpiry || storedExpiry;
    if (!exp) return { has: false, expired: false, msLeft: 0, label: "—" };
    const msLeft = exp - nowTick;
    const expired = msLeft <= 0;
    const s = Math.max(0, Math.floor(msLeft / 1000));
    const hh = String(Math.floor(s / 3600)).padStart(2, "0");
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return { has: true, expired, msLeft, label: expired ? "Chat window expired" : `${hh}:${mm}:${ss}` };
  }, [activeConversation?.lastInboundAt, activeConversation?.windowExpiresAt, messages, nowTick]);

  useEffect(() => { if (!activeChat?.phone || !sessionInfo.has) return; setSessionExpired(sessionInfo.expired); }, [activeChat?.phone, sessionInfo.has, sessionInfo.expired]);

  const activeHeaderTitle = useMemo(() => {
    if (!activeP10) return "";
    const name = activeConversation ? chatDisplayName(activeConversation) : activeP10;
    if (!name || name === activeP10) return activeP10 || "—";
    return name;
  }, [activeP10, activeConversation]);
  const activeCustomerReplyLabel = useMemo(() => {
    const name = String(activeHeaderTitle || "").trim();
    return name && name !== "—" ? name : activeP10 || "";
  }, [activeHeaderTitle, activeP10]);

  const loadOrderHistory = useCallback(async (phone = activeP10, { force = false, open = true } = {}) => {
    const p10 = phone10(phone);
    if (!p10) return;
    if (open) setHistoryOpen(true);
    setHistoryError("");
    if (!force && historyByPhone[p10]) return;
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({ phone: p10 });
      const data = await api(`/api/shopify/customerDetails?${params.toString()}`);
      setHistoryByPhone((prev) => ({ ...prev, [p10]: data?.customer || null }));
    } catch (error) {
      setHistoryError(extractApiErrorMessage(error, "Failed to load Shopify order history"));
    } finally {
      setHistoryLoading(false);
    }
  }, [activeP10, historyByPhone]);

  const openTicketDialog = useCallback(async () => {
    setTicketError("");
    setTicketResult(null);
    setTicketForm({ orderSourceId: "", type: "pre", category: "delayed", priority: "medium", summary: "" });
    setTicketDialogOpen(true);
    await loadOrderHistory(activeP10, { open: false });
  }, [activeP10, loadOrderHistory]);

  const submitSupportTicket = useCallback(async () => {
    if (!ticketForm.orderSourceId || !ticketForm.summary.trim()) return;
    setTicketSubmitting(true);
    setTicketError("");
    setTicketResult(null);
    try {
      const result = await api("/api/ticketing-integration/tickets", {
        method: "POST",
        body: JSON.stringify(ticketForm),
      });
      if (result?.duplicate) setTicketResult(result);
      else setTicketDialogOpen(false);
      showToast(result?.duplicate
        ? `Existing ticket ${result?.ticket?.ticketNo || ""} updated with this escalation`
        : `Ticket ${result?.ticket?.ticketNo || "created"} sent to Customer Support`, "success");
    } catch (error) {
      setTicketError(extractApiErrorMessage(error, "Failed to create ticket"));
    } finally {
      setTicketSubmitting(false);
    }
  }, [showToast, ticketForm]);

  const debouncedSearch = useDebouncedValue(search, 250);

  const attachmentPreviewMsg = useMemo(() => {
    if (!pendingAttachment) return null;
    return {
      type: pendingAttachment.type,
      media: {
        url: pendingAttachment.previewUrl || "",
        mime: pendingAttachment.mime || "",
        filename: pendingAttachment.filename || "attachment",
      },
    };
  }, [pendingAttachment]);

  const setDraftFor = useCallback((p10, value) => { if (!p10) return; setDrafts((prev) => ({ ...prev, [p10]: String(value ?? "") })); }, []);
  const clearDraftFor = useCallback((p10) => {
    if (!p10) return;
    setDrafts((prev) => { if (!prev[p10]) return prev; const next = { ...prev }; delete next[p10]; return next; });
  }, []);

  const QUICK_REPLIES = useMemo(() => [
    "Hi! How are you doing today?", "Just checking in for your follow-up 😊",
    "Can I call you in 10 minutes?", "Please share your latest reports if available.",
    "Thank you! I'm here if you need anything.",
  ], []);

  const EMOJIS = useMemo(() => ["😊", "😂", "🙏", "👍", "❤️", "🔥", "😄", "😅", "😇", "🤝", "😎", "🥳", "😢", "😡", "✅", "✨"], []);

  const chatTabCounts = useMemo(
    () => ({
      all: Number(serverChatCounts?.all || 0),
      unread: Number(serverChatCounts?.unread || 0),
      favourite: Number(serverChatCounts?.favourite || 0),
    }),
    [serverChatCounts]
  );

  const filteredConversations = useMemo(() => conversations || [], [conversations]);

  const agentFilterOptions = useMemo(
    () => (Array.isArray(serverAgentOptions) ? serverAgentOptions.slice() : []),
    [serverAgentOptions]
  );

  useEffect(() => {
    if (!canFilterByAgent && agentFilter !== "all") {
      setAgentFilter("all");
    }
  }, [canFilterByAgent, agentFilter]);

  const canShowQuickChat = useMemo(() => phone10(search).length === 10, [search]);

  const sortedConversations = useMemo(() => {
    const list = filteredConversations.slice();
    list.sort((a, b) => {
      const delta = new Date(b?.lastMessageAt || 0) - new Date(a?.lastMessageAt || 0);
      return chatSortOrder === "asc" ? -delta : delta;
    });
    return list;
  }, [chatSortOrder, filteredConversations]);

  const totalUnreadCount = useMemo(
    () => Number(serverChatCounts?.unread || 0),
    [serverChatCounts]
  );

  const upsertConversationFromMessage = useCallback((msg) => {
    const customerPhone = customerPhoneFromMsg(msg);
    const p10 = phone10(customerPhone);
    if (!p10) return;
    const isInbound = String(msg?.direction || "").toUpperCase() === "INBOUND";
    const isActive = activeP10Ref.current && p10 === activeP10Ref.current;
    const nowIso = msg?.timestamp || new Date().toISOString();
    const inboundExpiryIso = isInbound
      ? new Date(new Date(nowIso).getTime() + 24 * 60 * 60 * 1000).toISOString()
      : "";
    const url = resolveBestMediaUrl(msg);
    const mime = mediaMimeFromMsg(msg);
    const kind = detectMediaKind({ url, mime, fallbackType: msg?.type });
    const lastText = url ? (kind === "image" ? "📷 Photo" : kind === "video" ? "🎥 Video" : kind === "audio" ? "🎙️ Audio" : "📎 Attachment") : String(msg?.text || "").slice(0, 200);

    setConversations((prev) => {
      const idx = prev.findIndex((c) => phone10(c.phone) === p10);
      const pending = pendingReadRef.current.get(p10);
      const forceRead = pending && Date.now() - pending.at < 30000;
      if (idx === -1) {
        return [{
          phone: customerPhone,
          displayName: "",
          assignedToLabel: "",
          lastMessageAt: nowIso,
          lastMessageText: lastText,
          lastMessageFromMe: !isInbound,
          unreadCount: isInbound && !isActive && !forceRead ? 1 : 0,
          lastReadAt: isActive || forceRead ? (pending?.iso || nowIso) : null,
          ...(isInbound ? { lastInboundAt: nowIso, windowExpiresAt: inboundExpiryIso } : {}),
          ...(!isInbound ? { lastOutboundAt: nowIso } : {}),
        }, ...prev];
      }
      const next = [...prev];
      const existing = next[idx];
      const newUnread = forceRead ? 0 : isInbound ? isActive ? 0 : Number(existing?.unreadCount || 0) + 1 : Number(existing?.unreadCount || 0);
      next[idx] = {
        ...existing,
        phone: existing?.phone || customerPhone,
        lastMessageAt: nowIso,
        lastMessageText: lastText || existing?.lastMessageText || "",
        lastMessageFromMe: !isInbound,
        unreadCount: newUnread,
        lastReadAt: isActive || forceRead ? (pending?.iso || nowIso) : existing?.lastReadAt,
        ...(isInbound ? { lastInboundAt: nowIso, windowExpiresAt: inboundExpiryIso } : {}),
        ...(!isInbound ? { lastOutboundAt: nowIso } : {}),
      };
      const [item] = next.splice(idx, 1);
      return [item, ...next];
    });
  }, []);

  const refreshConversations = useCallback(async (
    selectPhone = null,
    { silent = false, append = false, cursor = "" } = {}
  ) => {
    const requestId = ++conversationRequestRef.current;
    if (append) {
      setLoadingMoreChats(true);
    } else if (!silent) {
      setLoadingChats(true);
    }

    try {
      const accessPayload = getWhatsAppAccessPayload();
      const params = new URLSearchParams({
        ...accessPayload,
        paginated: "true",
        limit: String(CONVERSATION_PAGE_SIZE),
        includeCounts: "true",
        includeAgentOptions: canFilterByAgent ? "true" : "false",
        tab: chatTab,
        sortOrder: chatSortOrder,
      });
      if (agentFilter && agentFilter !== "all") {
        params.set("assignedTo", agentFilter);
      }
      if (chatStatusFilter && chatStatusFilter !== "all") {
        params.set("chatStatus", chatStatusFilter);
      }
      if (chatDateFilter) {
        const start = new Date(`${chatDateFilter}T00:00:00`);
        const end = new Date(`${chatDateFilter}T23:59:59.999`);
        params.set("dateStart", start.toISOString());
        params.set("dateEnd", end.toISOString());
      }
      const trimmedSearch = String(debouncedSearch || "").trim();
      if (trimmedSearch) {
        params.set("search", trimmedSearch);
      }
      if (cursor) {
        params.set("cursor", cursor);
      }
      const data =
        (await api(
          `/api/whatsapp/conversations?${params.toString()}`
        )) || [];
      if (requestId !== conversationRequestRef.current) return;

      const serverList = Array.isArray(data)
        ? data
        : Array.isArray(data?.items)
        ? data.items
        : [];
      const now = Date.now();

      const list = serverList.map((c) => {
        const p10 = phone10(c.phone);
        const pending = pendingReadRef.current.get(p10);
        if (pending && now - pending.at < 30000) {
          return { ...c, unreadCount: 0, lastReadAt: pending.iso || c.lastReadAt };
        }
        return c;
      });

      setConversations((prev) => mergeConversationLists(append ? prev : [], list));
      setHasMoreChats(Boolean(data?.hasMore));
      setConversationCursor(String(data?.nextCursor || ""));
      if (data?.counts) {
        setServerChatCounts({
          all: Number(data.counts?.all || 0),
          unread: Number(data.counts?.unread || 0),
          favourite: Number(data.counts?.favourite || 0),
        });
      } else if (!append) {
        setServerChatCounts({ all: 0, unread: 0, favourite: 0 });
      }
      if (Array.isArray(data?.agentOptions)) {
        setServerAgentOptions(data.agentOptions);
      } else if (!append && canFilterByAgent) {
        setServerAgentOptions([]);
      }

      if (selectPhone) {
        setActiveChat({ phone: digitsOnly(selectPhone) });
      }
    } catch (e) {
      if (requestId === conversationRequestRef.current && !silent) {
        showToast(e.message || "Failed to load conversations", "error");
      }
    } finally {
      if (requestId === conversationRequestRef.current) {
        setLoadingMoreChats(false);
        if (!silent || !append) setLoadingChats(false);
      }
    }
  }, [
    agentFilter,
    canFilterByAgent,
    chatDateFilter,
    chatStatusFilter,
    chatTab,
    chatSortOrder,
    debouncedSearch,
    getWhatsAppAccessPayload,
    showToast,
  ]);

  const scheduleConversationRefresh = useCallback((delay = 400) => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      refreshConversations(null, { silent: true });
    }, delay);
  }, [refreshConversations]);

  const loadMoreConversations = useCallback(() => {
    if (loadingChats || loadingMoreChats || !hasMoreChats || !conversationCursor) {
      return;
    }
    refreshConversations(null, { silent: true, append: true, cursor: conversationCursor });
  }, [conversationCursor, hasMoreChats, loadingChats, loadingMoreChats, refreshConversations]);

  const handleConversationListScroll = useCallback((event) => {
    const el = event?.currentTarget;
    if (!el || loadingChats || loadingMoreChats || !hasMoreChats || !conversationCursor) {
      return;
    }
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (remaining < 240) {
      loadMoreConversations();
    }
  }, [conversationCursor, hasMoreChats, loadMoreConversations, loadingChats, loadingMoreChats]);

  const mergeUniqueMessages = useCallback((seed = [], server = []) => {
    const source = [...(Array.isArray(seed) ? seed : []), ...(Array.isArray(server) ? server : [])];
    const list = [];

    for (const item of source) {
      const idx = list.findIndex((m) => isLikelySameMessage(m, item));
      if (idx === -1) {
        list.push(item);
        continue;
      }

      const prev = list[idx];
      const prevIsTemp = String(prev?._id || "").startsWith("tmp_");
      const nextIsTemp = String(item?._id || "").startsWith("tmp_");
      const prevRank = statusRank(prev?.status);
      const nextRank = statusRank(item?.status);

      if (prevIsTemp && !nextIsTemp) {
        list[idx] = mergeServerMessageWithOptimistic(item, prev);
        continue;
      }
      if (!prevIsTemp && nextIsTemp) {
        continue;
      }
      if (nextRank >= prevRank) {
        list[idx] = { ...prev, ...item };
      }
    }

    const byIdentity = new Map();
    for (const item of list) {
      const k = messageIdentity(item);
      if (!byIdentity.has(k)) {
        byIdentity.set(k, item);
        continue;
      }
      const prev = byIdentity.get(k);
      if (statusRank(item?.status) >= statusRank(prev?.status)) {
        byIdentity.set(k, { ...prev, ...item });
      }
    }
    const next = Array.from(byIdentity.values());
    next.sort((a, b) => {
      const aTs = new Date(a?.timestamp || a?.createdAt || 0).getTime();
      const bTs = new Date(b?.timestamp || b?.createdAt || 0).getTime();
      return aTs - bTs;
    });

    return next;
  }, []);

  const fetchMessagesPage = useCallback(async (phoneAnyDigits, { before = "", limit = MESSAGE_PAGE_SIZE } = {}) => {
    const q = digitsOnly(phoneAnyDigits);
    if (!q) return { items: [], hasMore: false, nextCursor: "" };
    const params = new URLSearchParams({
      ...getWhatsAppAccessPayload(),
      phone: q,
      limit: String(limit || MESSAGE_PAGE_SIZE),
      pageInfo: "true",
    });
    if (before) params.set("cursor", String(before));
    const data = (await api(`/api/whatsapp/messages?${params.toString()}`)) || [];
    if (Array.isArray(data)) {
      return {
        items: data,
        hasMore: data.length >= (limit || MESSAGE_PAGE_SIZE),
        nextCursor: data[0]?.timestamp || data[0]?.createdAt || "",
      };
    }
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      hasMore: Boolean(data?.hasMore),
      nextCursor: String(data?.nextCursor || ""),
    };
  }, [getWhatsAppAccessPayload]);

  const loadMessagesInitial = useCallback(async (phoneAnyDigits) => {
    const q = digitsOnly(phoneAnyDigits);
    if (!q) return;
    setChatError("");
    setLoadingMessages(true);

    try {
      const page = await fetchMessagesPage(q, { limit: MESSAGE_PAGE_SIZE });
      const serverMessages = page.items;
      setMessages(serverMessages);
      const lastInbound = [...serverMessages].reverse().find(
        (m) => String(m?.direction || "").toUpperCase() === "INBOUND"
      );
      const lastInboundIso = lastInbound?.timestamp || lastInbound?.createdAt || "";
      if (lastInboundIso) {
        const inboundExpiryIso = new Date(
          new Date(lastInboundIso).getTime() + 24 * 60 * 60 * 1000
        ).toISOString();
        const p10 = phone10(q);
        setConversations((prev) => prev.map((c) => (
          phone10(c?.phone) === p10
            ? { ...c, lastInboundAt: lastInboundIso, windowExpiresAt: inboundExpiryIso }
            : c
        )));
      }
      setOldestCursor(page.nextCursor || "");
      setHasMoreOlder(page.hasMore);
    } catch (e) {
      setChatError(e.message || "Failed to load messages");
      setMessages([]);
      setOldestCursor("");
      setHasMoreOlder(false);
    } finally {
      setLoadingMessages(false);
    }
  }, [fetchMessagesPage]);

  const fetchTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const data = await api(`/api/whatsapp/templates`);
      setTemplates(Array.isArray(data) ? data : data?.templates || []);
    } catch { setTemplates([]); }
    finally { setLoadingTemplates(false); }
  }, []);

  const approvedUtilityTemplates = useMemo(() => (Array.isArray(templates) ? templates : []).filter((t) => isUtilityTemplate(t) && isApprovedTemplate(t)), [templates]);

  const filteredApprovedUtilityTemplates = useMemo(() => {
    const q = tplMenuSearch.trim().toLowerCase();
    if (!q) return approvedUtilityTemplates;
    return approvedUtilityTemplates.filter((t) => [t?.name, t?.language, t?.status, pickBodyTextFromTemplate(t)].filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [approvedUtilityTemplates, tplMenuSearch]);

  const markConversationRead = useCallback(async (phoneDigits, { optimisticOnly = false } = {}) => {
    const phone = digitsOnly(phoneDigits);
    const p10 = phone10(phoneDigits);
    if (!p10) return;
    const nowIso = new Date().toISOString();
    pendingReadRef.current.set(p10, { at: Date.now(), iso: nowIso });
    let clearedUnread = 0;
    setConversations((prev) => prev.map((c) => {
      if (phone10(c.phone) !== p10) return c;
      clearedUnread = Number(c?.unreadCount || 0);
      return { ...c, unreadCount: 0, lastReadAt: nowIso };
    }));
    if (clearedUnread > 0) {
      setServerChatCounts((prev) => ({
        ...prev,
        unread: Math.max(0, Number(prev?.unread || 0) - clearedUnread),
      }));
    }
    if (optimisticOnly) return;
    try {
      await api(`/api/whatsapp/conversations/mark-read`, {
        method: "POST",
        body: JSON.stringify({ phone, ...getWhatsAppAccessPayload() }),
      });
    } catch {}
  }, [getWhatsAppAccessPayload]);

  const markConversationUnread = useCallback(async (phoneDigits) => {
    const phone = digitsOnly(phoneDigits);
    const p10 = phone10(phoneDigits);
    if (!p10) return;

    let shouldIncrementUnreadTab = false;
    setConversations((prev) => prev.map((c) => {
      if (phone10(c.phone) !== p10) return c;
      const currentUnread = Number(c?.unreadCount || 0);
      if (currentUnread <= 0) shouldIncrementUnreadTab = true;
      return { ...c, unreadCount: Math.max(1, currentUnread) };
    }));

    if (shouldIncrementUnreadTab) {
      setServerChatCounts((prev) => ({
        ...prev,
        unread: Number(prev?.unread || 0) + 1,
      }));
    }

    try {
      await api(`/api/whatsapp/conversations/mark-unread`, {
        method: "POST",
        body: JSON.stringify({ phone, ...getWhatsAppAccessPayload() }),
      });
    } catch (e) {
      showToast(e.message || "Failed to mark unread", "error");
      refreshConversations(null, { silent: true });
    }
  }, [getWhatsAppAccessPayload, refreshConversations, showToast]);

  useEffect(() => {
    refreshConversations(null, { silent: false });
    return () => { conversationRequestRef.current += 1; };
  }, [favoritesRevision, refreshConversations]);
  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  useEffect(() => {
    const s = io(API_BASE, {
      withCredentials: true,
      auth: { clientType: "WhatsAppUI" },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });

    socketRef.current = s;
    const joinedRoomsSet = joinedRoomsRef.current;

    const onConnect = () => {
      setSocketStatus("connected");
      refreshConversations(null, { silent: true });
    };

    const onDisconnect = () => {
      setSocketStatus("disconnected");
      joinedRoomsSet.clear();
    };

    const onError = () => {
      setSocketStatus("error");
    };

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("connect_error", onError);

    return () => {
      const joinedRooms = Array.from(joinedRoomsSet);
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      try {
        for (const room of joinedRooms) {
          const p10 = room.replace(/^wa:/, "");
          s.emit("wa:leave", { phone10: p10 });
        }
        joinedRoomsSet.clear();

        s.off("connect", onConnect);
        s.off("disconnect", onDisconnect);
        s.off("connect_error", onError);
        s.disconnect();
      } catch {}

      socketRef.current = null;
    };
  }, [refreshConversations]);

  useEffect(() => {
    const s = socketRef.current;
    if (!s?.connected) return;

    const desired = new Set(
      (conversations || []).map((c) => phone10(c?.phone)).filter(Boolean)
    );
    if (activeP10) desired.add(activeP10);

    for (const p10 of desired) {
      const room = roomForPhone10(p10);
      if (!joinedRoomsRef.current.has(room)) {
        s.emit("wa:join", { phone10: p10 });
        joinedRoomsRef.current.add(room);
      }
    }

    for (const room of Array.from(joinedRoomsRef.current)) {
      const p10 = room.replace(/^wa:/, "");
      if (!desired.has(p10)) {
        s.emit("wa:leave", { phone10: p10 });
        joinedRoomsRef.current.delete(room);
      }
    }
  }, [activeP10, conversations, socketStatus]);

  useEffect(() => {
    const s = socketRef.current; if (!s) return;
    const unwrapMessage = (payload) => payload?.message || payload?.msg || payload;
    const resolveP10FromPayload = (payload, msg) => { const p10FromPayload = phone10(payload?.phone10 || payload?.phone || ""); if (p10FromPayload) return p10FromPayload; return phone10(customerPhoneFromMsg(msg)); };

    const onMessage = (payload) => {
      const msg = unwrapMessage(payload); if (!msg) return;
      const p10 = resolveP10FromPayload(payload, msg); if (!p10) return;
      const customerPhone = customerPhoneFromMsg(msg);
      const normalizedMsg = { ...msg, phone: customerPhone || p10 };
      if (String(normalizedMsg?.direction || "").toUpperCase() === "INBOUND") {
        const activeNow = activeP10Ref.current;
        if (!activeNow || activeNow !== p10) {
          playNotif(String(normalizedMsg?.waId || normalizedMsg?._id || `${p10}-${normalizedMsg?.timestamp || Date.now()}`));
        }
      }
      upsertConversationFromMessage(normalizedMsg);
      const activeNow = activeP10Ref.current;
      if (String(normalizedMsg?.direction || "").toUpperCase() === "INBOUND") {
        const inboundTs = new Date(normalizedMsg?.timestamp || normalizedMsg?.createdAt || Date.now()).getTime();
        if (Number.isFinite(inboundTs)) liveInboundSeenRef.current.set(p10, inboundTs);
      }
      if (activeNow && p10 === activeNow) {
        setMessages((prev) => {
          const dir = String(normalizedMsg?.direction || "").toUpperCase();
          if (dir === "OUTBOUND") {
            const serverType = String(normalizedMsg?.type || "").toLowerCase();
            const serverText = String(normalizedMsg?.text || "").trim();
            const tempIndex = prev.findIndex((m) => {
              if (!String(m?._id || "").startsWith("tmp_")) return false;
              if (String(m?.direction || "").toUpperCase() !== "OUTBOUND") return false;
              if (!sameCustomer(m, p10)) return false;
              const tempType = String(m?.type || "").toLowerCase();
              if (serverType === "text") return tempType === "text" && String(m?.text || "").trim() === serverText;
              if (serverType === "template") return tempType === "template";
              if (["image", "video", "audio", "document"].includes(serverType)) return ["image", "video", "audio", "document"].includes(tempType);
              return false;
            });
            if (tempIndex !== -1) {
              const next = [...prev];
              next[tempIndex] = mergeServerMessageWithOptimistic(normalizedMsg, next[tempIndex]);
              return next;
            }
          }
          if (normalizedMsg?.waId && prev.some((m) => String(m?.waId || "") === String(normalizedMsg.waId))) return prev;
          const k = msgKey(normalizedMsg);
          if (prev.some((m) => msgKey(m) === k)) return prev;
          return [...prev, normalizedMsg];
        });
        if (String(normalizedMsg?.direction || "").toUpperCase() === "INBOUND") {
          setSessionExpired(false); setChatError("");
        }
      }
    };

    const onStatus = (payload) => {
      const liveIds = [
        payload?.waId,
        payload?.id,
        payload?.messageId,
        payload?.message_id,
        payload?.providerTransactionId,
        payload?.transactionId,
        payload?.transaction_id,
      ].map((x) => String(x || "").trim()).filter(Boolean);
      const status = normalizeStatus(payload?.status);
      const p10 = phone10(payload?.phone10 || payload?.phone || "");

      if (!liveIds.length || !status) return;

      const activeNow = activeP10Ref.current;
      if (p10 && activeNow && p10 !== activeNow) return;

      setMessages((prev) => {
        const next = prev.map((m) => {
          const messageWaId = String(m?.waId || "").trim();
          const providerTxnId = String(m?.providerTransactionId || "").trim();

          if (liveIds.includes(messageWaId) || liveIds.includes(providerTxnId)) {
            if (status !== "failed" && statusRank(m?.status) > statusRank(status)) return m;
            return { ...m, status };
          }

          return m;
        });
        return next;
      });
    };

    const onConversation = (payload) => {
      const p10 = phone10(payload?.phone10 || payload?.phone || ""); if (!p10) return;
      const patch = payload?.patch ? payload.patch : payload; if (!patch) return;
      if (debouncedSearch || chatTab !== "all" || agentFilter !== "all" || chatStatusFilter !== "all") {
        scheduleConversationRefresh();
      } else {
        let unreadDeltaForCounts = Number(patch?.unreadCountDelta || 0);
        setConversations((prev) => {
          const idx = prev.findIndex((c) => phone10(c.phone) === p10);
          const cleanedPatch = { ...patch };
          delete cleanedPatch.unreadCountDelta;

          if (idx === -1) {
            scheduleConversationRefresh();
            unreadDeltaForCounts = 0;
            return prev;
          }

          const next = [...prev];
          const current = next[idx];
          const prevUnread = Number(current?.unreadCount || 0);
          const hasAbsolute = typeof patch?.unreadCount === "number";
          const nextUnread = hasAbsolute
            ? patch.unreadCount
            : Math.max(0, prevUnread + unreadDeltaForCounts);

          if (hasAbsolute) unreadDeltaForCounts = nextUnread - prevUnread;

          next[idx] = {
            ...current,
            ...cleanedPatch,
            unreadCount: nextUnread,
          };

          const [updated] = next.splice(idx, 1);
          return [updated, ...next];
        });
        if (unreadDeltaForCounts) {
          setServerChatCounts((prev) => ({
            ...prev,
            unread: Math.max(0, Number(prev?.unread || 0) + unreadDeltaForCounts),
          }));
        }
      }
      const activeNow = activeP10Ref.current;
      if (activeNow && p10 === activeNow && (patch?.lastInboundAt || patch?.windowExpiresAt)) { setSessionExpired(false); setChatError(""); }
      if (activeNow && p10 === activeNow && patch?.lastInboundAt) {
        const inboundTs = new Date(patch.lastInboundAt).getTime();
        const seenTs = liveInboundSeenRef.current.get(p10);
        const fetchedTs = fallbackFetchForInboundRef.current.get(p10);
        if (
          Number.isFinite(inboundTs) &&
          ((Number.isFinite(seenTs) && seenTs >= inboundTs) ||
            (Number.isFinite(fetchedTs) && fetchedTs >= inboundTs))
        ) {
          return;
        }
        if (Number.isFinite(inboundTs)) fallbackFetchForInboundRef.current.set(p10, inboundTs);
        fetchMessagesPage(activeNow, { limit: MESSAGE_PAGE_SIZE })
          .then((page) => {
            setMessages((prev) => mergeUniqueMessages(prev, page.items));
          })
          .catch(() => {});
      }
    };

    s.on("wa:message", onMessage); s.on("wa:status", onStatus); s.on("wa:conversation", onConversation);
    return () => { s.off("wa:message", onMessage); s.off("wa:status", onStatus); s.off("wa:conversation", onConversation); };
  }, [agentFilter, chatStatusFilter, chatTab, debouncedSearch, fetchMessagesPage, markConversationRead, mergeUniqueMessages, playNotif, scheduleConversationRefresh, upsertConversationFromMessage]);

  useEffect(() => { if (activeP10) setInput(drafts[activeP10] || ""); else setInput(""); }, [activeP10, drafts]);
  useEffect(() => { setReplyingTo(null); }, [activeP10]);

  useEffect(() => {
    if (!activeDigits) return;

    setSessionExpired(false);
    setChatError("");
    setHasMoreOlder(false);
    setOldestCursor("");
    setLoadingOlder(false);

    setMessages([]);

    openedCutoffRef.current = Date.now();

    loadMessagesInitial(activeDigits).finally(() => {
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "auto" });
      }, 40);
    });
  }, [activeDigits, loadMessagesInitial]);

  useEffect(() => {
    if (!activeDigits) return undefined;
    if (socketStatus === "connected") return undefined;
    const id = setInterval(async () => {
      try {
        const page = await fetchMessagesPage(activeDigits, { limit: MESSAGE_PAGE_SIZE });
        setMessages((prev) => mergeUniqueMessages(prev, page.items));
      } catch {}
    }, 31000);
    return () => clearInterval(id);
  }, [activeDigits, mergeUniqueMessages, fetchMessagesPage, socketStatus]);

  useEffect(() => {
    if (messages.length > prevLenRef.current && isNearBottomRef.current) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
    prevLenRef.current = messages.length;
  }, [messages.length]);

  const loadOlderMessages = useCallback(async () => {
    if (!activeDigits || !oldestCursor || !hasMoreOlder || loadingOlder) return;
    const el = chatScrollRef.current;
    if (!el) return;
    setLoadingOlder(true);
    const previousHeight = el.scrollHeight;
    const previousTop = el.scrollTop;
    try {
      const page = await fetchMessagesPage(activeDigits, {
        before: oldestCursor,
        limit: MESSAGE_PAGE_SIZE,
      });
      const older = page.items;
      if (!older.length) {
        setHasMoreOlder(false);
        return;
      }
      setMessages((prev) => {
        return mergeUniqueMessages(older, prev);
      });
      setOldestCursor(page.nextCursor || "");
      setHasMoreOlder(page.hasMore);
      requestAnimationFrame(() => {
        const nowHeight = el.scrollHeight;
        el.scrollTop = previousTop + (nowHeight - previousHeight);
      });
    } catch {
      // keep previous state on failure
    } finally {
      setLoadingOlder(false);
    }
  }, [activeDigits, oldestCursor, hasMoreOlder, loadingOlder, fetchMessagesPage, mergeUniqueMessages]);

  const onChatScroll = (e) => {
    const el = e.currentTarget;
    chatScrollRef.current = el;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (el.scrollTop <= 24) {
      loadOlderMessages();
    }
  };

  const openChat = useCallback((phone, options = {}) => {
    const p = digitsOnly(phone);
    if (!p) return;

    const nextSearch = options.preserveQuery ? location.search : `?phone=${encodeURIComponent(p)}`;
    if (location.search !== nextSearch) {
      navigate(`/whatsaap/chat${nextSearch}`, { replace: true });
    }

    openedCutoffRef.current = Date.now();
    isNearBottomRef.current = true;
    setActiveChat({ phone: p });
    setSearch("");
    markConversationRead(p, { optimisticOnly: false });
  }, [location.search, markConversationRead, navigate]);

  useEffect(() => {
    const p = digitsOnly(urlPhone); if (!p || lastUrlOpenedRef.current === p) return;
    lastUrlOpenedRef.current = p; openChat(p, { preserveQuery: true });
  }, [openChat, urlPhone]);

  const updateConversationPreviewLocal = useCallback((phoneDigits, lastMessageText) => {
    const nowIso = new Date().toISOString();
    const p10 = phone10(phoneDigits);
    setConversations((prev) => {
      const idx = prev.findIndex((c) => phone10(c.phone) === p10);
      if (idx === -1) return [{ phone: phoneDigits, lastMessageAt: nowIso, lastMessageText: lastMessageText?.slice?.(0, 200) || "", lastMessageFromMe: true, lastOutboundAt: nowIso, unreadCount: 0 }, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], lastMessageAt: nowIso, lastMessageText: lastMessageText?.slice?.(0, 200) || next[idx].lastMessageText || "", lastMessageFromMe: true, lastOutboundAt: nowIso };
      const [item] = next.splice(idx, 1); return [item, ...next];
    });
  }, []);

  const sendText = async () => {
    const to = normalizeToWa(activeChat?.phone);
    const text = input.trim();
    if (!to || !text) return;
    if (templateOnlyMode) {
      setChatError("Only templates allowed. Chat window expired.");
      return;
    }
    const p10 = phone10(to);
    const replyTo = buildReplyPayload(replyingTo, activeCustomerReplyLabel);
    const optimistic = { _id: buildTempId("tmp_text"), direction: "OUTBOUND", type: "text", text, timestamp: new Date().toISOString(), status: "sent", to, phone: to, ...(replyTo ? { replyTo } : {}) };
    setMessages((prev) => [...prev, optimistic]);
    setReplyingTo(null);
    setInput(""); clearDraftFor(p10); updateConversationPreviewLocal(to, text);
    try {
      await api(`/api/whatsapp/send-text`, { method: "POST", body: JSON.stringify({ to, text, replyTo }) });
    }
    catch (e) {
      setMessages((prev) => prev.map((m) => (m?._id === optimistic._id ? { ...m, status: "failed" } : m)));
      setReplyingTo(replyingTo);
      setDraftFor(p10, text);
      if (e.data?.code === "SESSION_EXPIRED") { setSessionExpired(true); setChatError("Only templates allowed. Chat window expired."); }
      else showToast(e.message || "Send failed", "error");
    }
  };

  const retryFailedTextMessage = useCallback(async (msg) => {
    if (!msg) return;
    const messageId = msgKey(msg);
    const text = String(msg?.text || "").trim();
    const to = normalizeToWa(msg?.to || msg?.phone || activeChat?.phone || activeP10);
    if (!messageId || !to || !text) return;
    if (String(msg?.direction || "").toUpperCase() !== "OUTBOUND") return;
    if (normalizeStatus(msg?.status) !== "failed") return;
    if (String(msg?.type || "text").toLowerCase() !== "text") return;

    setRetryingMessageIds((prev) => new Set(prev).add(messageId));
    setMessages((prev) => prev.map((m) => (msgKey(m) === messageId ? { ...m, status: "sent" } : m)));
    try {
      await api(`/api/whatsapp/send-text`, {
        method: "POST",
        body: JSON.stringify({ to, text, ...(msg?.replyTo ? { replyTo: msg.replyTo } : {}) }),
      });
      updateConversationPreviewLocal(to, text);
    } catch (e) {
      setMessages((prev) => prev.map((m) => (msgKey(m) === messageId ? { ...m, status: "failed" } : m)));
      if (e?.data?.code === "SESSION_EXPIRED") {
        setSessionExpired(true);
        setChatError("Only templates allowed. Chat window expired.");
      } else {
        showToast(e.message || "Retry failed", "error");
      }
    } finally {
      setRetryingMessageIds((prev) => {
        const next = new Set(prev);
        next.delete(messageId);
        return next;
      });
    }
  }, [activeChat?.phone, activeP10, showToast, updateConversationPreviewLocal]);

  const closeAttachmentPreview = useCallback(() => {
    setAttachmentPreviewOpen(false);
    setPendingAttachment((prev) => {
      if (prev?.previewUrl && String(prev.previewUrl).startsWith("blob:")) {
        try {
          URL.revokeObjectURL(prev.previewUrl);
        } catch {}
      }
      return null;
    });
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  const onPickFile = async (file) => {
    if (!file || !activeChat?.phone) return;
    if (templateOnlyMode) {
      setChatError("Only templates allowed. Chat window expired.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) { showToast("Max attachment size is 15MB.", "error"); return; }

    const mime = file.type || "application/octet-stream";
    const type = mime.startsWith("image/")
      ? "image"
      : mime.startsWith("video/")
      ? "video"
      : mime.startsWith("audio/")
      ? "audio"
      : "document";

    const previewUrl = URL.createObjectURL(file);

    setPendingAttachment({
      file,
      mime,
      filename: file.name,
      type,
      previewUrl,
      caption: "",
    });
    setAttachmentPreviewOpen(true);
  };

  const sendPendingAttachment = async () => {
    if (!pendingAttachment?.file || !activeChat?.phone) return;
    if (templateOnlyMode) {
      setChatError("Only templates allowed. Chat window expired.");
      return;
    }

    const to = normalizeToWa(activeChat.phone);
    const { file, mime, filename, type, caption = "" } = pendingAttachment;
    const optimisticPreviewUrl = URL.createObjectURL(file);
    const replyTo = buildReplyPayload(replyingTo, activeCustomerReplyLabel);

    const optimistic = {
      _id: buildTempId("tmp_file"),
      direction: "OUTBOUND",
      text: caption.trim(),
      type,
      timestamp: new Date().toISOString(),
      status: "sent",
      to,
      phone: to,
      media: {
        url: optimisticPreviewUrl,
        mime,
        filename,
      },
      ...(replyTo ? { replyTo } : {}),
    };

    setMessages((prev) => [...prev, optimistic]);
    updateConversationPreviewLocal(
      to,
      caption.trim() || buildLocalPreviewText(type, filename)
    );

    setAttachmentPreviewOpen(false);
    setReplyingTo(null);
    setPendingAttachment((prev) => {
      if (prev?.previewUrl && String(prev.previewUrl).startsWith("blob:")) {
        try {
          URL.revokeObjectURL(prev.previewUrl);
        } catch {}
      }
      return null;
    });

    setFileUploading(true);
    try {
      const fd = new FormData();
      fd.append("to", to);
      fd.append("file", file);
      if (caption.trim()) fd.append("caption", caption.trim());
      if (replyTo) fd.append("replyTo", JSON.stringify(replyTo));
      await apiForm(`/api/whatsapp/send-media`, fd);
    } catch (e) {
      setMessages((prev) => prev.map((m) => m._id === optimistic._id ? { ...m, status: "failed" } : m));
      setReplyingTo(replyingTo);
      if (e?.data?.code === "SESSION_EXPIRED") { setSessionExpired(true); setChatError("Only templates allowed. Chat window expired."); }
      showToast(extractApiErrorMessage(e, "Failed to send attachment."), "error");
    } finally {
      setFileUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const insertEmoji = (emo) => { setInput((t) => { const next = `${t}${emo}`; if (activeP10) setDraftFor(activeP10, next); return next; }); };

  async function uploadTemplateHeaderMedia(file) { const fd = new FormData(); fd.append("file", file); return apiForm(`/api/whatsapp/upload-template-media`, fd); }

  const openTemplateComposer = (tpl) => {
    if (!tpl) return;
    if (!isApprovedTemplate(tpl)) { showToast("This template is not APPROVED yet.", "error"); return; }
    const body = pickBodyTextFromTemplate(tpl);
    const idxs = extractVarIndexes(body);
    const initial = {};
    idxs.forEach((i) => (initial[String(i)] = ""));
    const initialButtonVars = {};
    extractDynamicUrlButtons(tpl).forEach((_, index) => (initialButtonVars[String(index + 1)] = ""));
    setActiveTplForSend(tpl); setTplSendVars(initial); setTplButtonVars(initialButtonVars); setTplSending(false);
    const fmt = getHeaderMediaFormat(tpl);
    setTplHeaderFormat(fmt); setTplHeaderFile(null); setTplComposeOpen(true);
  };

  const closeTemplateComposer = useCallback(() => {
    setTplComposeOpen(false);
    setActiveTplForSend(null);
    setTplSendVars({});
    setTplButtonVars({});
    setTplHeaderFormat("");
    setTplHeaderFile(null);

    const params = new URLSearchParams(location.search);
    params.delete("template");
    [...params.keys()].forEach((key) => {
      if (/^templateParam\d+$/.test(key)) params.delete(key);
      if (/^templateButtonParam\d+$/.test(key)) params.delete(key);
    });
    const next = params.toString();
    navigate(`${location.pathname}${next ? `?${next}` : ""}`, { replace: true });
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!urlTemplateName || !activeP10 || tplComposeOpen) return;
    if (!templates.length) {
      if (loadingTemplates) return;
      fetchTemplates();
      return;
    }
    const template = templates.find((item) => String(item?.name || "").toLowerCase() === urlTemplateName.toLowerCase());
    if (!template) {
      showToast(`Could not find template ${urlTemplateName}. Please sync WhatsApp templates.`, "error");
      return;
    }
    if (!isApprovedTemplate(template)) {
      showToast(`Template ${urlTemplateName} is not approved.`, "error");
      return;
    }
    const variables = {};
    extractVarIndexes(pickBodyTextFromTemplate(template)).forEach((index) => {
      variables[String(index)] = urlTemplateParams[`templateParam${index}`] || "";
    });
    const buttonVariables = {};
    extractDynamicUrlButtons(template).forEach((_, index) => {
      const position = index + 1;
      buttonVariables[String(position)] = urlTemplateButtonParams[`templateButtonParam${position}`] || "";
    });
    setActiveTplForSend(template);
    setTplSendVars(variables);
    setTplButtonVars(buttonVariables);
    setTplSending(false);
    setTplHeaderFormat(getHeaderMediaFormat(template));
    setTplHeaderFile(null);
    setTplComposeOpen(true);
  }, [activeP10, fetchTemplates, loadingTemplates, templates, tplComposeOpen, urlTemplateName, urlTemplateParams, urlTemplateButtonParams, showToast]);

  const tplSendPreview = useMemo(() => applyVarsToBody(pickBodyTextFromTemplate(activeTplForSend), tplSendVars), [activeTplForSend, tplSendVars]);

  const sendTemplateFromChat = async () => {
    if (!activeTplForSend) return;
    const to = normalizeToWa(activeChat?.phone); if (!to) return;
    const body = pickBodyTextFromTemplate(activeTplForSend);
    const idxs = extractVarIndexes(body);
    const params = idxs.map((i) => String(tplSendVars[String(i)] || "").trim());
    if (params.some((v) => !v)) { showToast("Fill all template variables.", "error"); return; }
    const buttonParameters = extractDynamicUrlButtons(activeTplForSend).map((_, index) => String(tplButtonVars[String(index + 1)] || "").trim());
    if (buttonParameters.some((value) => !value)) { showToast("Fill all template button variables.", "error"); return; }
    let headerMedia = null, optimisticMedia = null;
    if (tplHeaderFormat) {
      if (!tplHeaderFile) { showToast("This template requires a header attachment.", "error"); return; }
      if (tplHeaderFile.size > 15 * 1024 * 1024) { showToast("Max attachment size is 15MB.", "error"); return; }
      setTplSending(true);
      try {
        const up = await uploadTemplateHeaderMedia(tplHeaderFile);
        const mediaId = up?.mediaId || up?.id || "";
        const mediaUrl = up?.url || "";
        if (!mediaId && !mediaUrl) { showToast("Upload failed: no media reference returned.", "error"); setTplSending(false); return; }
        headerMedia = { format: tplHeaderFormat, ...(mediaId ? { id: mediaId } : {}), ...(mediaUrl ? { url: mediaUrl, mime: tplHeaderFile.type || "" } : {}), filename: tplHeaderFile.name };
        optimisticMedia = { url: URL.createObjectURL(tplHeaderFile), mime: tplHeaderFile.type || "", filename: tplHeaderFile.name };
      } catch (e) { showToast(e.message || "Failed to upload.", "error"); setTplSending(false); return; }
    } else { setTplSending(true); }

    const replyTo = buildReplyPayload(replyingTo, activeCustomerReplyLabel);
    const optimistic = { _id: buildTempId("tmp_tpl"), direction: "OUTBOUND", type: "template", text: tplSendPreview || `[TEMPLATE] ${activeTplForSend.name}`, timestamp: new Date().toISOString(), status: "sent", to, phone: to, ...(replyTo ? { replyTo } : {}), ...(optimisticMedia ? { media: optimisticMedia } : {}), templateMeta: { name: activeTplForSend.name, templateId: activeTplForSend.template_id || activeTplForSend.templateId || activeTplForSend.providerTemplateId || "", language: activeTplForSend.language || "", parameters: params, buttons: extractTemplateButtons(activeTplForSend), ...(headerMedia ? { headerMedia } : {}) } };
    setMessages((prev) => [...prev, optimistic]);
    setReplyingTo(null);
    updateConversationPreviewLocal(to, optimistic.text);
    try {
      await api(`/api/whatsapp/send-template`, { method: "POST", body: JSON.stringify({ to, templateName: activeTplForSend.name, templateId: activeTplForSend.template_id || activeTplForSend.templateId || activeTplForSend.providerTemplateId || "", parameters: params, buttonParameters, renderedText: tplSendPreview || "", headerMedia, replyTo, ...getWhatsAppAccessPayload() }) });
      closeTemplateComposer();
      setReplyingTo(null);
      showToast("Template sent ✓", "success");
    } catch (e) {
      setMessages((prev) => prev.map((m) => m._id === optimistic._id ? { ...m, status: "failed" } : m));
      setReplyingTo(replyingTo);
      showToast(extractApiErrorMessage(e, "Failed to send template."), "error");
    } finally { setTplSending(false); }
  };

  const helpMeWrite = async () => {
    if (!activeP10 || sessionExpired) return;
    setHelpWriteLoading(true);
    try {
      const lastInbound = [...(messages || [])].reverse().find((m) => String(m.direction || "").toUpperCase() !== "OUTBOUND");
      const goal = lastInbound?.text ? `Reply to: "${String(lastInbound.text).slice(0, 220)}"` : "Write a helpful next message.";
      const r = await api(`/api/whatsapp/help-me-write`, { method: "POST", body: JSON.stringify({ phone: activeP10, leadName: activeConversation?.displayName || "", agentName: agentName || "", goal, tone: "friendly, professional, concise, Hinglish allowed", maxMessages: 35 }) });
      const suggestion = String(r?.suggestion || "").trim();
      if (!suggestion) { showToast("AI did not return a message.", "warning"); return; }
      setInput(suggestion); setDraftFor(activeP10, suggestion);
    } catch (e) { showToast(e.message || "Help me write failed.", "error"); }
    finally { setHelpWriteLoading(false); }
  };

  const openRephraseDialog = () => { if (!input.trim() || sessionExpired) return; setRephraseStyle("professional"); setRephraseOpen(true); };

  const doRephrase = async () => {
    const original = input.trim(); if (!original) return;
    setRephraseLoading(true);
    try {
      const r = await api(`/api/whatsapp/rephrase`, { method: "POST", body: JSON.stringify({ text: original, style: rephraseStyle }) });
      const out = String(r?.result || r?.rephrased || "").trim();
      if (!out) { showToast("AI did not return rephrased text.", "warning"); return; }
      setInput(out); if (activeP10) setDraftFor(activeP10, out); setRephraseOpen(false);
    } catch (e) { showToast(e.message || "Rephrase failed.", "error"); }
    finally { setRephraseLoading(false); }
  };

  const templateOptions = useMemo(() => (Array.isArray(templates) ? templates : []).filter((t) => isUtilityTemplate(t) && isApprovedTemplate(t)).sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))), [templates]);

  useEffect(() => {
    const body = pickBodyTextFromTemplate(selectedTemplate);
    const idxs = extractVarIndexes(body);
    const next = {};
    idxs.forEach((i) => (next[String(i)] = ""));
    setTplVars(next);
    setNewHeaderFormat(getHeaderMediaFormat(selectedTemplate));
    setNewHeaderFile(null);
  }, [selectedTemplate]);

  const previewBody = useMemo(() => applyVarsToBody(pickBodyTextFromTemplate(selectedTemplate), tplVars), [selectedTemplate, tplVars]);

  useEffect(() => {
    if (!newChatOpen) {
      setNewChatLeadOptions([]);
      setNewChatLeadLoading(false);
      setNewChatLeadChoice(null);
      return;
    }

    const query = String(newChatPhone || "").trim();
    if (query.length < 2) {
      setNewChatLeadOptions([]);
      setNewChatLeadLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setNewChatLeadLoading(true);
      try {
        const data = await api(`/api/search?${new URLSearchParams({ query })}`);
        if (cancelled) return;

        const rows = Array.isArray(data) ? data : [];
        const onlyLeads = rows.filter(
          (r) => String(r?.source || "").toLowerCase() === "lead"
        );

        const dedup = new Map();
        for (const row of onlyLeads) {
          const p10 = phone10(row?.contactNumber || "");
          if (!p10 || dedup.has(p10)) continue;
          dedup.set(p10, {
            _id: row?._id || p10,
            name: row?.name || "",
            contactNumber: p10,
          });
        }
        setNewChatLeadOptions(Array.from(dedup.values()));
      } catch {
        if (!cancelled) setNewChatLeadOptions([]);
      } finally {
        if (!cancelled) setNewChatLeadLoading(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newChatOpen, newChatPhone]);

  const startNewChatWithTemplate = async () => {
    const to = digitsOnly(newChatPhone);
    if (!to) return setNewChatError("Enter phone number");
    if (!selectedTemplate) return setNewChatError("Select a template");

    const body = pickBodyTextFromTemplate(selectedTemplate);
    const idxs = extractVarIndexes(body);
    const params = idxs.map((i) => tplVars[String(i)]?.trim());
    if (params.some((v) => !v)) return setNewChatError("Fill all template variables");

    let headerMedia = null;
    let optimisticMedia = null;

    if (newHeaderFormat) {
      if (!newHeaderFile) return setNewChatError("This template requires a header attachment.");
      if (newHeaderFile.size > 15 * 1024 * 1024) return setNewChatError("Max attachment size is 15MB.");

      setCreatingChat(true);
      try {
        const up = await uploadTemplateHeaderMedia(newHeaderFile);
        const mediaId = up?.mediaId || up?.id || "";
        const mediaUrl = up?.url || "";
        if (!mediaId && !mediaUrl) {
          setCreatingChat(false);
          return setNewChatError("Upload failed: no media reference returned.");
        }

        headerMedia = {
          format: newHeaderFormat,
          ...(mediaId ? { id: mediaId } : {}),
          ...(mediaUrl ? { url: mediaUrl, mime: newHeaderFile.type || "" } : {}),
          filename: newHeaderFile.name,
        };
        optimisticMedia = {
          url: URL.createObjectURL(newHeaderFile),
          mime: newHeaderFile.type || "",
          filename: newHeaderFile.name,
        };
      } catch (e) {
        setCreatingChat(false);
        return setNewChatError(e.message || "Failed to upload.");
      }
    } else {
      setCreatingChat(true);
    }

    setNewChatError("");

    const optimistic = {
      _id: buildTempId("tmp_new_tpl"),
      direction: "OUTBOUND",
      type: "template",
      text: previewBody || `[TEMPLATE] ${selectedTemplate.name}`,
      timestamp: new Date().toISOString(),
      status: "sent",
      to,
      phone: to,
      ...(optimisticMedia ? { media: optimisticMedia } : {}),
      templateMeta: {
        name: selectedTemplate.name,
        templateId:
          selectedTemplate.template_id ||
          selectedTemplate.templateId ||
          selectedTemplate.providerTemplateId ||
          "",
        language: selectedTemplate.language || "",
        parameters: params,
        buttons: extractTemplateButtons(selectedTemplate),
      },
    };

    updateConversationPreviewLocal(to, optimistic.text);
    openChat(to, { bootstrapMessages: [optimistic] });

    try {
      await api(`/api/whatsapp/send-template`, {
        method: "POST",
        body: JSON.stringify({
          to,
          templateName: selectedTemplate.name,
          templateId:
            selectedTemplate.template_id ||
            selectedTemplate.templateId ||
            selectedTemplate.providerTemplateId ||
            "",
          parameters: params,
          renderedText: previewBody || "",
          headerMedia,
          ...getWhatsAppAccessPayload(),
        }),
      });
      setNewChatOpen(false);
      setNewChatPhone("");
      setNewChatLeadChoice(null);
      setNewChatLeadOptions([]);
      setSelectedTemplate(null);
      setTplVars({});
      setNewHeaderFormat("");
      setNewHeaderFile(null);
      showToast("New chat started ✓", "success");
    } catch (e) {
      setMessages((prev) => prev.map((m) => m._id === optimistic._id ? { ...m, status: "failed" } : m));
      setNewChatError(extractApiErrorMessage(e, "Failed to send template"));
    } finally {
      setCreatingChat(false);
    }
  };

  const hasActiveChat = !!activeChat?.phone;
  const templateOnlyMode = hasActiveChat && (sessionExpired || !sessionInfo.has || sessionInfo.expired);
  const expiredMode = templateOnlyMode;
  const currentHistoryCustomer = historyByPhone[activeP10] || null;
  const currentHistoryOrders = Array.isArray(currentHistoryCustomer?.orders) ? currentHistoryCustomer.orders : [];
  const currentHistorySpent = currentHistoryCustomer?.totalSpent || currentHistoryOrders.reduce((sum, order) => sum + Number(order?.totalAmount || 0), 0);
  const activeAssignedNorm = String(activeConversation?.assignedToLabelNorm || activeConversation?.assignedToLabel || "")
    .trim()
    .toLowerCase();
  const activeChatIsUnassigned = hasActiveChat && (!activeAssignedNorm || activeAssignedNorm === "unassigned");
  const activeChatStatus = String(activeConversation?.chatStatus || "open").trim() || "open";
  const activeChatStatusLabel = CHAT_STATUS_LABELS[activeChatStatus] || CHAT_STATUS_LABELS.open;

  const loadAssignableAgents = useCallback(async () => {
    if (!canAssignWhatsAppChat) return;
    setAssignableAgentsLoading(true);
    try {
      const params = new URLSearchParams(getWhatsAppAccessPayload());
      const data = await api(`/api/whatsapp/conversations/assignable-agents?${params.toString()}`);
      setAssignableAgents(Array.isArray(data?.agents) ? data.agents : []);
    } catch (error) {
      showToast(extractApiErrorMessage(error, "Failed to load assignable agents"), "error");
    } finally {
      setAssignableAgentsLoading(false);
    }
  }, [canAssignWhatsAppChat, getWhatsAppAccessPayload, showToast]);

  const assignActiveChat = useCallback(async (agentId) => {
    const selected = assignableAgents.find((agent) => String(agent.id) === String(agentId));
    if (!selected || !activeP10 || assigningChat) return;
    setAssigningChat(true);
    try {
      const data = await api("/api/whatsapp/conversations/assign", {
        method: "POST",
        body: JSON.stringify({
          phone: activeP10,
          assignedToId: selected.id,
          assignedToName: selected.name,
          ...getWhatsAppAccessPayload(),
        }),
      });
      const updatedConversation = data?.conversation;
      if (updatedConversation) {
        setConversations((prev) =>
          prev.map((chat) =>
            phone10(chat?.phone) === activeP10
              ? { ...chat, ...updatedConversation }
              : chat
          )
        );
      }
      setAssignChatValue("");
      showToast(`Chat assigned to ${selected.name}`, "success");
      refreshConversations(null, { silent: true });
    } catch (error) {
      showToast(extractApiErrorMessage(error, "Failed to assign chat"), "error");
    } finally {
      setAssigningChat(false);
    }
  }, [activeP10, assignableAgents, assigningChat, getWhatsAppAccessPayload, refreshConversations, showToast]);

  const updateActiveChatStatus = useCallback(async (nextStatus) => {
    const normalizedStatus = String(nextStatus || "open").trim() || "open";
    if (!activeP10 || updatingChatStatus || normalizedStatus === activeChatStatus) return;

    const previousStatus = activeChatStatus;
    setUpdatingChatStatus(true);
    setConversations((prev) =>
      prev.map((chat) =>
        phone10(chat?.phone) === activeP10
          ? { ...chat, chatStatus: normalizedStatus }
          : chat
      )
    );

    try {
      const data = await api("/api/whatsapp/conversations/status", {
        method: "POST",
        body: JSON.stringify({
          phone: activeP10,
          chatStatus: normalizedStatus,
          ...getWhatsAppAccessPayload(),
        }),
      });
      const updatedConversation = data?.conversation;
      if (updatedConversation) {
        setConversations((prev) =>
          prev.map((chat) =>
            phone10(chat?.phone) === activeP10
              ? { ...chat, ...updatedConversation }
              : chat
          )
        );
      }
      showToast(`Chat status changed to ${CHAT_STATUS_LABELS[normalizedStatus] || "Open"}`, "success");
      if (chatStatusFilter !== "all" && chatStatusFilter !== normalizedStatus) {
        refreshConversations(null, { silent: true });
      }
    } catch (error) {
      setConversations((prev) =>
        prev.map((chat) =>
          phone10(chat?.phone) === activeP10
            ? { ...chat, chatStatus: previousStatus }
            : chat
        )
      );
      showToast(extractApiErrorMessage(error, "Failed to update chat status"), "error");
    } finally {
      setUpdatingChatStatus(false);
    }
  }, [
    activeChatStatus,
    activeP10,
    chatStatusFilter,
    getWhatsAppAccessPayload,
    refreshConversations,
    showToast,
    updatingChatStatus,
  ]);

  useEffect(() => {
    if (!canAssignWhatsAppChat) return;
    loadAssignableAgents();
  }, [canAssignWhatsAppChat, loadAssignableAgents]);

  useEffect(() => {
    setAssignChatValue("");
  }, [activeP10]);

  const messageSearchTerm = messageSearchQuery.trim().toLowerCase();
  const messageSearchMatches = useMemo(() => {
    if (!messageSearchTerm) return [];
    return (messages || [])
      .map((msg) => ({ key: msgKey(msg), msg }))
      .filter(({ msg }) => searchableMessageText(msg).includes(messageSearchTerm));
  }, [messages, messageSearchTerm]);
  const currentMessageSearchKey = messageSearchMatches[messageSearchIndex]?.key || "";
  const goToMessageSearchMatch = useCallback((direction) => {
    setMessageSearchIndex((current) => {
      const total = messageSearchMatches.length;
      if (!total) return 0;
      if (direction < 0) return (current - 1 + total) % total;
      return (current + 1) % total;
    });
  }, [messageSearchMatches.length]);

  useEffect(() => {
    setMessageSearchIndex(0);
  }, [messageSearchTerm, activeP10]);

  useEffect(() => {
    if (!currentMessageSearchKey) return;
    messageSearchRefs.current.get(currentMessageSearchKey)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [currentMessageSearchKey]);

  useEffect(() => {
    setMessageSearchOpen(false);
    setMessageSearchQuery("");
    messageSearchRefs.current.clear();
    setMessageMenuAnchor(null);
    setMessageMenuMsg(null);
    setPinnedHighlightKey("");
  }, [activeP10]);

  const activePinnedMessage = activeConversation?.pinnedMessage || null;
  const scrollToPinnedMessage = useCallback((pin = activePinnedMessage) => {
    if (!hasPinnedMessage(pin)) return;
    const match = (messages || []).find((msg) => pinnedMatchesMessage(pin, msg));
    if (!match) {
      showToast("Pinned message is not loaded in this chat yet.", "info");
      return;
    }
    const key = msgKey(match);
    messageSearchRefs.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setPinnedHighlightKey(key);
    setTimeout(() => setPinnedHighlightKey((current) => (current === key ? "" : current)), 1600);
  }, [activePinnedMessage, messages, showToast]);

  const pinMessageToTop = useCallback(async (msg) => {
    if (!activeP10 || !msg || pinningMessage) return;
    setPinningMessage(true);
    try {
      const body = {
        phone: activeP10,
        messageId: String(msg?._id || msg?.id || ""),
        waId: String(msg?.waId || ""),
        ...getWhatsAppAccessPayload(),
      };
      const data = await api(`/api/whatsapp/conversations/pin-message`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      const pinnedMessage = data?.pinnedMessage || data?.conversation?.pinnedMessage;
      if (pinnedMessage) {
        setConversations((prev) => prev.map((chat) => (
          phone10(chat?.phone) === activeP10 ? { ...chat, pinnedMessage } : chat
        )));
      }
      showToast("Message pinned to top", "success");
    } catch (e) {
      showToast(e.message || "Pin failed", "error");
    } finally {
      setPinningMessage(false);
      setMessageMenuAnchor(null);
      setMessageMenuMsg(null);
    }
  }, [activeP10, getWhatsAppAccessPayload, pinningMessage, showToast]);

  const copyMessageText = useCallback(async (msg) => {
    if (!isCopyableTextMessage(msg)) return;
    try {
      await copyTextToClipboard(msg.text);
      showToast("Message copied", "success");
    } catch (error) {
      showToast("Copy failed", "error");
    } finally {
      setMessageMenuAnchor(null);
      setMessageMenuMsg(null);
    }
  }, [showToast]);

  const unpinMessageFromTop = useCallback(async () => {
    if (!activeP10 || pinningMessage) return;
    setPinningMessage(true);
    try {
      const data = await api(`/api/whatsapp/conversations/unpin-message`, {
        method: "POST",
        body: JSON.stringify({ phone: activeP10, ...getWhatsAppAccessPayload() }),
      });
      const pinnedMessage = data?.pinnedMessage || data?.conversation?.pinnedMessage || null;
      setConversations((prev) => prev.map((chat) => (
        phone10(chat?.phone) === activeP10 ? { ...chat, pinnedMessage } : chat
      )));
      showToast("Pinned message removed", "success");
    } catch (e) {
      showToast(e.message || "Unpin failed", "error");
    } finally {
      setPinningMessage(false);
    }
  }, [activeP10, getWhatsAppAccessPayload, pinningMessage, showToast]);

  /* ─── Grouped messages with date separators ─────────────────────────────── */
  const groupedMessages = useMemo(() => {
    const result = [];
    let lastDate = null;
    messages.forEach((msg) => {
      const ts = msg?.timestamp || msg?.createdAt;
      if (ts) {
        const d = new Date(ts);
        const dateStr = d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
        const today = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
        const yesterday = new Date(Date.now() - 86400000).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
        const label = dateStr === today ? "Today" : dateStr === yesterday ? "Yesterday" : dateStr;
        if (label !== lastDate) { result.push({ type: "separator", label, key: `sep_${label}` }); lastDate = label; }
      }
      result.push({ type: "message", msg, key: msgKey(msg) });
    });
    return result;
  }, [messages]);

  return (
    <Box
      height="93vh"
      display="flex"
      sx={{
        fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
        bgcolor: LIGHT.sidebarBg,
        overflow: "hidden",
      }}
    >
      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <Box
        width={380}
        display="flex"
        flexDirection="column"
        sx={{
          bgcolor: LIGHT.sidebarBg,
          borderRight: `1px solid ${LIGHT.border}`,
          flexShrink: 0,
        }}
      >
        {/* Sidebar header */}
        <Box
          px={2}
          py={1.5}
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          sx={{ bgcolor: LIGHT.sidebarHeaderBg }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <WaAvatar name={sessionUser?.fullName || "Me"} size={40} />
            <Typography sx={{ fontWeight: 600, fontSize: 17, color: LIGHT.text }}>
              Chats
            </Typography>
            <UnreadBadge count={totalUnreadCount} />
          </Stack>
          <Stack direction="row" spacing={0.5}>
            <Tooltip title="New chat">
              <IconButton
                size="small"
                onClick={() => {
                  setNewChatPhone("");
                  setNewChatLeadChoice(null);
                  setNewChatLeadOptions([]);
                  setSelectedTemplate(null);
                  setTplVars({});
                  setNewChatError("");
                  setNewHeaderFormat("");
                  setNewHeaderFile(null);
                  setNewChatOpen(true);
                }}
                sx={{ color: LIGHT.subtext, "&:hover": { color: LIGHT.text, bgcolor: "rgba(0,0,0,0.05)" }, borderRadius: 2 }}
              >
                <AddIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Refresh">
              <IconButton
                size="small"
                onClick={() => { refreshConversations(null, { silent: false }); fetchTemplates(); }}
                disabled={loadingChats}
                sx={{ color: LIGHT.subtext, "&:hover": { color: LIGHT.text, bgcolor: "rgba(0,0,0,0.05)" }, borderRadius: 2 }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {/* Socket status dot */}
            <Tooltip title={`Socket: ${socketStatus}`}>
              <Box sx={{
                width: 8, height: 8, borderRadius: "50%", alignSelf: "center", ml: 0.5,
                bgcolor: socketStatus === "connected" ? "#25D366" : socketStatus === "error" ? "#EA4335" : "#6B7280",
                boxShadow: socketStatus === "connected" ? "0 0 0 2px rgba(37,211,102,0.25)" : "none",
                transition: "all 0.3s",
              }} />
            </Tooltip>
          </Stack>
        </Box>

        {/* Search */}
        <Box px={1.5} py={1} sx={{ bgcolor: LIGHT.sidebarBg }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              fullWidth
              size="small"
              placeholder="Search or start new chat"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ fontSize: 18, color: LIGHT.subtext }} />
                  </InputAdornment>
                ),
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  bgcolor: LIGHT.sidebarHeaderBg,
                  borderRadius: 99,
                  fontSize: 14,
                  color: LIGHT.text,
                  "& fieldset": { border: "none" },
                  "&:hover fieldset": { border: "none" },
                  "&.Mui-focused fieldset": { border: "none" },
                },
                "& input::placeholder": { color: LIGHT.subtext, opacity: 1 },
                "& input": { py: 0.9 },
              }}
            />
            <Tooltip title="Sort chats">
              <IconButton
                size="small"
                onClick={(e) => setSortAnchor(e.currentTarget)}
                sx={{
                  width: 38,
                  height: 38,
                  flexShrink: 0,
                  color: chatSortOrder === "asc" ? "#128C7E" : LIGHT.subtext,
                  bgcolor: LIGHT.sidebarHeaderBg,
                  "&:hover": { bgcolor: "#e8edf2", color: LIGHT.text },
                }}
              >
                <FilterListIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={sortAnchor}
              open={Boolean(sortAnchor)}
              onClose={() => setSortAnchor(null)}
            >
              <MenuItem
                selected={chatSortOrder === "desc"}
                onClick={() => {
                  setChatSortOrder("desc");
                  setSortAnchor(null);
                }}
              >
                Newest to older
              </MenuItem>
              <MenuItem
                selected={chatSortOrder === "asc"}
                onClick={() => {
                  setChatSortOrder("asc");
                  setSortAnchor(null);
                }}
              >
                Older to newest
              </MenuItem>
              <Divider />
              <Box
                px={2}
                py={1.25}
                onClick={(e) => e.stopPropagation()}
                sx={{ width: 220 }}
              >
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Date"
                  value={chatDateFilter}
                  onChange={(e) => setChatDateFilter(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
                {chatDateFilter && (
                  <Button
                    size="small"
                    onClick={() => setChatDateFilter("")}
                    sx={{ mt: 0.75, textTransform: "none", color: LIGHT.subtext }}
                  >
                    Clear date
                  </Button>
                )}
              </Box>
            </Menu>
          </Stack>
        </Box>
        <Box px={1.5} pb={1} sx={{ bgcolor: LIGHT.sidebarBg }}>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              onClick={() => setChatTab("all")}
              sx={{
                textTransform: "none",
                borderRadius: 99,
                px: 2,
                border: "1px solid #d5dbe3",
                bgcolor: chatTab === "all" ? "#bfe7bf" : "#f4f6f8",
                color: chatTab === "all" ? "#1f6f1f" : "#475467",
                fontWeight: 700,
              }}
            >
              {`All (${chatTabCounts.all})`}
            </Button>
            <Button
              size="small"
              onClick={() => setChatTab("unread")}
              sx={{
                textTransform: "none",
                borderRadius: 99,
                px: 2,
                border: "1px solid #d5dbe3",
                bgcolor: chatTab === "unread" ? "#e6f0ff" : "#f4f6f8",
                color: chatTab === "unread" ? "#175cd3" : "#475467",
                fontWeight: 700,
              }}
            >
              {`Unread (${chatTabCounts.unread})`}
            </Button>
            <Button
              size="small"
              onClick={() => setChatTab("favourite")}
              startIcon={<StarIcon sx={{ fontSize: 14 }} />}
              sx={{
                textTransform: "none",
                borderRadius: 99,
                px: 2,
                border: "1px solid #d5dbe3",
                bgcolor: chatTab === "favourite" ? "#fff7e0" : "#f4f6f8",
                color: chatTab === "favourite" ? "#b54708" : "#475467",
                fontWeight: 700,
              }}
            >
              {`Favourites (${chatTabCounts.favourite})`}
            </Button>
          </Stack>
        </Box>
        <Box px={1.5} pb={1} sx={{ bgcolor: LIGHT.sidebarBg }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            {canFilterByAgent && (
              <TextField
                select
                fullWidth
                size="small"
                label="Filter by expert"
                value={agentFilter}
                onChange={(e) => setAgentFilter(String(e.target.value || "all"))}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    bgcolor: LIGHT.sidebarHeaderBg,
                    borderRadius: 2,
                    fontSize: 13,
                    color: LIGHT.text,
                    "& fieldset": { border: "none" },
                    "&:hover fieldset": { border: "none" },
                    "&.Mui-focused fieldset": { border: "none" },
                  },
                  "& .MuiInputLabel-root": { color: LIGHT.subtext, fontSize: 12 },
                  "& .MuiSelect-select": { py: 1 },
                }}
              >
                <MenuItem value="all">All experts</MenuItem>
                <MenuItem value="unassigned">UnAssigned</MenuItem>
                {agentFilterOptions.map((name) => (
                  <MenuItem key={name} value={name.toLowerCase()}>
                    {name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              select
              fullWidth
              size="small"
              label="Chat status"
              value={chatStatusFilter}
              onChange={(e) => setChatStatusFilter(String(e.target.value || "all"))}
              sx={{
                "& .MuiOutlinedInput-root": {
                  bgcolor: LIGHT.sidebarHeaderBg,
                  borderRadius: 2,
                  fontSize: 13,
                  color: LIGHT.text,
                  "& fieldset": { border: "none" },
                  "&:hover fieldset": { border: "none" },
                  "&.Mui-focused fieldset": { border: "none" },
                },
                "& .MuiInputLabel-root": { color: LIGHT.subtext, fontSize: 12 },
                "& .MuiSelect-select": { py: 1 },
              }}
            >
              <MenuItem value="all">All status</MenuItem>
              {CHAT_STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </Box>

        {/* Conversation list */}
        <Box
          ref={conversationListRef}
          flex={1}
          overflow="auto"
          onScroll={handleConversationListScroll}
          sx={{
          "&::-webkit-scrollbar": { width: 4 },
          "&::-webkit-scrollbar-thumb": { bgcolor: "#c7ced6", borderRadius: 2 },
        }}>
          {loadingChats ? (
            <Stack alignItems="center" mt={6}><CircularProgress size={24} sx={{ color: "#25D366" }} /></Stack>
          ) : (
            <>
              {canShowQuickChat && (
                <Box
                  onClick={() => openChat(digitsOnly(search))}
                  sx={{
                    display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.5,
                    cursor: "pointer",
                    bgcolor: phone10(activeChat?.phone) === phone10(search) ? LIGHT.activeRowBg : "transparent",
                    "&:hover": { bgcolor: LIGHT.hoverRowBg },
                    transition: "background 0.15s",
                  }}
                >
                  <Avatar sx={{ width: 49, height: 49, bgcolor: "#dff7e8", fontSize: 16, fontWeight: 700 }}>💬</Avatar>
                  <Box flex={1}>
                    <Typography sx={{ fontSize: 15, fontWeight: 600, color: LIGHT.text }}>Open chat</Typography>
                    <Typography sx={{ fontSize: 13, color: LIGHT.subtext }}>{phone10(search)}</Typography>
                  </Box>
                </Box>
              )}

              {sortedConversations.map((chat) => {
                const isActive = phone10(activeChat?.phone) === phone10(chat.phone);
                const unread = Number(chat?.unreadCount || 0);
                const displayName = chatDisplayName(chat);
                const fav = isFavourite(chat.phone);
                const unreadPreview = unread > 0 ? String(chat?.lastMessageText || "Unread messages") : "";
                const lastMessageAtMs = new Date(chat?.lastMessageAt || 0).getTime();
                const lastInboundAtMs = new Date(chat?.lastInboundAt || 0).getTime();
                const lastOutboundAtMs = new Date(chat?.lastOutboundAt || 0).getTime();
                const showSentByUsTicks =
                  chat?.lastMessageFromMe === true ||
                  (
                    Number.isFinite(lastOutboundAtMs) &&
                    lastOutboundAtMs > 0 &&
                    lastOutboundAtMs >= (Number.isFinite(lastInboundAtMs) ? lastInboundAtMs : 0) &&
                    (
                      !Number.isFinite(lastMessageAtMs) ||
                      lastMessageAtMs <= 0 ||
                      Math.abs(lastMessageAtMs - lastOutboundAtMs) < 5000 ||
                      lastOutboundAtMs >= lastMessageAtMs
                    )
                  );
                return (
                  <Tooltip key={chat._id || chat.phone} title={unreadPreview} placement="right" disableHoverListener={!unreadPreview}>
                    <Box
                      onClick={() => openChat(chat.phone)}
                      sx={{
                        display: "flex", alignItems: "center", gap: 1.5,
                        px: 2, py: 1.25,
                        cursor: "pointer",
                        bgcolor: isActive ? LIGHT.activeRowBg : "transparent",
                        "&:hover": { bgcolor: isActive ? LIGHT.activeRowBg : LIGHT.hoverRowBg },
                        transition: "background 0.15s",
                        borderBottom: `1px solid ${LIGHT.border}`,
                        position: "relative",
                      }}
                    >
                      <WaAvatar name={displayName} size={49} />
                      <Box flex={1} minWidth={0}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} mb={0.3}>
                          <Typography sx={{ fontSize: 15, fontWeight: unread > 0 ? 700 : 500, color: LIGHT.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {displayName}
                          </Typography>
                          <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
                            <Tooltip title={fav ? "Remove favourite" : "Mark favourite"}>
                              <span>
                                <IconButton
                                  size="small"
                                  aria-disabled={favoriteSaving}
                                  aria-busy={favoriteSaving}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleFavourite(chat.phone);
                                  }}
                                  sx={{ p: 0.25, color: fav ? "#f59e0b" : "#98a2b3",
                                    ...(favoriteSaving ? { cursor: "wait", opacity: 0.6 } : {}) }}
                                >
                                  {fav ? <StarIcon sx={{ fontSize: 16 }} /> : <StarBorderIcon sx={{ fontSize: 16 }} />}
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Typography sx={{ fontSize: 11, color: unread > 0 ? "#128C7E" : LIGHT.subtext, whiteSpace: "nowrap" }}>
                              {formatLastActive(chat.lastMessageAt)}
                            </Typography>
                          </Stack>
                        </Stack>
                        <Stack direction="row" alignItems="center" justifyContent="space-between">
                          <Box sx={{ display: "flex", alignItems: "center", minWidth: 0, flex: 1 }}>
                            {showSentByUsTicks && (
                              <DoneAllIcon sx={{ fontSize: 15, mr: 0.35, color: LIGHT.subtext, flexShrink: 0 }} />
                            )}
                            <Typography sx={{ fontSize: 13, color: LIGHT.subtext, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, fontWeight: unread > 0 ? 600 : 400 }}>
                              {chat.lastMessageText || assignedToText(chat) || ""}
                            </Typography>
                          </Box>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexShrink: 0 }}>
                            <UnreadBadge count={unread} />
                          </Box>
                        </Stack>
                      </Box>
                    </Box>
                  </Tooltip>
                );
              })}

              {!sortedConversations.length && !canShowQuickChat && (
                <Stack alignItems="center" mt={8} spacing={1}>
                  <Typography sx={{ fontSize: 14, color: LIGHT.subtext }}>No conversations found</Typography>
                </Stack>
              )}

              {(loadingMoreChats || hasMoreChats) && sortedConversations.length > 0 && (
                <Stack alignItems="center" py={1.5} spacing={1}>
                  {loadingMoreChats ? (
                    <CircularProgress size={18} sx={{ color: "#25D366" }} />
                  ) : (
                    <Button
                      size="small"
                      variant="text"
                      onClick={loadMoreConversations}
                      sx={{ textTransform: "none", color: "#128C7E", fontWeight: 700 }}
                    >
                      Load more chats
                    </Button>
                  )}
                </Stack>
              )}
            </>
          )}
        </Box>
      </Box>

      {/* ── Chat panel ──────────────────────────────────────────────────────── */}
      <Box flex={1} display="flex" flexDirection="column" sx={{ bgcolor: LIGHT.panelBg, position: "relative", minWidth: 0 }}>
        {/* Chat background pattern */}
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.72), rgba(255,255,255,0.72)), url("https://cdn.shopify.com/s/files/1/0734/7155/7942/files/image_23.png?v=1776755371")',
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />

        {!hasActiveChat ? (
          /* Empty state */
          <Stack alignItems="center" justifyContent="center" height="100%" sx={{ zIndex: 1, position: "relative" }} spacing={2}>
            <Box sx={{ fontSize: 80, filter: "grayscale(0.3)" }}>💬</Box>
            <Typography sx={{ fontSize: 32, fontWeight: 300, color: LIGHT.text, letterSpacing: "-0.5px" }}>
              WhatsApp Web
            </Typography>
            <Typography sx={{ fontSize: 14, color: LIGHT.subtext, textAlign: "center", maxWidth: 340, lineHeight: 1.7 }}>
              Select a conversation from the left to start messaging, or click + to start a new chat.
            </Typography>
          </Stack>
        ) : (
          <>
            {/* Chat header */}
            <Box
              px={2}
              py={1}
              display="flex"
              alignItems="center"
              justifyContent="space-between"
              sx={{
                bgcolor: LIGHT.sidebarHeaderBg,
                zIndex: 2,
                flexShrink: 0,
                gap: 1,
                flexWrap: "wrap",
              }}
	            >
	              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0, flex: "1 1 280px" }}>
	                <WaAvatar name={activeConversation ? chatDisplayName(activeConversation) : activeP10} size={40} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: 600, fontSize: 15, color: LIGHT.text, lineHeight: 1.2 }}>
                    {activeHeaderTitle}
                    {activeP10 ? ` (${activeP10})` : ""}
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, flexWrap: "wrap", rowGap: 0.5 }}>
                    {activeConversation?.assignedToLabel && (
                      <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
                        {assignedToText(activeConversation)}
                      </Typography>
                    )}
                    {canAssignWhatsAppChat && activeChatIsUnassigned && (
                      <TextField
                        select
                        size="small"
                        value={assignChatValue}
                        onChange={(event) => {
                          const value = String(event.target.value || "");
                          setAssignChatValue(value);
                          if (value) assignActiveChat(value);
                        }}
                        disabled={assigningChat || assignableAgentsLoading || !assignableAgents.length}
                        SelectProps={{ displayEmpty: true }}
                        sx={{
                          minWidth: 178,
                          "& .MuiOutlinedInput-root": {
                            height: 30,
                            bgcolor: "#fff",
                            borderRadius: 99,
                            fontSize: 12,
                            color: LIGHT.text,
                            "& fieldset": { borderColor: "#cbd5e1" },
                            "&:hover fieldset": { borderColor: "#94a3b8" },
                            "&.Mui-focused fieldset": { borderColor: "#128C7E", borderWidth: 1.25 },
                          },
                          "& .MuiSelect-select": { py: 0.45, pl: 1.25 },
                        }}
                      >
                        <MenuItem value="" disabled>
                          {assigningChat
                            ? "Assigning..."
                            : assignableAgentsLoading
                            ? "Loading agents..."
                            : "Assign chat"}
                        </MenuItem>
                        {assignableAgents.map((agent) => (
                          <MenuItem key={agent.id} value={agent.id}>
                            {agent.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                    {hasActiveChat && (
                      <Typography sx={{
                        fontSize: 12,
                        color: templateOnlyMode ? "#EA4335" : "#128C7E",
                        fontWeight: 600,
                        fontVariantNumeric: "tabular-nums",
                      }}>
                        {templateOnlyMode ? "Only templates allowed" : `⏱ ${sessionInfo.label}`}
                      </Typography>
                    )}
                  </Stack>
	                </Box>
	              </Stack>
	              <Stack
                  direction="row"
                  spacing={0.75}
                  alignItems="center"
                  justifyContent="flex-end"
                  sx={{ flex: "0 1 auto", flexWrap: "wrap", rowGap: 0.75, minWidth: 0 }}
                >
                  <TextField
                    select
                    size="small"
                    value={activeChatStatus}
                    onChange={(event) => updateActiveChatStatus(event.target.value)}
                    disabled={!hasActiveChat || updatingChatStatus}
                    SelectProps={{
                      renderValue: () => activeChatStatusLabel,
                    }}
                    sx={{
                      minWidth: 150,
                      "& .MuiOutlinedInput-root": {
                        height: 34,
                        bgcolor: "#fff",
                        borderRadius: 99,
                        fontSize: 12,
                        fontWeight: 800,
                        color: LIGHT.text,
                        "& fieldset": { borderColor: LIGHT.border },
                        "&:hover fieldset": { borderColor: "#cbd5e1" },
                        "&.Mui-focused fieldset": { borderColor: "#128C7E", borderWidth: 1.25 },
                      },
                      "& .MuiSelect-select": { py: 0.5, pl: 1.35 },
                    }}
                  >
                    {CHAT_STATUS_OPTIONS.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </TextField>
	                <Tooltip title="Patient order history">
	                  <IconButton
	                    onClick={() => loadOrderHistory(activeP10)}
	                    disabled={!hasActiveChat || historyLoading}
	                    sx={{
	                      width: 34,
	                      height: 34,
	                      bgcolor: "#fff",
	                      border: `1px solid ${LIGHT.border}`,
	                      color: historyOpen ? "#128C7E" : LIGHT.subtext,
	                      "&:hover": { bgcolor: "#f8fafc", color: "#128C7E" },
	                      "&.Mui-disabled": { color: LIGHT.muted, bgcolor: "#f8fafc" },
	                    }}
	                  >
	                    {historyLoading && historyOpen ? (
	                      <CircularProgress size={16} sx={{ color: "#128C7E" }} />
	                    ) : (
	                      <HistoryIcon sx={{ fontSize: 18 }} />
	                    )}
	                  </IconButton>
	                </Tooltip>
	                <Tooltip title="Internal notes">
	                  <IconButton
	                    onClick={async (event) => {
	                      const p10 = activeP10;
	                      setNotesAnchorEl(event.currentTarget);
	                      if (!p10) return;
	                      setNotesError("");
	                      setNotesLoading(true);
	                      try {
	                        const params = new URLSearchParams({ phone: p10, ...getWhatsAppAccessPayload() });
	                        const data = await api(`/api/whatsapp/internal-notes?${params.toString()}`);
	                        setNotesByPhone((prev) => ({ ...prev, [p10]: Array.isArray(data?.notes) ? data.notes : [] }));
	                      } catch (error) {
	                        setNotesError(extractApiErrorMessage(error, "Failed to load notes"));
	                      } finally {
	                        setNotesLoading(false);
	                      }
	                    }}
	                    disabled={!hasActiveChat}
	                    sx={{
	                      width: 34,
	                      height: 34,
	                      bgcolor: "#fff",
	                      border: `1px solid ${LIGHT.border}`,
	                      color: notesAnchorEl ? "#128C7E" : LIGHT.subtext,
	                      "&:hover": { bgcolor: "#f8fafc", color: "#128C7E" },
	                      "&.Mui-disabled": { color: LIGHT.muted, bgcolor: "#f8fafc" },
	                    }}
	                  >
		                    <NotesIcon sx={{ fontSize: 18 }} />
	                  </IconButton>
	                </Tooltip>
	                <Tooltip title="Search messages">
	                  <IconButton
	                    onClick={() => {
	                      setMessageSearchOpen((v) => !v);
	                      setMessageSearchQuery("");
	                    }}
	                    sx={{
	                      width: 34,
	                      height: 34,
	                      bgcolor: "#fff",
	                      border: `1px solid ${LIGHT.border}`,
	                      color: messageSearchOpen ? "#128C7E" : LIGHT.subtext,
	                      "&:hover": { bgcolor: "#f8fafc", color: "#128C7E" },
	                    }}
	                  >
		                    <SearchIcon sx={{ fontSize: 18 }} />
	                  </IconButton>
	                </Tooltip>
	                <Popover
	                  open={Boolean(notesAnchorEl)}
	                  anchorEl={notesAnchorEl}
	                  onClose={() => setNotesAnchorEl(null)}
	                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
	                  transformOrigin={{ vertical: "top", horizontal: "right" }}
	                  PaperProps={{
	                    sx: {
	                      width: 380,
	                      maxWidth: "calc(100vw - 24px)",
	                      borderRadius: 2,
	                      border: `1px solid ${LIGHT.border}`,
	                      boxShadow: "0 18px 48px rgba(15,23,42,0.18)",
	                      overflow: "hidden",
	                    },
	                  }}
	                >
	                  <Stack>
	                    <Box sx={{ px: 1.5, py: 1.35, bgcolor: "#fff", borderBottom: `1px solid ${LIGHT.border}` }}>
	                      <Stack direction="row" alignItems="center" spacing={1}>
	                        <Box
	                          sx={{
	                            width: 34,
	                            height: 34,
	                            borderRadius: "50%",
	                            display: "grid",
	                            placeItems: "center",
	                            bgcolor: "rgba(18,140,126,0.1)",
	                            color: "#128C7E",
	                            flexShrink: 0,
	                          }}
	                        >
	                          <NotesIcon sx={{ fontSize: 18 }} />
	                        </Box>
	                        <Box sx={{ minWidth: 0, flex: 1 }}>
	                          <Typography sx={{ fontSize: 14, fontWeight: 700, color: LIGHT.text }}>
	                            Internal notes
	                          </Typography>
	                          <Typography sx={{ fontSize: 12, color: LIGHT.subtext }} noWrap>
	                            {activeHeaderTitle || "Customer"} {activeP10 ? `(${activeP10})` : ""}
	                          </Typography>
	                        </Box>
	                        <IconButton
	                          size="small"
	                          onClick={() => setNotesAnchorEl(null)}
	                          sx={{ color: LIGHT.subtext, "&:hover": { color: LIGHT.text, bgcolor: "#eef2f7" } }}
	                        >
	                          <CloseIcon sx={{ fontSize: 18 }} />
	                        </IconButton>
	                      </Stack>
	                    </Box>
	                    <Stack spacing={1.25} sx={{ p: 1.5 }}>
	                    <TextField
	                      fullWidth
	                      multiline
	                      minRows={3}
	                      maxRows={5}
	                      size="small"
	                      placeholder="Type a private note for your team..."
	                      value={noteDraft}
	                      onChange={(event) => setNoteDraft(event.target.value)}
	                      sx={{
	                        "& .MuiOutlinedInput-root": {
	                          fontSize: 13,
	                          bgcolor: "#fbfcfe",
	                          borderRadius: 2,
	                          alignItems: "flex-start",
	                          "& fieldset": { borderColor: "#d9e2ec" },
	                          "&:hover fieldset": { borderColor: "#b8c7d6" },
	                          "&.Mui-focused fieldset": { borderColor: "#128C7E", borderWidth: 1.5 },
	                        },
	                      }}
	                    />
	                    <Stack direction="row" alignItems="center" justifyContent="space-between">
	                      <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
	                        {(notesByPhone[activeP10] || []).length} saved
	                      </Typography>
	                      <Button
	                        variant="contained"
	                        size="small"
	                        disabled={!noteDraft.trim() || !activeP10 || notesSaving}
	                        onClick={async () => {
	                          const text = noteDraft.trim();
	                          if (!text || !activeP10) return;
	                          const p10 = activeP10;
	                          setNotesSaving(true);
	                          setNotesError("");
	                          try {
	                            const data = await api("/api/whatsapp/internal-notes", {
	                              method: "POST",
	                              body: JSON.stringify({
	                                phone: p10,
	                                text,
	                                ...getWhatsAppAccessPayload(),
	                              }),
	                            });
	                            setNotesByPhone((prev) => ({
	                              ...prev,
	                              [p10]: [data.note, ...(prev[p10] || [])].filter(Boolean),
	                            }));
	                            setNoteDraft("");
	                          } catch (error) {
	                            setNotesError(extractApiErrorMessage(error, "Failed to save note"));
	                          } finally {
	                            setNotesSaving(false);
	                          }
	                          }}
	                        sx={{
	                          textTransform: "none",
	                          fontWeight: 700,
	                          bgcolor: "#128C7E",
	                          borderRadius: 99,
	                          px: 1.75,
	                          boxShadow: "none",
	                          "&:hover": { bgcolor: "#0f766e", boxShadow: "none" },
	                        }}
	                      >
	                        {notesSaving ? "Saving..." : "Save note"}
	                      </Button>
	                      </Stack>
	                      <Divider />
	                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: LIGHT.text }}>
	                        Saved notes
	                      </Typography>
	                    <Stack spacing={1} sx={{ maxHeight: 240, overflow: "auto", pr: 0.25 }}>
	                      {notesError && (
	                        <Alert severity="error" sx={{ py: 0, fontSize: 12 }}>
	                          {notesError}
	                        </Alert>
	                      )}
	                      {notesLoading ? (
	                        <Stack alignItems="center" sx={{ py: 2 }}>
	                          <CircularProgress size={18} />
	                        </Stack>
	                      ) : (notesByPhone[activeP10] || []).length ? (
	                        (notesByPhone[activeP10] || []).map((note) => (
	                          <Box
	                            key={note._id || note.id}
	                            sx={{
	                              p: 1.2,
	                              borderRadius: 2,
	                              bgcolor: "#fbfcfe",
	                              border: `1px solid ${LIGHT.border}`,
	                              borderLeft: "3px solid #128C7E",
	                            }}
	                          >
	                            <Typography sx={{ fontSize: 13, color: LIGHT.text, whiteSpace: "pre-wrap" }}>
	                              {note.text}
	                            </Typography>
	                            <Typography sx={{ mt: 0.65, fontSize: 11, color: LIGHT.subtext }}>
	                              {note.createdByName || note.author || "Internal user"} - {new Date(note.createdAt).toLocaleString([], {
	                                day: "2-digit",
	                                month: "short",
	                                hour: "2-digit",
	                                minute: "2-digit",
	                              })}
	                            </Typography>
	                          </Box>
	                        ))
	                      ) : (
	                        <Box
	                          sx={{
	                            py: 2,
	                            px: 1,
	                            borderRadius: 2,
	                            bgcolor: "#f8fafc",
	                            border: `1px dashed ${LIGHT.border}`,
	                            textAlign: "center",
	                          }}
	                        >
	                          <NotesIcon sx={{ fontSize: 22, color: LIGHT.muted, mb: 0.5 }} />
	                          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: LIGHT.text }}>
	                            No notes yet
	                          </Typography>
	                          <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
	                            Add the first internal note for this chat.
	                          </Typography>
	                        </Box>
	                      )}
	                    </Stack>
	                    </Stack>
	                  </Stack>
	                </Popover>
	                <Tooltip title="Raise support ticket">
	                  <IconButton
	                    onClick={openTicketDialog}
	                    disabled={!hasActiveChat}
	                    sx={{
	                      width: 34,
	                      height: 34,
	                      bgcolor: "#fff",
	                      border: `1px solid ${LIGHT.border}`,
	                      color: LIGHT.subtext,
	                      "&:hover": { bgcolor: "#f8fafc", color: "#128C7E" },
	                    }}
	                  >
	                    <ConfirmationNumberOutlinedIcon sx={{ fontSize: 19 }} />
	                  </IconButton>
	                </Tooltip>
	                <Tooltip title="Mark as unread">
	                  <IconButton
	                    onClick={() => markConversationUnread(activeChat?.phone || activeP10)}
	                    sx={{
	                      width: 34,
	                      height: 34,
	                      bgcolor: "#fff",
	                      border: `1px solid ${LIGHT.border}`,
	                      color: LIGHT.subtext,
	                      "&:hover": { bgcolor: "#f8fafc", color: LIGHT.text },
	                    }}
	                  >
		                    <DoneAllIcon sx={{ fontSize: 18 }} />
	                  </IconButton>
	                </Tooltip>
	                <Tooltip title="Create order">
	                  <IconButton
                    onClick={() => setCartOpen(true)}
                    sx={{
                      width: 34,
                      height: 34,
                      bgcolor: "#fff",
                      border: `1px solid ${LIGHT.border}`,
                      color: LIGHT.subtext,
                      "&:hover": { bgcolor: "#f8fafc", color: LIGHT.text },
                    }}
                  >
                    <ShoppingCartIcon sx={{ fontSize: 19 }} />
                  </IconButton>
                </Tooltip>
                <Tooltip title={activeIsFavourite ? "Remove favourite" : "Mark favourite"}>
                  <span>
                    <IconButton
                      aria-disabled={favoriteSaving}
                      aria-busy={favoriteSaving}
                      onClick={() => toggleFavourite(activeChat?.phone || activeP10)}
                      sx={{
                        width: 34,
                        height: 34,
                        bgcolor: "#fff",
                        border: `1px solid ${LIGHT.border}`,
                        color: activeIsFavourite ? "#f59e0b" : LIGHT.subtext,
                        ...(favoriteSaving ? { cursor: "wait", opacity: 0.6 } : {}),
                        "&:hover": {
                          bgcolor: "#f8fafc",
                          color: activeIsFavourite ? "#d97706" : LIGHT.text,
                        },
                      }}
                    >
                      {activeIsFavourite ? (
                        <StarIcon sx={{ fontSize: 19 }} />
                      ) : (
                        <StarBorderIcon sx={{ fontSize: 19 }} />
                      )}
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
	            </Box>

            {hasPinnedMessage(activePinnedMessage) && (
              <Box
                sx={{
                  px: 2,
                  py: 0.85,
                  bgcolor: "#fff",
                  borderBottom: `1px solid ${LIGHT.border}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  zIndex: 2,
                  flexShrink: 0,
                }}
              >
                <PushPinIcon sx={{ fontSize: 17, color: "#128C7E", flexShrink: 0 }} />
                <Box
                  onClick={() => scrollToPinnedMessage(activePinnedMessage)}
                  sx={{ minWidth: 0, flex: 1, cursor: "pointer" }}
                >
                  <Typography sx={{ fontSize: 12, fontWeight: 800, color: "#128C7E", lineHeight: 1.15 }}>
                    Pinned message
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 13, color: LIGHT.text }}>
                    {pinnedMessagePreview(activePinnedMessage)}
                  </Typography>
                </Box>
                <Tooltip title="Unpin">
                  <span>
                    <IconButton
                      size="small"
                      disabled={pinningMessage}
                      onClick={unpinMessageFromTop}
                      sx={{ color: LIGHT.subtext }}
                    >
                      <CloseIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Box>
            )}

            {messageSearchOpen && (
              <Box
                sx={{
                  px: 2,
                  py: 1,
                  bgcolor: "#fff",
                  borderBottom: `1px solid ${LIGHT.border}`,
                  zIndex: 2,
                  flexShrink: 0,
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <TextField
                    autoFocus
                    size="small"
                    fullWidth
                    value={messageSearchQuery}
                    onChange={(e) => setMessageSearchQuery(e.target.value)}
                    placeholder="Search messages"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon sx={{ fontSize: 17, color: LIGHT.subtext }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        bgcolor: LIGHT.searchBg,
                        borderRadius: 2,
                        fontSize: 13.5,
                        "& fieldset": { borderColor: LIGHT.border },
                        "&.Mui-focused fieldset": { borderColor: "#128C7E", borderWidth: 1.5 },
                      },
                    }}
                  />
                  <Typography sx={{ minWidth: 46, textAlign: "center", fontSize: 12, color: LIGHT.subtext, fontVariantNumeric: "tabular-nums" }}>
                    {messageSearchMatches.length ? `${messageSearchIndex + 1}/${messageSearchMatches.length}` : "0/0"}
                  </Typography>
                  <Button size="small" disabled={!messageSearchMatches.length} onClick={() => goToMessageSearchMatch(-1)} sx={{ minWidth: 42, textTransform: "none" }}>
                    Prev
                  </Button>
                  <Button size="small" disabled={!messageSearchMatches.length} onClick={() => goToMessageSearchMatch(1)} sx={{ minWidth: 42, textTransform: "none" }}>
                    Next
                  </Button>
                  <IconButton size="small" onClick={() => { setMessageSearchOpen(false); setMessageSearchQuery(""); }} sx={{ color: LIGHT.subtext }}>
                    <CloseIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Stack>
              </Box>
            )}

            {/* Messages area */}
            <Box
              flex={1}
              ref={chatScrollRef}
              p={2}
              overflow="auto"
              onScroll={onChatScroll}
              sx={{
                zIndex: 1, position: "relative",
                "&::-webkit-scrollbar": { width: 6 },
                "&::-webkit-scrollbar-thumb": { bgcolor: "#c7ced6", borderRadius: 3 },
              }}
            >
              {loadingMessages ? (
                <Stack alignItems="center" mt={8}><CircularProgress size={24} sx={{ color: "#25D366" }} /></Stack>
              ) : (
                <Stack spacing={0.5}>
                  {loadingOlder && (
                    <Stack alignItems="center" mb={1}>
                      <CircularProgress size={16} sx={{ color: "#25D366" }} />
                    </Stack>
                  )}
                  {!!chatError && (
                    <Box sx={{
                      bgcolor: "#fff1f0", border: "1px solid #f4c7c3",
                      borderRadius: 2, px: 2, py: 1, mb: 1, backdropFilter: "blur(4px)",
                    }}>
                      <Typography sx={{ fontSize: 13, color: "#EA4335" }}>{chatError}</Typography>
                    </Box>
                  )}

                  {groupedMessages.map((item) => {
                    if (item.type === "separator") {
                      return <DateSeparator key={item.key} date={item.label} />;
                    }

                    const { msg } = item;
                    const isOutbound = String(msg.direction || "").toUpperCase() === "OUTBOUND";
                    const cutoff = openedCutoffRef.current || 0;
                    const ts = new Date(msg.timestamp || msg.createdAt || 0).getTime();
                    const wasUnread = !isOutbound && cutoff && ts > cutoff;
                    const isTemplate = String(msg?.type || "").toLowerCase() === "template";
                    const bubbleText = messageBodyText(msg);
                    const bubbleLinkUrl = leadingMessageUrl(bubbleText);
                    const hasMedia = hasMessageMedia(msg);
                    const bubbleFallback = messageBodyFallback(msg);
                    const searchKey = msgKey(msg);
                    const isSearchMatch = !!messageSearchTerm && currentMessageSearchKey === searchKey;
                    const isPinnedHighlight = pinnedHighlightKey === searchKey;
                    const canRetryText = isOutbound && normalizeStatus(msg?.status) === "failed" && String(msg?.type || "text").toLowerCase() === "text";
                    const isRetryingText = retryingMessageIds.has(searchKey);

	                    return (
	                      <Box
	                        key={item.key}
                          ref={(node) => {
                            if (node) messageSearchRefs.current.set(searchKey, node);
                            else messageSearchRefs.current.delete(searchKey);
                          }}
	                        sx={{
	                          display: "flex",
	                          justifyContent: isOutbound ? "flex-end" : "flex-start",
                            alignItems: "center",
                            gap: 0.5,
	                          px: 1,
                            py: isSearchMatch ? 0.35 : 0,
                            borderRadius: 2,
                            outline: (isSearchMatch || isPinnedHighlight) ? "2px solid #f59e0b" : "2px solid transparent",
                            outlineOffset: 2,
	                          animation: "fadeSlideIn 0.18s ease-out",
                            transition: "outline-color 0.16s ease, padding 0.16s ease",
                          "@keyframes fadeSlideIn": {
                            from: { opacity: 0, transform: "translateY(6px)" },
                            to: { opacity: 1, transform: "translateY(0)" },
                          },
	                        }}
	                      >
                          {isOutbound && (
                            <Tooltip title="Reply">
                              <IconButton
                                size="small"
                                onClick={() => setReplyingTo(msg)}
                                sx={{
                                  width: 28,
                                  height: 28,
                                  color: LIGHT.subtext,
                                  bgcolor: "rgba(255,255,255,0.75)",
                                  border: `1px solid ${LIGHT.border}`,
                                  "&:hover": { bgcolor: "#fff", color: "#128C7E" },
                                }}
                              >
                                <ReplyIcon sx={{ fontSize: 16, transform: "scaleX(-1)" }} />
                              </IconButton>
                            </Tooltip>
                          )}
	                        <Box
	                          sx={{
	                            maxWidth: 520,
                            position: "relative",
                            "&::before": isOutbound ? {} : {
                              content: '""',
                              position: "absolute",
                              left: -6,
                              top: 0,
                              width: 0, height: 0,
                              borderStyle: "solid",
                              borderWidth: "0 8px 8px 0",
                              borderColor: `transparent ${wasUnread ? LIGHT.unreadIncomingBubble : LIGHT.incomingBubble} transparent transparent`,
                            },
                            "&::after": !isOutbound ? {} : {
                              content: '""',
                              position: "absolute",
                              right: -6,
                              top: 0,
                              width: 0, height: 0,
                              borderStyle: "solid",
                              borderWidth: "0 0 8px 8px",
                              borderColor: `transparent transparent transparent ${wasUnread ? LIGHT.unreadOutgoingBubble : LIGHT.outgoingBubble}`,
                            },
                          }}
                        >
                          <Paper
                            elevation={0}
                            sx={{
                              px: 1.25,
                              pt: 0.75,
                              pb: 0.25,
                              pr: 3.75,
                              position: "relative",
                              bgcolor: isOutbound
                                ? wasUnread ? LIGHT.unreadOutgoingBubble : LIGHT.outgoingBubble
                                : wasUnread ? LIGHT.unreadIncomingBubble : LIGHT.incomingBubble,
                              borderRadius: isOutbound
                                ? "12px 12px 2px 12px"
                                : "12px 12px 12px 2px",
                              boxShadow: "0 1px 2px rgba(16,24,40,0.08)",
                              border: `1px solid ${LIGHT.border}`,
                              transition: "background 0.2s",
	                            }}
	                          >
                              <Tooltip title="More">
                                <IconButton
                                  size="small"
                                  onClick={(event) => {
                                    setMessageMenuAnchor(event.currentTarget);
                                    setMessageMenuMsg(msg);
                                  }}
                                  sx={{
                                    position: "absolute",
                                    top: 2,
                                    right: 2,
                                    width: 24,
                                    height: 24,
                                    p: 0.2,
                                    color: LIGHT.subtext,
                                    bgcolor: "rgba(255,255,255,0.35)",
                                    "&:hover": { bgcolor: "rgba(255,255,255,0.75)", color: LIGHT.text },
                                  }}
                                >
                                  <MoreVertIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                              <ReplyQuote reply={msg?.replyTo} compact customerLabel={activeCustomerReplyLabel} />
	                            {isTemplate ? (
	                              <TemplateBubble msg={msg} onPreview={setMediaPreview} />
	                            ) : (
                              <>
                                {!!bubbleText && (
                                  <Typography
                                    component={bubbleLinkUrl ? "button" : "p"}
                                    onClick={bubbleLinkUrl ? () => window.open(bubbleLinkUrl, "_blank", "noopener,noreferrer") : undefined}
                                    sx={{
                                      m: 0,
                                      p: 0,
                                      border: 0,
                                      bgcolor: "transparent",
                                      textAlign: "left",
                                      fontSize: 14.5,
                                      whiteSpace: "pre-wrap",
                                      color: bubbleLinkUrl ? "#1d4ed8" : LIGHT.text,
                                      lineHeight: 1.55,
                                      wordBreak: "break-word",
                                      cursor: bubbleLinkUrl ? "pointer" : "inherit",
                                      textDecoration: bubbleLinkUrl ? "underline" : "none",
                                      fontFamily: "inherit",
                                    }}
                                  >
                                    {bubbleText}
                                  </Typography>
                                )}
                                {hasMedia && <MessageMedia msg={msg} isNearBottomRef={isNearBottomRef} bottomRef={bottomRef} onPreview={setMediaPreview} />}
                                {!bubbleText && !hasMedia && (
                                  <Typography
                                    component="p"
                                    sx={{ m: 0, p: 0, fontSize: 14, lineHeight: 1.55, color: LIGHT.subtext, fontStyle: "italic" }}
                                  >
                                    {bubbleFallback}
                                  </Typography>
                                )}
                              </>
                            )}
                            <Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center", mt: 0.25, gap: 0.25 }}>
                              <Typography sx={{ fontSize: 11, color: LIGHT.subtext, lineHeight: 1 }}>
                                {formatTime(msg.timestamp || msg.createdAt)}
                              </Typography>
                              {canRetryText && (
                                <Tooltip title="Retry failed message">
                                  <span>
                                    <IconButton
                                      size="small"
                                      disabled={isRetryingText}
                                      onClick={() => retryFailedTextMessage(msg)}
                                      sx={{ width: 20, height: 20, p: 0.2, color: "#e74c3c" }}
                                    >
                                      {isRetryingText ? <CircularProgress size={12} /> : <RefreshIcon sx={{ fontSize: 14 }} />}
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              )}
                              {isOutbound && <MessageTicks status={msg.status} />}
                            </Box>
	                          </Paper>
	                        </Box>
                          {!isOutbound && (
                            <Tooltip title="Reply">
                              <IconButton
                                size="small"
                                onClick={() => setReplyingTo(msg)}
                                sx={{
                                  width: 28,
                                  height: 28,
                                  color: LIGHT.subtext,
                                  bgcolor: "rgba(255,255,255,0.75)",
                                  border: `1px solid ${LIGHT.border}`,
                                  "&:hover": { bgcolor: "#fff", color: "#128C7E" },
                                }}
                              >
                                <ReplyIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                          )}
	                      </Box>
	                    );
                  })}
                  <div ref={bottomRef} />
                </Stack>
              )}
            </Box>

            {/* Input bar */}
            <Box
              sx={{
                bgcolor: LIGHT.sidebarHeaderBg,
                px: 1.5, py: 1.25,
                zIndex: 2, flexShrink: 0,
              }}
            >
              {expiredMode ? (
                /* Expired session bar */
                <Box sx={{
                  bgcolor: "rgba(234,67,53,0.08)", border: "1px solid rgba(234,67,53,0.2)",
                  borderRadius: 3, px: 2, py: 1.25,
                  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2,
                }}>
                  <Box>
                    <Typography sx={{ fontSize: 13, color: "#EA4335", fontWeight: 600 }}>Only templates allowed</Typography>
                    <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>Chat window expired. Send a template to reopen the 24h window.</Typography>
                  </Box>
                  <Tooltip title="Send template">
                    <Button
                      variant="contained"
                      size="small"
                      onClick={(e) => { setTplMenuSearch(""); setTplAnchor(e.currentTarget); }}
                      startIcon={<ViewListIcon sx={{ fontSize: 16 }} />}
                      sx={{
                        bgcolor: "#22c55e", color: "#fff", textTransform: "none",
                        fontSize: 13, fontWeight: 600, borderRadius: 99,
                        "&:hover": { bgcolor: "#1ebe5d" },
                        flexShrink: 0,
                        boxShadow: "none",
                      }}
                    >
                      Templates
                    </Button>
                  </Tooltip>
                </Box>
              ) : (
	                <>
                    <ReplyQuote reply={replyingTo} onClear={() => setReplyingTo(null)} customerLabel={activeCustomerReplyLabel} />
	                  {/* Toolbar row */}
                  <Stack
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    mb={0.75}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <ActionPillButton
                      title="Quick replies"
                      label="Quick reply"
                      icon={<FlashOnIcon sx={{ fontSize: 18 }} />}
                      onClick={(e) => setQuickAnchor(e.currentTarget)}
                      disabled={!hasActiveChat}
                    />

                    <ActionPillButton
                      title="Templates"
                      label="Templates"
                      icon={<ViewListIcon sx={{ fontSize: 18 }} />}
                      onClick={(e) => {
                        setTplMenuSearch("");
                        setTplAnchor(e.currentTarget);
                      }}
                      disabled={!hasActiveChat}
                    />

                    <ActionPillButton
                      title="Emoji"
                      label="Emojis"
                      icon={<InsertEmoticonIcon sx={{ fontSize: 18 }} />}
                      onClick={(e) => setEmojiAnchor(e.currentTarget)}
                      disabled={!hasActiveChat}
                    />

                    <ActionPillButton
                      title={fileUploading ? "Uploading..." : "Attach file"}
                      label="Attach File"
                      icon={<AttachFileIcon sx={{ fontSize: 18 }} />}
                      onClick={() => fileRef.current?.click()}
                      disabled={!hasActiveChat || fileUploading}
                      loading={fileUploading}
                    />

                    <ActionPillButton
                      title="Help me write (AI)"
                      label="AI Write"
                      icon={<AutoFixHighIcon sx={{ fontSize: 18 }} />}
                      onClick={helpMeWrite}
                      disabled={!hasActiveChat || helpWriteLoading}
                      loading={helpWriteLoading}
                    />

                    <ActionPillButton
                      title="Rephrase"
                      label="Rephrase"
                      icon={<AutorenewIcon sx={{ fontSize: 18 }} />}
                      onClick={openRephraseDialog}
                      disabled={!hasActiveChat || !input.trim()}
                    />

                    <input ref={fileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onPickFile(f); }} />
                  </Stack>

                  {/* Input row */}
                  <Stack direction="row" spacing={1} alignItems="flex-end">
                    <TextField
                      fullWidth
                      multiline
                      minRows={1}
                      maxRows={5}
                      size="small"
                      placeholder="Type a message"
                      value={input}
                      onChange={(e) => {
                        const val = e.target.value;
                        setInput(val);
                        if (activeP10) setDraftFor(activeP10, val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing) {
                          e.preventDefault();
                          sendText();
                        }
                      }}
                      disabled={!hasActiveChat}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          bgcolor: LIGHT.inputBg,
                          borderRadius: 3,
                          color: LIGHT.text,
                          fontSize: 15,
                          "& fieldset": { border: "none" },
                          "&:hover fieldset": { border: "none" },
                          "&.Mui-focused fieldset": { border: "none" },
                          "&.Mui-disabled": { bgcolor: "#eef2f6" },
                        },
                        "& textarea::placeholder": { color: LIGHT.subtext, opacity: 1 },
                        "& textarea": { py: 0.5, lineHeight: 1.55 },
                      }}
                    />
                    <IconButton
                      onClick={sendText}
                      disabled={!hasActiveChat || !input.trim()}
                      sx={{
                        width: 42, height: 42, flexShrink: 0,
                        bgcolor: input.trim() && hasActiveChat ? "#22c55e" : "#dbe4ea",
                        color: input.trim() && hasActiveChat ? "#fff" : LIGHT.subtext,
                        transition: "all 0.2s",
                        "&:hover": { bgcolor: input.trim() && hasActiveChat ? "#16a34a" : "#d3dde5" },
                        "&.Mui-disabled": { bgcolor: LIGHT.inputBg, color: "#3B4A54" },
                        borderRadius: 2,
                      }}
                    >
                      <SendIcon sx={{ fontSize: 20 }} />
                    </IconButton>
                  </Stack>
                </>
              )}
            </Box>
          </>
        )}
      </Box>

      {/* ── Menus ────────────────────────────────────────────────────────────── */}
      <Menu
        anchorEl={messageMenuAnchor}
        open={Boolean(messageMenuAnchor)}
        onClose={() => {
          setMessageMenuAnchor(null);
          setMessageMenuMsg(null);
        }}
        PaperProps={{
          sx: {
            bgcolor: "#fff",
            color: LIGHT.text,
            borderRadius: 2,
            border: `1px solid ${LIGHT.border}`,
            boxShadow: "0 8px 24px rgba(16,24,40,0.12)",
          },
        }}
      >
        <MenuItem
          disabled={!messageMenuMsg || pinningMessage}
          onClick={() => pinMessageToTop(messageMenuMsg)}
          sx={{ fontSize: 14, py: 1.1 }}
        >
          Pin message
        </MenuItem>
        {isCopyableTextMessage(messageMenuMsg) && (
          <MenuItem
            onClick={() => copyMessageText(messageMenuMsg)}
            sx={{ fontSize: 14, py: 1.1 }}
          >
            Copy message
          </MenuItem>
        )}
      </Menu>

      <Menu
        anchorEl={quickAnchor}
        open={Boolean(quickAnchor)}
        onClose={() => setQuickAnchor(null)}
        PaperProps={{
          sx: {
            bgcolor: "#fff", color: LIGHT.text, borderRadius: 2,
            border: `1px solid ${LIGHT.border}`, boxShadow: "0 8px 24px rgba(16,24,40,0.12)",
            minWidth: 260,
          },
        }}
      >
        {QUICK_REPLIES.map((q) => (
          <MenuItem
            key={q}
            onClick={() => { setInput(q); if (activeP10) setDraftFor(activeP10, q); setQuickAnchor(null); }}
            sx={{ fontSize: 14, py: 1.25, "&:hover": { bgcolor: "#f3f4f6" } }}
          >
            {q}
          </MenuItem>
        ))}
      </Menu>

      <Menu
        anchorEl={emojiAnchor}
        open={Boolean(emojiAnchor)}
        onClose={() => setEmojiAnchor(null)}
        PaperProps={{
          sx: {
            bgcolor: "#233138", borderRadius: 2,
            border: `1px solid ${LIGHT.border}`, boxShadow: "0 8px 24px rgba(16,24,40,0.12)",
          },
        }}
      >
        <Box px={1} py={1} display="grid" gridTemplateColumns="repeat(8, 1fr)" gap={0.25} maxWidth={280}>
          {EMOJIS.map((emo) => (
            <Button
              key={emo}
              onClick={() => { insertEmoji(emo); setEmojiAnchor(null); }}
              sx={{ minWidth: 0, p: 0.75, fontSize: 22, lineHeight: 1, borderRadius: 1, "&:hover": { bgcolor: "rgba(255,255,255,0.08)" } }}
            >
              {emo}
            </Button>
          ))}
        </Box>
      </Menu>

      <Menu
        anchorEl={tplAnchor}
        open={Boolean(tplAnchor)}
        onClose={() => setTplAnchor(null)}
        PaperProps={{
          sx: {
            width: 380, maxHeight: 480,
            bgcolor: "#fff", color: LIGHT.text, borderRadius: 2,
            border: `1px solid ${LIGHT.border}`, boxShadow: "0 8px 24px rgba(16,24,40,0.12)",
          },
        }}
      >
        <Box px={1.5} py={1}>
          <TextField
            fullWidth size="small" placeholder="Search templates"
            value={tplMenuSearch} onChange={(e) => setTplMenuSearch(e.target.value)}
            sx={{
              "& .MuiOutlinedInput-root": {
                bgcolor: LIGHT.inputBg, borderRadius: 99, color: LIGHT.text, fontSize: 13,
                "& fieldset": { border: "none" },
              },
              "& input::placeholder": { color: LIGHT.subtext, opacity: 1 },
            }}
          />
        </Box>
        <Divider sx={{ borderColor: LIGHT.border }} />
        {loadingTemplates ? (
          <Box p={3} textAlign="center"><CircularProgress size={20} sx={{ color: "#25D366" }} /></Box>
        ) : filteredApprovedUtilityTemplates.length ? (
          filteredApprovedUtilityTemplates.map((tpl) => {
            const chip = statusChipProps(tpl?.status);
            return (
              <MenuItem
                key={tpl._id || tpl.id || tpl.name}
                onClick={() => { openTemplateComposer(tpl); setTplAnchor(null); }}
                sx={{ alignItems: "flex-start", py: 1.25, "&:hover": { bgcolor: LIGHT.inputBg } }}
              >
                <Box width="100%">
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.4}>
                    <Typography sx={{ fontWeight: 700, fontSize: 13, color: LIGHT.text }}>{tpl.name}</Typography>
                    <Chip size="small" label={chip.label} sx={{ ...chip.sx, height: 18, fontSize: 10 }} />
                  </Stack>
                  <Typography sx={{ fontSize: 12, color: LIGHT.subtext }} noWrap>{pickBodyTextFromTemplate(tpl) || "No body text"}</Typography>
                </Box>
              </MenuItem>
            );
          })
        ) : (
          <Box p={2}><Typography sx={{ fontSize: 13, color: LIGHT.subtext }}>No approved utility templates found.</Typography></Box>
        )}
      </Menu>

      {/* ── Template compose dialog ──────────────────────────────────────────── */}
      <Dialog
        open={tplComposeOpen}
        onClose={() => !tplSending && closeTemplateComposer()}
        fullWidth maxWidth="sm"
        PaperProps={{
          sx: {
            color: LIGHT.text, borderRadius: 3,
            border: `1px solid ${LIGHT.border}`, boxShadow: "0 24px 64px rgba(16,24,40,0.14)",
          },
        }}
      >
        <DialogTitle sx={{ fontSize: 17, fontWeight: 700, pb: 1, color: LIGHT.text, borderBottom: `1px solid ${LIGHT.border}` }}>
          ⚡ Send Template
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {activeTplForSend && (
            <Stack spacing={2} mt={0.5}>
              <Box sx={{ bgcolor: LIGHT.inputBg, borderRadius: 2, px: 2, py: 1.25 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 15, color: LIGHT.text }}>{activeTplForSend.name}</Typography>
                <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>{activeTplForSend.language || "—"}</Typography>
              </Box>
              {extractVarIndexes(pickBodyTextFromTemplate(activeTplForSend)).map((i) => (
                <TextField key={i} fullWidth size="small" label={`Variable ${i}`}
                  value={tplSendVars[String(i)] || ""}
                  onChange={(e) => setTplSendVars((prev) => ({ ...prev, [String(i)]: e.target.value }))}
                  sx={{
                    "& .MuiOutlinedInput-root": { bgcolor: LIGHT.inputBg, color: LIGHT.text, borderRadius: 2, "& fieldset": { borderColor: LIGHT.border }, "&:hover fieldset": { borderColor: "#cbd5e1" }, "&.Mui-focused fieldset": { borderColor: "#22c55e" } },
                    "& label": { color: LIGHT.subtext }, "& label.Mui-focused": { color: "#22c55e" },
                  }}
                />
              ))}
              {extractDynamicUrlButtons(activeTplForSend).map((button, index) => {
                const position = index + 1;
                return (
                  <TextField
                    key={`button-${position}`}
                    fullWidth
                    size="small"
                    label={`${button.text || "Button"} link value`}
                    value={tplButtonVars[String(position)] || ""}
                    onChange={(e) => setTplButtonVars((prev) => ({ ...prev, [String(position)]: e.target.value }))}
                    helperText={button.url}
                    sx={{
                      "& .MuiOutlinedInput-root": { bgcolor: LIGHT.inputBg, color: LIGHT.text, borderRadius: 2, "& fieldset": { borderColor: LIGHT.border }, "&:hover fieldset": { borderColor: "#cbd5e1" }, "&.Mui-focused fieldset": { borderColor: "#22c55e" } },
                      "& label": { color: LIGHT.subtext }, "& label.Mui-focused": { color: "#22c55e" },
                    }}
                  />
                );
              })}
              {!!tplHeaderFormat && (
                <Box sx={{ bgcolor: LIGHT.inputBg, borderRadius: 2, p: 1.5 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 700, mb: 1, color: LIGHT.text }}>Header: {tplHeaderFormat}</Typography>
                  <Button variant="outlined" component="label" size="small"
                    sx={{ borderColor: LIGHT.border, color: LIGHT.subtext, textTransform: "none", borderRadius: 99, "&:hover": { borderColor: "#22c55e", color: "#16a34a" } }}>
                    Choose file
                    <input hidden type="file" accept={acceptForHeaderFormat(tplHeaderFormat)} onChange={(e) => setTplHeaderFile(e.target.files?.[0] || null)} />
                  </Button>
                  {tplHeaderFile && <Typography sx={{ fontSize: 12, color: LIGHT.subtext, mt: 0.75 }}>📎 {tplHeaderFile.name}</Typography>}
                </Box>
              )}
              <Box sx={{ bgcolor: "#f8fafc", borderRadius: 2, px: 1.5, py: 1.25, border: `1px solid ${LIGHT.border}` }}>
                <Typography sx={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", mb: 0.5, textTransform: "uppercase", letterSpacing: "0.5px" }}>Preview</Typography>
                <Typography sx={{ fontSize: 14, whiteSpace: "pre-wrap", color: LIGHT.text, lineHeight: 1.55 }}>{tplSendPreview || "—"}</Typography>
              </Box>
              <Stack direction="row" justifyContent="flex-end" spacing={1}>
                <Button onClick={closeTemplateComposer} disabled={tplSending}
                  sx={{ textTransform: "none", color: LIGHT.subtext, "&:hover": { color: LIGHT.text } }}>Cancel</Button>
                <Button variant="contained" onClick={sendTemplateFromChat} disabled={tplSending}
                  sx={{ bgcolor: "#22c55e", color: "#fff", textTransform: "none", borderRadius: 99, fontWeight: 600, boxShadow: "none", "&:hover": { bgcolor: "#1ebe5d" }, "&.Mui-disabled": { bgcolor: "#dbe4ea", color: LIGHT.subtext } }}>
                  {tplSending ? "Sending…" : "Send template"}
                </Button>
              </Stack>
            </Stack>
          )}
        </DialogContent>
      </Dialog>

      {/* ── New chat dialog ──────────────────────────────────────────────────── */}
      <Dialog
        open={newChatOpen}
        onClose={() => !creatingChat && setNewChatOpen(false)}
        fullWidth maxWidth="sm"
        PaperProps={{
          sx: {
            color: LIGHT.text, borderRadius: 3,
            border: `1px solid ${LIGHT.border}`, boxShadow: "0 24px 64px rgba(16,24,40,0.14)",
          },
        }}
      >
        <DialogTitle sx={{ fontSize: 17, fontWeight: 700, pb: 1, color: LIGHT.text, borderBottom: `1px solid ${LIGHT.border}` }}>
          💬 Start New Chat
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1.5}>
            {[
              <Autocomplete
                freeSolo
                options={newChatLeadOptions}
                loading={newChatLeadLoading}
                value={newChatLeadChoice}
                inputValue={newChatPhone}
                onInputChange={(_, v, reason) => {
                  setNewChatPhone(v || "");
                  if (reason === "input") setNewChatLeadChoice(null);
                  if (reason === "clear") setNewChatLeadChoice(null);
                }}
                onChange={(_, v) => {
                  if (!v) {
                    setNewChatLeadChoice(null);
                    return;
                  }
                  if (typeof v === "string") {
                    setNewChatLeadChoice(null);
                    setNewChatPhone(v);
                    return;
                  }
                  setNewChatLeadChoice(v);
                  setNewChatPhone(v.contactNumber || "");
                }}
                filterOptions={(x) => x}
                getOptionLabel={(o) =>
                  typeof o === "string"
                    ? o
                    : `${o?.name || "Unknown"} (${o?.contactNumber || ""})`
                }
                isOptionEqualToValue={(o, v) =>
                  String(o?.contactNumber || "") === String(v?.contactNumber || "")
                }
                PaperComponent={StableAutocompletePaper}
                ListboxProps={{ style: { maxHeight: 260, overflowY: "auto" } }}
                renderOption={(props, o) => {
                  const { key, ...optionProps } = props;
                  return (
                    <Box
                      component="li"
                      key={key || `${o?._id || ""}_${o?.contactNumber || ""}`}
                      {...optionProps}
                      sx={{
                        fontSize: 13,
                        color: LIGHT.text,
                        "&:hover": { bgcolor: "#f3f4f6 !important" },
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: 13, fontWeight: 600, color: LIGHT.text }}>
                          {o?.name || "Unknown"}
                        </Typography>
                        <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
                          {o?.contactNumber || "-"}
                        </Typography>
                      </Box>
                    </Box>
                  );
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    label="Phone number (or search lead name)"
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        bgcolor: LIGHT.inputBg,
                        color: LIGHT.text,
                        borderRadius: 2,
                        "& fieldset": { borderColor: LIGHT.border },
                        "&:hover fieldset": { borderColor: "#cbd5e1" },
                        "&.Mui-focused fieldset": { borderColor: "#22c55e" },
                      },
                      "& label": { color: LIGHT.subtext },
                      "& label.Mui-focused": { color: "#22c55e" },
                    }}
                  />
                )}
              />,
              <Autocomplete
                options={templateOptions} value={selectedTemplate} onChange={(_, v) => setSelectedTemplate(v)}
                getOptionLabel={(o) => o?.name || ""}
                PaperComponent={StableAutocompletePaper}
                ListboxProps={{ style: { maxHeight: 260, overflowY: "auto" } }}
                renderOption={(props, o, state) => {
                  const { key, ...optionProps } = props;
                  return (
                    <Box
                      component="li"
                      key={key || `${o?._id || o?.id || o?.template_id || o?.name || "tpl"}_${state.index}`}
                      {...optionProps}
                      sx={{ fontSize: 13, color: LIGHT.text, "&:hover": { bgcolor: "#f3f4f6 !important" } }}
                    >
                      {o.name}
                    </Box>
                  );
                }}
                renderInput={(params) => <TextField {...params} size="small" label="Select approved utility template"
                  sx={{ "& .MuiOutlinedInput-root": { bgcolor: LIGHT.inputBg, color: LIGHT.text, borderRadius: 2, "& fieldset": { borderColor: LIGHT.border }, "&.Mui-focused fieldset": { borderColor: "#22c55e" } }, "& label": { color: LIGHT.subtext }, "& label.Mui-focused": { color: "#22c55e" }, "& .MuiSvgIcon-root": { color: LIGHT.subtext } }} />}
              />,
            ].map((el, i) => <Box key={i}>{el}</Box>)}

            {selectedTemplate && (
              <>
                {extractVarIndexes(pickBodyTextFromTemplate(selectedTemplate)).map((i) => (
                  <TextField key={i} fullWidth size="small" label={`Variable ${i}`}
                    value={tplVars[String(i)] || ""}
                    onChange={(e) => setTplVars((prev) => ({ ...prev, [String(i)]: e.target.value }))}
                    sx={{ "& .MuiOutlinedInput-root": { bgcolor: LIGHT.inputBg, color: LIGHT.text, borderRadius: 2, "& fieldset": { borderColor: LIGHT.border }, "&.Mui-focused fieldset": { borderColor: "#22c55e" } }, "& label": { color: LIGHT.subtext }, "& label.Mui-focused": { color: "#22c55e" } }}
                  />
                ))}
                {!!newHeaderFormat && (
                  <Box sx={{ bgcolor: LIGHT.inputBg, borderRadius: 2, p: 1.5 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 700, mb: 1, color: LIGHT.text }}>Header: {newHeaderFormat}</Typography>
                    <Button variant="outlined" component="label" size="small"
                      sx={{ borderColor: LIGHT.border, color: LIGHT.subtext, textTransform: "none", borderRadius: 99, "&:hover": { borderColor: "#22c55e", color: "#16a34a" } }}>
                      Choose file
                      <input hidden type="file" accept={acceptForHeaderFormat(newHeaderFormat)} onChange={(e) => setNewHeaderFile(e.target.files?.[0] || null)} />
                    </Button>
                    {newHeaderFile && <Typography sx={{ fontSize: 12, color: LIGHT.subtext, mt: 0.75 }}>📎 {newHeaderFile.name}</Typography>}
                  </Box>
                )}
                <Box sx={{ bgcolor: "#f8fafc", borderRadius: 2, px: 1.5, py: 1.25, border: `1px solid ${LIGHT.border}` }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", mb: 0.5, textTransform: "uppercase", letterSpacing: "0.5px" }}>Preview</Typography>
                  <Typography sx={{ fontSize: 14, whiteSpace: "pre-wrap", color: LIGHT.text, lineHeight: 1.55 }}>{previewBody || "—"}</Typography>
                </Box>
              </>
            )}
            {!!newChatError && (
              <Box sx={{ bgcolor: "rgba(234,67,53,0.1)", borderRadius: 2, px: 1.5, py: 1, border: "1px solid rgba(234,67,53,0.2)" }}>
                <Typography sx={{ fontSize: 13, color: "#EA4335" }}>{newChatError}</Typography>
              </Box>
            )}
            <Stack direction="row" justifyContent="flex-end" spacing={1}>
              <Button onClick={() => setNewChatOpen(false)} disabled={creatingChat}
                sx={{ textTransform: "none", color: LIGHT.subtext, "&:hover": { color: LIGHT.text } }}>Cancel</Button>
              <Button variant="contained" onClick={startNewChatWithTemplate} disabled={creatingChat}
                sx={{ bgcolor: "#22c55e", color: "#fff", textTransform: "none", borderRadius: 99, fontWeight: 600, boxShadow: "none", "&:hover": { bgcolor: "#1ebe5d" }, "&.Mui-disabled": { bgcolor: "#dbe4ea", color: LIGHT.subtext } }}>
                {creatingChat ? "Sending…" : "Start chat"}
              </Button>
            </Stack>
          </Stack>
        </DialogContent>
      </Dialog>

      {/* ── Attachment preview dialog ───────────────────────────────────────── */}
      <Dialog
        open={attachmentPreviewOpen}
        onClose={() => !fileUploading && closeAttachmentPreview()}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            bgcolor: "#fff",
            color: LIGHT.text,
            borderRadius: 3,
            border: `1px solid ${LIGHT.border}`,
            boxShadow: "0 24px 64px rgba(16,24,40,0.14)",
          },
        }}
      >
        <DialogTitle
          sx={{
            fontSize: 17,
            fontWeight: 700,
            pb: 1,
            color: LIGHT.text,
            borderBottom: `1px solid ${LIGHT.border}`,
          }}
        >
          Preview attachment
        </DialogTitle>

        <DialogContent sx={{ pt: 2 }}>
          {attachmentPreviewMsg ? (
            <Box
              sx={{
                bgcolor: "#f8fafc",
                borderRadius: 3,
                border: `1px solid ${LIGHT.border}`,
                p: 2,
                mb: 2,
              }}
            >
              <MessageMedia
                msg={attachmentPreviewMsg}
                isNearBottomRef={{ current: false }}
                bottomRef={{ current: null }}
                onPreview={setMediaPreview}
              />
              {!!pendingAttachment?.filename && (
                <Typography sx={{ mt: 1, fontSize: 13, color: LIGHT.subtext }}>
                  {pendingAttachment.filename}
                </Typography>
              )}
            </Box>
          ) : null}

          <TextField
            fullWidth
            multiline
            minRows={2}
            maxRows={4}
            size="small"
            label="Caption (optional)"
            value={pendingAttachment?.caption || ""}
            onChange={(e) =>
              setPendingAttachment((prev) =>
                prev ? { ...prev, caption: e.target.value } : prev
              )
            }
            sx={{
              "& .MuiOutlinedInput-root": {
                bgcolor: LIGHT.inputBg,
                color: LIGHT.text,
                borderRadius: 2,
                "& fieldset": { borderColor: LIGHT.border },
                "&.Mui-focused fieldset": { borderColor: "#22c55e" },
              },
              "& label": { color: LIGHT.subtext },
              "& label.Mui-focused": { color: "#22c55e" },
            }}
          />

          <Stack direction="row" justifyContent="flex-end" spacing={1.25} mt={2}>
            <Button
              onClick={closeAttachmentPreview}
              disabled={fileUploading}
              sx={{
                textTransform: "none",
                color: LIGHT.subtext,
                "&:hover": { color: LIGHT.text },
              }}
            >
              Cancel
            </Button>

            <Button
              variant="contained"
              onClick={sendPendingAttachment}
              disabled={fileUploading || !pendingAttachment?.file}
              startIcon={
                fileUploading ? (
                  <CircularProgress size={16} sx={{ color: "#fff" }} />
                ) : (
                  <SendIcon sx={{ fontSize: 16 }} />
                )
              }
              sx={{
                bgcolor: "#22c55e",
                color: "#fff",
                textTransform: "none",
                fontWeight: 700,
                borderRadius: 99,
                px: 2,
                boxShadow: "none",
                "&:hover": { bgcolor: "#1ebe5d", boxShadow: "none" },
              }}
            >
              Send
            </Button>
          </Stack>
        </DialogContent>
      </Dialog>

      {/* ── Rephrase dialog ──────────────────────────────────────────────────── */}
      <Dialog
        open={rephraseOpen}
        onClose={() => !rephraseLoading && setRephraseOpen(false)}
        fullWidth maxWidth="xs"
        PaperProps={{
          sx: {
            color: LIGHT.text, borderRadius: 3,
            border: `1px solid ${LIGHT.border}`, boxShadow: "0 24px 64px rgba(16,24,40,0.14)",
          },
        }}
      >
        <DialogTitle sx={{ fontSize: 17, fontWeight: 700, pb: 1, color: LIGHT.text, borderBottom: `1px solid ${LIGHT.border}` }}>
          ✨ Rephrase Message
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1.5}>
            <Autocomplete
              options={["professional", "friendly", "empathetic", "short", "formal"]}
              value={rephraseStyle}
              onChange={(_, v) => setRephraseStyle(v || "professional")}
              PaperComponent={({ children }) => <Box sx={{ bgcolor: LIGHT.inputBg, borderRadius: 2, border: `1px solid ${LIGHT.border}`, color: LIGHT.text }}>{children}</Box>}
              renderOption={(props, o) => <Box component="li" {...props} sx={{ fontSize: 13, color: LIGHT.text, textTransform: "capitalize", "&:hover": { bgcolor: "#f3f4f6 !important" } }}>{o}</Box>}
              renderInput={(params) => <TextField {...params} size="small" label="Style"
                sx={{ "& .MuiOutlinedInput-root": { bgcolor: LIGHT.inputBg, color: LIGHT.text, borderRadius: 2, "& fieldset": { borderColor: LIGHT.border }, "&.Mui-focused fieldset": { borderColor: "#22c55e" } }, "& label": { color: LIGHT.subtext }, "& label.Mui-focused": { color: "#22c55e" }, "& .MuiSvgIcon-root": { color: LIGHT.subtext } }} />}
            />
            <Stack direction="row" justifyContent="flex-end" spacing={1}>
              <Button onClick={() => setRephraseOpen(false)} disabled={rephraseLoading}
                sx={{ textTransform: "none", color: LIGHT.subtext, "&:hover": { color: LIGHT.text } }}>Cancel</Button>
              <Button variant="contained" onClick={doRephrase} disabled={rephraseLoading}
                sx={{ bgcolor: "#22c55e", color: "#fff", textTransform: "none", borderRadius: 99, fontWeight: 600, boxShadow: "none", "&:hover": { bgcolor: "#1ebe5d" }, "&.Mui-disabled": { bgcolor: "#dbe4ea", color: LIGHT.subtext } }}>
                {rephraseLoading ? "Rephrasing…" : "Apply"}
              </Button>
            </Stack>
          </Stack>
        </DialogContent>
      </Dialog>

      <WhatsAppCartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        chatWidthPx={0}
        phone10={activeP10}
        leadName={activeHeaderTitle}
      />

      <Dialog open={ticketDialogOpen} onClose={() => !ticketSubmitting && setTicketDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ pb: 1, fontSize: 18, fontWeight: 800 }}>Raise support ticket</DialogTitle>
        <DialogContent sx={{ pt: "12px !important" }}>
          <Stack spacing={2}>
            <Box>
              <Typography sx={{ fontSize: 13, fontWeight: 700, color: LIGHT.text }}>{activeHeaderTitle || "Customer"}</Typography>
              <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>{activeP10}</Typography>
            </Box>
            {ticketError && <Alert severity="error">{ticketError}</Alert>}
            {ticketResult?.duplicate && (
              <Alert
                severity="info"
                action={
                  <Button color="inherit" size="small" onClick={() => { setTicketDialogOpen(false); navigate("/escalations"); }} sx={{ textTransform: "none", fontWeight: 800 }}>
                    View progress
                  </Button>
                }
              >
                Ticket already exists for this order. Your escalation note was added to{" "}
                <Box component="span" sx={{ fontWeight: 800 }}>{ticketResult.ticket?.ticketNo || "the existing ticket"}</Box>
                {ticketResult.ticket?.status ? ` (${ticketResult.ticket.status})` : ""}.
              </Alert>
            )}
            {historyLoading ? (
              <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 2 }}><CircularProgress size={18} /><Typography sx={{ fontSize: 13 }}>Loading orders...</Typography></Stack>
            ) : (
              <TextField select label="Order" value={ticketForm.orderSourceId} onChange={(event) => { setTicketResult(null); setTicketForm((current) => ({ ...current, orderSourceId: event.target.value })); }} fullWidth size="small">
                {currentHistoryOrders.map((order) => (
                  <MenuItem key={order.id} value={String(order.id)}>
                    {order.name} · {formatOrderDate(order.created_at)} · {formatMoney(order.totalAmount)}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {!historyLoading && !currentHistoryOrders.length && <Alert severity="warning">No Shopify orders were found for this phone number.</Alert>}
            <TextField select label="Ticket type" value={ticketForm.type} onChange={(event) => { const type = event.target.value; setTicketResult(null); setTicketForm((current) => ({ ...current, type, category: TICKET_CATEGORIES[type][0].value })); }} fullWidth size="small">
              <MenuItem value="confirmation">Confirmation</MenuItem><MenuItem value="pre">Pre-Delivery</MenuItem><MenuItem value="post">Post-Delivery</MenuItem>
            </TextField>
            <TextField select label="Issue category" value={ticketForm.category} onChange={(event) => { setTicketResult(null); setTicketForm((current) => ({ ...current, category: event.target.value })); }} fullWidth size="small">
              {TICKET_CATEGORIES[ticketForm.type].map((category) => <MenuItem key={category.value} value={category.value}>{category.label}</MenuItem>)}
            </TextField>
            <TextField select label="Priority" value={ticketForm.priority} onChange={(event) => { setTicketResult(null); setTicketForm((current) => ({ ...current, priority: event.target.value })); }} fullWidth size="small">
              <MenuItem value="low">Low</MenuItem><MenuItem value="medium">Medium</MenuItem><MenuItem value="high">High</MenuItem>
            </TextField>
            <TextField label="Issue details" value={ticketForm.summary} onChange={(event) => { setTicketResult(null); setTicketForm((current) => ({ ...current, summary: event.target.value })); }} multiline minRows={3} fullWidth placeholder="Describe what Customer Support needs to handle" />
            <Stack direction="row" justifyContent="flex-end" spacing={1}>
              <Button onClick={() => setTicketDialogOpen(false)} disabled={ticketSubmitting} sx={{ textTransform: "none" }}>Cancel</Button>
              <Button variant="contained" onClick={submitSupportTicket} disabled={ticketSubmitting || !ticketForm.orderSourceId || !ticketForm.summary.trim()} sx={{ bgcolor: "#128C7E", textTransform: "none", boxShadow: "none", "&:hover": { bgcolor: "#0f766e", boxShadow: "none" } }}>
                {ticketSubmitting ? "Creating..." : "Raise ticket"}
              </Button>
            </Stack>
          </Stack>
        </DialogContent>
      </Dialog>

      <Drawer
        anchor="right"
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 460 },
            maxWidth: "100vw",
            bgcolor: "#f8fafc",
            color: LIGHT.text,
            borderLeft: `1px solid ${LIGHT.border}`,
          },
        }}
      >
        <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
          <Box sx={{ px: 2, py: 1.75, bgcolor: "#fff", borderBottom: `1px solid ${LIGHT.border}` }}>
            <Stack direction="row" alignItems="center" spacing={1.25}>
              <Box
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(18,140,126,0.1)",
                  color: "#128C7E",
                  flexShrink: 0,
                }}
              >
                <HistoryIcon sx={{ fontSize: 20 }} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontSize: 16, fontWeight: 800, color: LIGHT.text }}>
                  Patient order history
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: LIGHT.subtext }} noWrap>
                  {activeHeaderTitle || "Customer"} {activeP10 ? `(${activeP10})` : ""}
                </Typography>
              </Box>
              <Tooltip title="Refresh from Shopify">
                <span>
                  <IconButton
                    size="small"
                    onClick={() => loadOrderHistory(activeP10, { force: true })}
                    disabled={!activeP10 || historyLoading}
                    sx={{ color: LIGHT.subtext, "&:hover": { color: "#128C7E", bgcolor: "#ecfdf5" } }}
                  >
                    <RefreshIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </span>
              </Tooltip>
              <IconButton
                size="small"
                onClick={() => setHistoryOpen(false)}
                sx={{ color: LIGHT.subtext, "&:hover": { color: LIGHT.text, bgcolor: "#eef2f7" } }}
              >
                <CloseIcon sx={{ fontSize: 19 }} />
              </IconButton>
            </Stack>
          </Box>

          <Box sx={{ flex: 1, overflow: "auto", p: 2 }}>
            {historyError && (
              <Alert severity="error" sx={{ mb: 1.5, fontSize: 12.5 }}>
                {historyError}
              </Alert>
            )}

            {historyLoading ? (
              <Stack alignItems="center" justifyContent="center" spacing={1.25} sx={{ py: 8 }}>
                <CircularProgress size={24} sx={{ color: "#128C7E" }} />
                <Typography sx={{ fontSize: 13, color: LIGHT.subtext }}>Loading Shopify history...</Typography>
              </Stack>
            ) : currentHistoryCustomer ? (
              <Stack spacing={1.5}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    border: `1px solid ${LIGHT.border}`,
                    bgcolor: "#fff",
                  }}
                >
                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: LIGHT.text }} noWrap>
                    {currentHistoryCustomer.name || activeHeaderTitle || "Shopify customer"}
                  </Typography>
                  <Typography sx={{ mt: 0.25, fontSize: 12, color: LIGHT.subtext }}>
                    Last order: {formatOrderDate(currentHistoryCustomer.lastOrderDate)}
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                    <Box sx={{ flex: 1, p: 1, borderRadius: 1.5, bgcolor: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                      <Typography sx={{ fontSize: 11, color: "#166534", fontWeight: 700 }}>Orders</Typography>
                      <Typography sx={{ fontSize: 18, color: "#14532d", fontWeight: 900 }}>
                        {currentHistoryCustomer.totalOrders || currentHistoryOrders.length}
                      </Typography>
                    </Box>
                    <Box sx={{ flex: 1, p: 1, borderRadius: 1.5, bgcolor: "#eff6ff", border: "1px solid #bfdbfe" }}>
                      <Typography sx={{ fontSize: 11, color: "#1d4ed8", fontWeight: 700 }}>Total spent</Typography>
                      <Typography sx={{ fontSize: 18, color: "#1e3a8a", fontWeight: 900 }}>
                        {formatMoney(currentHistorySpent)}
                      </Typography>
                    </Box>
                    <Box sx={{ flex: 1, p: 1, borderRadius: 1.5, bgcolor: "#fff7ed", border: "1px solid #fed7aa" }}>
                      <Typography sx={{ fontSize: 11, color: "#c2410c", fontWeight: 700 }}>Payment</Typography>
                      <Typography sx={{ fontSize: 13, color: "#7c2d12", fontWeight: 800 }} noWrap>
                        {currentHistoryCustomer.lastOrderPaymentStatus || "N/A"}
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>

                {currentHistoryOrders.length ? (
                  currentHistoryOrders.map((order, index) => {
                    const orderKey = String(order?.id || order?.name || index);
                    const expanded = Boolean(expandedHistoryOrders[orderKey]);
                    const lineItems = Array.isArray(order?.lineItems) ? order.lineItems : [];
                    const trackingLink = getTrackingLink(order);
                    return (
                      <Paper
                        key={orderKey}
                        elevation={0}
                        sx={{
                          borderRadius: 2,
                          border: `1px solid ${LIGHT.border}`,
                          bgcolor: "#fff",
                          overflow: "hidden",
                        }}
                      >
                        <Box sx={{ p: 1.5 }}>
                          <Stack direction="row" alignItems="flex-start" spacing={1.1}>
                            <Box
                              sx={{
                                mt: 0.1,
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                display: "grid",
                                placeItems: "center",
                                bgcolor: "#eef2ff",
                                color: "#4338ca",
                                flexShrink: 0,
                              }}
                            >
                              <ReceiptLongIcon sx={{ fontSize: 17 }} />
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                                <Typography sx={{ fontSize: 14, fontWeight: 800, color: LIGHT.text }} noWrap>
                                  {order?.name || `Order ${index + 1}`}
                                </Typography>
                                <Typography sx={{ fontSize: 14, fontWeight: 900, color: "#111827", flexShrink: 0 }}>
                                  {formatMoney(order?.totalAmount)}
                                </Typography>
                              </Stack>
                              <Typography sx={{ mt: 0.25, fontSize: 12, color: LIGHT.subtext }}>
                                {formatOrderDate(order?.created_at)}
                              </Typography>
                              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                                <Chip
                                  size="small"
                                  icon={<PaymentsIcon sx={{ fontSize: "15px !important" }} />}
                                  label={order?.deliveryStatus || "Not fulfilled"}
                                  sx={{ height: 24, fontSize: 11.5, bgcolor: "#f8fafc", border: `1px solid ${LIGHT.border}` }}
                                />
                                <Chip
                                  size="small"
                                  icon={<LocalShippingIcon sx={{ fontSize: "15px !important" }} />}
                                  label={order?.shipmentStatus || "Shipment N/A"}
                                  sx={{ height: 24, fontSize: 11.5, bgcolor: "#f8fafc", border: `1px solid ${LIGHT.border}` }}
                                />
                                <Chip
                                  size="small"
                                  label={`${order?.itemCount || lineItems.length || 0} item${Number(order?.itemCount || lineItems.length || 0) === 1 ? "" : "s"}`}
                                  sx={{ height: 24, fontSize: 11.5, bgcolor: "#f8fafc", border: `1px solid ${LIGHT.border}` }}
                                />
                              </Stack>
                            </Box>
                          </Stack>
                        </Box>
                        <Divider />
                        <Box sx={{ px: 1.5, py: 1.1, bgcolor: "#fbfcfe" }}>
                          <Stack spacing={0.75}>
                            {lineItems.slice(0, expanded ? lineItems.length : 2).map((item, itemIndex) => (
                              <Stack key={`${orderKey}-${itemIndex}`} direction="row" justifyContent="space-between" gap={1}>
                                <Typography sx={{ fontSize: 12.5, color: LIGHT.text, minWidth: 0 }} noWrap>
                                  {item?.title || "Product"}{item?.variant ? ` - ${item.variant}` : ""}
                                </Typography>
                                <Typography sx={{ fontSize: 12.5, color: LIGHT.subtext, flexShrink: 0 }}>
                                  {formatMoney(item?.amountPaid)}
                                </Typography>
                              </Stack>
                            ))}
                            {lineItems.length > 2 && !expanded && (
                              <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
                                +{lineItems.length - 2} more item{lineItems.length - 2 === 1 ? "" : "s"}
                              </Typography>
                            )}
                            {expanded && (
                              <>
                                <Divider sx={{ my: 0.5 }} />
                                <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
                                  Tracking:{" "}
                                  {trackingLink ? (
                                    <Link
                                      href={trackingLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      underline="hover"
                                      sx={{ color: "#128C7E", fontWeight: 800 }}
                                    >
                                      {order?.trackingNumber}
                                    </Link>
                                  ) : (
                                    order?.trackingNumber || "N/A"
                                  )}
                                </Typography>
                                <Typography sx={{ fontSize: 12, color: LIGHT.subtext, whiteSpace: "pre-wrap" }}>
                                  Address: {order?.shippingAddress || "N/A"}
                                </Typography>
                              </>
                            )}
                            <Button
                              size="small"
                              onClick={() => setExpandedHistoryOrders((prev) => ({ ...prev, [orderKey]: !expanded }))}
                              sx={{
                                alignSelf: "flex-start",
                                mt: 0.25,
                                p: 0,
                                minWidth: 0,
                                color: "#128C7E",
                                textTransform: "none",
                                fontSize: 12,
                                fontWeight: 800,
                                "&:hover": { bgcolor: "transparent", color: "#0f766e" },
                              }}
                            >
                              {expanded ? "Hide details" : "Open details"}
                            </Button>
                          </Stack>
                        </Box>
                      </Paper>
                    );
                  })
                ) : (
                  <Paper
                    elevation={0}
                    sx={{ p: 2, borderRadius: 2, border: `1px dashed ${LIGHT.border}`, bgcolor: "#fff", textAlign: "center" }}
                  >
                    <ReceiptLongIcon sx={{ fontSize: 28, color: LIGHT.muted, mb: 0.5 }} />
                    <Typography sx={{ fontSize: 13.5, fontWeight: 800, color: LIGHT.text }}>
                      No Shopify orders found
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
                      This patient has no order history linked to the selected phone.
                    </Typography>
                  </Paper>
                )}
              </Stack>
            ) : (
              <Paper
                elevation={0}
                sx={{ p: 2, borderRadius: 2, border: `1px dashed ${LIGHT.border}`, bgcolor: "#fff", textAlign: "center" }}
              >
                <HistoryIcon sx={{ fontSize: 30, color: LIGHT.muted, mb: 0.75 }} />
                <Typography sx={{ fontSize: 13.5, fontWeight: 800, color: LIGHT.text }}>
                  No customer found on Shopify
                </Typography>
                <Typography sx={{ fontSize: 12, color: LIGHT.subtext }}>
                  Try confirming the phone number in the active conversation.
                </Typography>
              </Paper>
            )}
          </Box>
        </Box>
      </Drawer>

      <Dialog
        open={!!mediaPreview}
        onClose={() => setMediaPreview(null)}
        fullWidth
        maxWidth="lg"
        PaperProps={{
          sx: {
            bgcolor: "rgba(17, 24, 39, 0.96)",
            backgroundImage: "none",
            color: "#fff",
            boxShadow: "none",
            overflow: "hidden",
          },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            borderBottom: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: "#fff" }} noWrap>
            {mediaPreview?.filename || (mediaPreview?.kind === "video" ? "Video" : "Image")}
          </Typography>
          <IconButton onClick={() => setMediaPreview(null)} sx={{ color: "#fff" }}>
            ✕
          </IconButton>
        </DialogTitle>
        <DialogContent
          sx={{
            p: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: { xs: 320, md: 560 },
            bgcolor: "transparent",
          }}
        >
          {mediaPreview?.kind === "image" ? (
            <Box
              component="img"
              src={mediaPreview?.url || ""}
              alt={mediaPreview?.filename || "preview"}
              sx={{
                maxWidth: "100%",
                maxHeight: "78vh",
                objectFit: "contain",
                display: "block",
              }}
            />
          ) : mediaPreview?.kind === "video" ? (
            <Box
              component="video"
              src={mediaPreview?.url || ""}
              controls
              autoPlay
              playsInline
              sx={{
                maxWidth: "100%",
                maxHeight: "78vh",
                backgroundColor: "#000",
                display: "block",
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ── Toast ─────────────────────────────────────────────────────────────── */}
      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
        onClose={hideToast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={hideToast}
          severity={toast.severity}
          variant="filled"
          sx={{
            borderRadius: 99,
            boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
            fontWeight: 600,
            fontSize: 13,
          }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

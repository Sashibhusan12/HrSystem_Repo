import { chatApi } from "../../services/hrmsApi";
import { toISODate } from "../../components/hrms";

/** Signed-in user's id (lowercase), or "" when unknown. */
export const getMyUserId = () => {
  try {
    return String(JSON.parse(localStorage.getItem("user") || "{}")?.userId || "").toLowerCase();
  } catch {
    return "";
  }
};

/** GUID comparison that ignores case. */
export const sameId = (a, b) => !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase();

export const newClientId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const toDate = (v) => (v instanceof Date ? v : new Date(v));
export const toTime = (v) => (v ? toDate(v).getTime() : 0);

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysAgo = (v) => Math.round((startOfDay(new Date()) - startOfDay(toDate(v))) / 86400000);

export const dayKey = (v) => toISODate(toDate(v));

/** "Today", "Yesterday", "Mon 7 Dec", or "Mon 7 Dec 2025" for other years. */
export const dayLabel = (v) => {
  const d = toDate(v);
  const ago = daysAgo(d);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  const wd = d.toLocaleDateString("en-GB", { weekday: "short" });
  const mo = d.toLocaleDateString("en-GB", { month: "short" });
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `${wd} ${d.getDate()} ${mo}${sameYear ? "" : ` ${d.getFullYear()}`}`;
};

export const clockTime = (v) =>
  v ? toDate(v).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }) : "";

/** Compact time for the conversation list. */
export const listTime = (v) => {
  if (!v) return "";
  const d = toDate(v);
  const ago = daysAgo(d);
  if (ago === 0) return clockTime(d);
  if (ago === 1) return "Yesterday";
  if (ago < 7) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export const formatSize = (bytes) => {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
};

/** List preview built the same way the server builds it. */
export const previewOf = (m) => {
  if (!m) return "";
  if (m.isDeleted) return "Message deleted";
  if (m.kind === "file") return `📎 ${m.body || m.attachment?.fileName || "File"}`;
  return m.body || "";
};

/** Insert or replace a message: match by messageId, then by clientId (optimistic); keep time order. */
export const mergeMessage = (list, m) => {
  const next = list.slice();
  let idx = m.messageId ? next.findIndex((x) => x.messageId && sameId(x.messageId, m.messageId)) : -1;
  if (idx < 0 && m.clientId) idx = next.findIndex((x) => x.clientId && x.clientId === m.clientId);
  if (idx >= 0) {
    next[idx] = { ...next[idx], ...m, pending: false, failed: false, progress: undefined };
  } else {
    next.push(m);
  }
  return sortMessages(next);
};

/** Confirmed messages by time; optimistic (unsaved) ones stay at the end in the order they were sent. */
export const sortMessages = (list) => {
  const saved = list.filter((x) => x.messageId);
  const local = list.filter((x) => !x.messageId);
  saved.sort((a, b) => toTime(a.createdOn) - toTime(b.createdOn));
  return saved.concat(local);
};

export const messageKey = (m) => m.clientId || m.messageId;

/* ── Attachment blobs (files need the auth header) ─────────────────────── */

const blobCache = new Map(); // attachmentId → Promise<objectURL|null>
const localUrls = new Set();

export const attachmentUrl = (attachmentId) => {
  const key = String(attachmentId).toLowerCase();
  if (!blobCache.has(key)) {
    const p = chatApi
      .fileBlob(attachmentId)
      .then((blob) => URL.createObjectURL(blob))
      .catch(() => {
        blobCache.delete(key);
        return null;
      });
    blobCache.set(key, p);
  }
  return blobCache.get(key);
};

/** Object URL for a local File (optimistic image preview); revoked with the cache. */
export const localFileUrl = (file) => {
  const url = URL.createObjectURL(file);
  localUrls.add(url);
  return url;
};

export const releaseBlobs = () => {
  blobCache.forEach((p) => p.then((url) => url && URL.revokeObjectURL(url)));
  blobCache.clear();
  localUrls.forEach((url) => URL.revokeObjectURL(url));
  localUrls.clear();
};

/** Download an attachment through a temporary link. */
export const downloadAttachment = async (attachment) => {
  const blob = await chatApi.fileBlob(attachment.attachmentId);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = attachment.fileName || "file";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

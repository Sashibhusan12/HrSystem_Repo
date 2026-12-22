import http from "./http";
import { currentRole } from "../components/hrms/format";

/**
 * Attendance sessions, history, corrections, HR fixes and settings
 * (HRMS/docs/API_EMPLOYEE_ATTENDANCE.md). Every call resolves to the response
 * body and rejects with the axios error (show it with notifyError / errorMessage).
 * Check-in / check-out / my/today / my/month stay in hrmsApi.attendanceApi.
 */

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));
const get = (url, params) => http.get(url, { params: clean(params) }).then((r) => r.data);
const post = (url, body) => http.post(url, body ?? {}).then((r) => r.data);

export const attendanceSessionsApi = {
  settings: () => get("Attendance/settings"),
  saveSettings: (body) => http.put("Attendance/settings", body).then((r) => r.data),

  myDay: (date) => get(`Attendance/my/day/${date}`),
  /** params: { from, to, status, page, pageSize } */
  myHistory: (params) => get("Attendance/my/history", params),
  /** Resolves to { blob, fileName }. */
  myExport: async (from, to) => {
    const res = await http.get("Attendance/my/export", { params: clean({ from, to }), responseType: "blob" });
    return { blob: res.data, fileName: fileNameFrom(res.headers, `attendance-${from}_${to}.xlsx`) };
  },

  myCorrections: (params) => get("Attendance/my/corrections", params),
  createCorrection: (body) => post("Attendance/my/corrections", body),
  cancelCorrection: (id) => post(`Attendance/my/corrections/${id}/cancel`),

  corrections: (params) => get("Attendance/corrections", params),
  approveCorrection: (id, remarks) => post(`Attendance/corrections/${id}/approve`, { remarks: remarks || null }),
  rejectCorrection: (id, remarks) => post(`Attendance/corrections/${id}/reject`, { remarks }),

  fixSession: (id, body) => post(`Attendance/sessions/${id}/fix`, body),
  missed: (params) => get("Attendance/missed", params),
};

/* ── Role helper (UI hints only; the API does the real checks) ─────── */

const ROLE_ADMIN = 2;
export const isCompanyAdmin = () => currentRole() === ROLE_ADMIN;

/* ── Small helpers ─────────────────────────────────────────────────── */

const fileNameFrom = (headers, fallback) => {
  const cd = headers?.["content-disposition"] || "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (star) return decodeURIComponent(star[1]);
  const plain = /filename="?([^";]+)"?/i.exec(cd);
  return plain ? plain[1] : fallback;
};

export const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** A blob error body (export) → readable message. */
export const blobErrorMessage = async (err, fallback = "Could not make the file.") => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const json = JSON.parse(text);
      if (json?.message) return json.message;
    } catch {
      /* not JSON */
    }
  }
  return err?.response?.data?.message || err?.message || fallback;
};

/**
 * API times are company time without an offset ("2026-12-21T09:05:00").
 * We read the numbers as they are, so the browser's time zone never shifts them.
 */
const PARTS = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/** Wall-clock Date built from the API string (no time zone shift). */
export const wallDate = (v) => {
  if (!v) return null;
  const m = PARTS.exec(String(v));
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
};

const pad = (n) => String(n).padStart(2, "0");

/** "09:05" */
export const hhmm = (v) => {
  if (!v) return "—";
  const m = PARTS.exec(String(v));
  if (m && m[4] !== undefined) return `${m[4]}:${m[5]}`;
  if (/^\d{2}:\d{2}/.test(String(v))) return String(v).slice(0, 5);
  return "—";
};

/** "yyyy-MM-dd" part of an API date. */
export const isoDay = (v) => (v ? String(v).slice(0, 10) : "");

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon, 21 Dec" */
export const dayLabel = (v) => {
  const d = wallDate(v);
  return d ? `${WD[d.getDay()]}, ${d.getDate()} ${MO[d.getMonth()]}` : "—";
};

/** "Mon, 21 Dec 2026" */
export const dayLabelYear = (v) => {
  const d = wallDate(v);
  return d ? `${dayLabel(v)} ${d.getFullYear()}` : "—";
};

/** "yyyy-MM-ddTHH:mm:ss" from a Date's wall-clock fields. */
export const toWallString = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** "yyyy-MM-dd" + n days. */
export const addDays = (iso, n) => {
  const d = wallDate(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** "8h 05m" (0 → "0m"). */
export const hoursText = (mins) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${pad(m % 60)}m` : `${m}m`;
};

/** True when the error is the "database update 013 not run" answer. */
export const needsUpdate = (err) => err?.response?.status === 503;

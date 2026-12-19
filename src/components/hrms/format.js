/** Formatting + small helpers shared by Phase 2 pages. */

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const monthName = (m) => MONTHS[(Number(m) || 1) - 1] || "";
export const monthShort = (m) => monthName(m).slice(0, 3);

/** "YYYY-MM-DD" for a Date (local time). */
export const toISODate = (d = new Date()) => {
  const dt = d instanceof Date ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

export const todayISO = () => toISODate(new Date());

/** Parse API date ("2026-12-09" or "2026-12-09T00:00:00") without timezone shift. */
export const parseDate = (v) => {
  if (!v) return null;
  if (v instanceof Date) return v;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00)/.exec(v);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(v);
  return isNaN(d) ? null : d;
};

export const formatDate = (v) => {
  const d = parseDate(v);
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
};

export const formatTime = (v) => {
  if (!v) return "—";
  if (/^\d{2}:\d{2}/.test(v)) return v.slice(0, 5); // TimeSpan "09:30:00"
  const d = new Date(v);
  return isNaN(d) ? "—" : d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
};

export const formatDateTime = (v) => (v ? `${formatDate(v)} ${formatTime(v)}` : "—");

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const formatMoney = (v) => inr.format(Number(v) || 0);
export const formatNumber = (v, digits = 2) =>
  (Number(v) || 0).toLocaleString("en-IN", { maximumFractionDigits: digits });

export const minutesToHm = (mins) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  if (!m) return "—";
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};

export const currentYear = () => new Date().getFullYear();
export const yearOptions = (back = 3, forward = 1) => {
  const y = currentYear();
  const out = [];
  for (let i = y + forward; i >= y - back; i--) out.push(i);
  return out;
};

/** Download rows as CSV. columns: [{ header, value: (row) => any }] */
export const exportCsv = (filename, columns, rows) => {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => esc(c.header)).join(",")];
  rows.forEach((r) => lines.push(columns.map((c) => esc(c.value(r))).join(",")));
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/** Current logged-in user's role id as a number (1..5). */
export const currentRole = () => Number(localStorage.getItem("role")) || 0;
export const isHrRole = (role = currentRole()) => [1, 2, 3].includes(role);

/* Date / link helpers for the Meetings page. All display is in the viewer's local time. */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const DURATIONS = [15, 30, 45, 60, 90, 120];
export const SOON_MS = 10 * 60 * 1000;

const pad = (n) => String(n).padStart(2, "0");

export const toDate = (v) => (v instanceof Date ? v : new Date(v));
export const endOf = (m) => (m.endsOn ? toDate(m.endsOn) : new Date(toDate(m.startsOn).getTime() + (m.durationMinutes || 0) * 60000));

/** "yyyy-mm-dd" in local time. */
export const localDateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "HH:mm" in local time. */
export const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const timeRange = (m) => `${localTime(toDate(m.startsOn))} – ${localTime(endOf(m))}`;

/** "Today", "Tomorrow", "Yesterday" or "Fri, 18 Dec" (year added when not this year). */
export const dayLabel = (d, now = new Date()) => {
  const key = localDateKey(d);
  const shift = (days) => { const x = new Date(now); x.setDate(x.getDate() + days); return localDateKey(x); };
  if (key === localDateKey(now)) return "Today";
  if (key === shift(1)) return "Tomorrow";
  if (key === shift(-1)) return "Yesterday";
  const base = `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
};

/** Full date for the detail view: "Fri, 18 Dec 2026". */
export const longDate = (d) => `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

export const durationLabel = (mins) => {
  const n = Number(mins) || 0;
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const r = n % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
};

/** Groups an already-sorted list into [{ key, label, items }] by local day. */
export const groupByDay = (list, now = new Date()) => {
  const groups = [];
  const index = new Map();
  list.forEach((m) => {
    const d = toDate(m.startsOn);
    const key = localDateKey(d);
    if (!index.has(key)) {
      const g = { key, label: dayLabel(d, now), items: [] };
      index.set(key, g);
      groups.push(g);
    }
    index.get(key).items.push(m);
  });
  return groups;
};

/** "live" while in progress, "soon" within 10 minutes of the start, else null. */
export const timing = (m, now = Date.now()) => {
  if (m.status === "Cancelled") return null;
  const start = toDate(m.startsOn).getTime();
  const end = endOf(m).getTime();
  if (now >= start && now < end) return "live";
  if (start > now && start - now <= SOON_MS) return "soon";
  return null;
};

export const isOver = (m, now = Date.now()) => endOf(m).getTime() <= now;

export const hostOf = (url) => {
  try { return new URL(url).hostname.replace(/^www\./i, ""); } catch { return ""; }
};

export const linkLabel = (m) => (m.linkMode === "custom" ? hostOf(m.joinUrl) || "Meeting link" : "Video room");

export const isHttpsUrl = (v) => {
  try { const u = new URL(String(v).trim()); return u.protocol === "https:" && !!u.hostname; } catch { return false; }
};

/** The next full half-hour after now, as { date, time } for the native inputs. */
export const nextHalfHour = (now = new Date()) => {
  const d = new Date(now);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return { date: localDateKey(d), time: localTime(d) };
};

export const RESPONSE_TONE = { Accepted: "green", Declined: "red", Pending: "amber" };

export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
};

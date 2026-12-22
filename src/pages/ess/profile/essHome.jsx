import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock3, CalendarHeart, Hourglass, Inbox, ArrowRight } from "lucide-react";
import { Badge, parseDate } from "../../../components/hrms";

/* Pieces of the employee dashboard (EssDashboard.jsx): company clock, today's status,
   hours this week, next holiday and pending requests. Times from the API are company
   time already, so they are shown as they are ("09:05"). */

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const pad2 = (n) => String(n).padStart(2, "0");

/** A company-time value ("2026-12-21T13:22:18") as a Date with the same wall-clock numbers. */
export const wallClock = (v) => {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v));
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
};

/** "09:05" from an API date-time or "09:05:00". */
export const hhmm = (v) => {
  if (!v) return "—";
  const m = /(?:T|^| )(\d{2}):(\d{2})/.exec(String(v));
  return m ? `${m[1]}:${m[2]}` : "—";
};

/** "Mon, 21 Dec" */
export const dayLabel = (v) => {
  const d = v instanceof Date ? v : parseDate(v);
  return d && !isNaN(d) ? `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}` : "—";
};

/** "31h 20m" ("0m" for zero). */
export const hm = (mins) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${pad2(m % 60)}m` : `${m % 60}m`;
};

export const greetingFor = (hour) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

/**
 * Live company clock. serverNow: the API's company time when the data was loaded.
 * Ticks every `ms`. Falls back to this device's clock when serverNow is missing.
 */
export const useCompanyClock = (serverNow, ms = 1000) => {
  const offset = useMemo(() => {
    const s = wallClock(serverNow);
    return s ? s.getTime() - Date.now() : 0;
  }, [serverNow]);
  const [now, setNow] = useState(() => new Date(Date.now() + offset));
  useEffect(() => {
    setNow(new Date(Date.now() + offset));
    const t = setInterval(() => setNow(new Date(Date.now() + offset)), ms);
    return () => clearInterval(t);
  }, [offset, ms]);
  return now;
};

const OFF_DAY = {
  Leave: "You are on leave today",
  OnLeave: "You are on leave today",
  Holiday: "Holiday today",
  WeeklyOff: "Weekly off today",
};

/** What today looks like: { tone, label, minutes, running }. */
export const todayState = (today, now) => {
  const t = today || {};
  const running = t.runningSince || t.openSession?.checkIn;
  const closed = Number(t.workedMinutes ?? t.workMinutes) || 0;
  if (running) {
    const start = wallClock(running);
    const live = start ? Math.max(0, Math.floor((now - start) / 60000)) : 0;
    return { tone: "in", label: `Checked in since ${hhmm(running)}`, minutes: closed + live, running: true };
  }
  const sessions = t.sessions || [];
  const lastOut = sessions.length ? sessions[sessions.length - 1].checkOut : t.checkOut;
  if (sessions.length || t.checkIn) {
    return { tone: "done", label: lastOut ? `Done today · out at ${hhmm(lastOut)}` : "Done today", minutes: closed, running: false };
  }
  if (OFF_DAY[t.status]) return { tone: "off", label: OFF_DAY[t.status], minutes: 0, running: false };
  return { tone: "none", label: "Not checked in yet", minutes: 0, running: false };
};

/** Minutes of a shift ("09:30:00"–"18:30:00"), or 0. */
const shiftMinutes = (start, end) => {
  const a = /^(\d{2}):(\d{2})/.exec(start || "");
  const b = /^(\d{2}):(\d{2})/.exec(end || "");
  if (!a || !b) return 0;
  let m = (+b[1] * 60 + +b[2]) - (+a[1] * 60 + +a[2]);
  if (m <= 0) m += 24 * 60; // night shift
  return m;
};

/* ── Cards ─────────────────────────────────────────────────────────── */

const Tile = ({ icon: Icon, title, tone = "", children, link }) => (
  <section className={`eh-tile ${tone ? `eh-tile--${tone}` : ""}`}>
    <header className="eh-tile-head">
      <span className="eh-tile-icon" aria-hidden="true"><Icon size={16} /></span>
      <h2 className="eh-tile-title">{title}</h2>
    </header>
    <div className="eh-tile-body">{children}</div>
    {link && (
      <Link to={link.to} className="eh-tile-link">
        {link.label} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    )}
  </section>
);

export const TodayTile = ({ today, now }) => {
  const s = todayState(today, now);
  return (
    <Tile icon={Clock3} title="Today" link={{ to: "/app/ess/attendance", label: "My attendance" }}>
      <span className={`eh-pill eh-pill--${s.tone}`}>
        <span className="eh-dot" aria-hidden="true" />{s.label}
      </span>
      <div className="eh-big">{hm(s.minutes)}</div>
      <div className="eh-sub">
        {s.running ? "Worked today, still running" : "Worked today"}
        {today?.lateMinutes > 0 && <> · <span className="eh-late">late {today.lateMinutes} min</span></>}
      </div>
      {today?.status && today.status !== "NotMarked" && <div style={{ marginTop: 6 }}><Badge status={today.status} /></div>}
    </Tile>
  );
};

export const WeekTile = ({ minutes, weekFrom, weekTo, today }) => {
  const shift = shiftMinutes(today?.shiftStart, today?.shiftEnd);
  const target = shift ? shift * 6 : 48 * 60;
  const pct = Math.min(100, Math.round(((Number(minutes) || 0) / target) * 100));
  return (
    <Tile icon={Hourglass} title="This week">
      <div className="eh-big">{hm(minutes)}</div>
      <div className="eh-bar" role="img" aria-label={`${pct}% of ${hm(target)}`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="eh-sub">
        of {hm(target)} {shift ? "(6 days of your shift)" : "(48 hours)"}
        {weekFrom && <><br />{dayLabel(weekFrom)} – {dayLabel(weekTo)}</>}
      </div>
    </Tile>
  );
};

export const HolidayTile = ({ holiday }) => {
  const away = Number(holiday?.daysAway);
  const when = !holiday ? "" : away <= 0 ? "Today" : away === 1 ? "Tomorrow" : `In ${away} days`;
  return (
    <Tile icon={CalendarHeart} title="Next holiday" tone="gold" link={{ to: "/app/ess/holidays", label: "All holidays" }}>
      {holiday ? (
        <>
          <div className="eh-big eh-big--sm">{holiday.holidayName}</div>
          <div className="eh-sub">
            {dayLabel(holiday.holidayDate)} · <strong>{when}</strong>
            {holiday.isOptional && <> · Optional</>}
          </div>
        </>
      ) : (
        <div className="eh-sub">No holiday coming up.</div>
      )}
    </Tile>
  );
};

export const PendingTile = ({ leave = 0, corrections = 0 }) => {
  const total = (Number(leave) || 0) + (Number(corrections) || 0);
  return (
    <Tile icon={Inbox} title="Waiting for approval" tone={total ? "amber" : ""}>
      <div className="eh-big">{total}</div>
      <ul className="eh-pending">
        <li><Link to="/app/ess/leave">Leave requests</Link><strong>{leave || 0}</strong></li>
        <li><Link to="/app/ess/attendance">Attendance corrections</Link><strong>{corrections || 0}</strong></li>
      </ul>
    </Tile>
  );
};

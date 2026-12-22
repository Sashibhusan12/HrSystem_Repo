import React, { useState } from "react";
import { LogIn, LogOut, MapPin, ScanFace, AlertTriangle, Timer } from "lucide-react";
import { Button, Badge, Spinner, notifyError, notifySuccess } from "../../../components/hrms";
import CameraCapture from "../../../components/hrms/face/CameraCapture";
import { getLocation, distanceMeters, formatDistance } from "../../../components/hrms/face/geo";
import { attendanceApi } from "../../../services/hrmsApi";
import { errorMessage } from "../../../services/http";
import { hhmm, wallDate, hoursText, dayLabel, isoDay } from "../../../services/attendanceSessionsApi";
import useServerClock from "./useServerClock";

const pad = (n) => String(n).padStart(2, "0");
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Session row in today's timeline. */
const SessionRow = ({ s, open, now, todayIso }) => {
  const start = wallDate(s.checkIn);
  const running = open && start ? Math.max(0, Math.floor((now - start) / 60000)) : null;
  const otherDay = isoDay(s.attendanceDate) && isoDay(s.attendanceDate) !== todayIso;
  return (
    <li className={`att-tl-item ${open ? "open" : ""} ${s.isMissed ? "missed" : ""}`}>
      <span className="att-tl-dot" aria-hidden="true" />
      <div className="att-tl-times">
        <span>{hhmm(s.checkIn)}</span>
        <span className="att-tl-arrow" aria-hidden="true">→</span>
        <span>{open ? "Now" : hhmm(s.checkOut)}</span>
        {otherDay && <span className="hx-sub" style={{ display: "inline", marginLeft: 6 }}>from {dayLabel(s.attendanceDate)}</span>}
      </div>
      <div className="att-tl-meta">
        {s.isMissed && <span className="att-missed">Missed check-out</span>}
        {s.closeReason === "HR" && <Badge color="blue">Fixed by HR</Badge>}
        <b>{open ? hoursText(running) : hoursText(s.minutes)}</b>
      </div>
    </li>
  );
};

/**
 * Today's card: live company-time clock, status, Check in / Check out and today's sessions.
 * Face and location are asked only when the company settings require them (the server checks again).
 */
export default function TodayPanel({ today, loading, error, onChanged }) {
  const now = useServerClock(today?.serverNow);
  const [busy, setBusy] = useState(null);       // "in" | "out" while working
  const [camera, setCamera] = useState(null);   // "in" | "out" | "enroll"
  const [position, setPosition] = useState(null);
  const [distance, setDistance] = useState(null);
  const [problem, setProblem] = useState("");

  const settings = today?.settings || {};
  const faceRequired = settings.faceRequired !== false;        // missing = the old behaviour (required)
  const locationRequired = settings.locationRequired !== false;
  const multiple = settings.multipleSessions !== false;
  const fence = today?.geoFence;
  const todayIso = isoDay(today?.serverNow) || isoDay(today?.date);

  const sessions = today?.sessions || [];
  const open = today?.openSession || null;
  const openInList = open && sessions.some((s) => s.sessionId === open.sessionId);
  const runningStart = wallDate(today?.runningSince);
  const liveMinutes = (Number(today?.workedMinutes) || 0)
    + (runningStart ? Math.max(0, Math.floor((now - runningStart) / 60000)) : 0);
  const legacyMinutes = sessions.length === 0 ? Number(today?.workMinutes) || 0 : 0;
  const totalMinutes = Math.max(liveMinutes, legacyMinutes);
  const doneForDay = !open && !multiple && sessions.length > 0;

  const send = async (kind, extra = {}) => {
    const body = {
      latitude: position?.latitude,
      longitude: position?.longitude,
      accuracy: position?.accuracy,
      client: "web",
      ...extra,
    };
    try {
      if (kind === "in") await attendanceApi.checkIn(body);
      else await attendanceApi.checkOut(body);
    } catch (err) {
      const msg = errorMessage(err, kind === "in" ? "Could not check in." : "Could not check out.");
      setProblem(msg);
      if (err?.response?.status === 409) onChanged?.(); // the state changed on the server (e.g. a missed check-out was closed)
      throw new Error(msg);
    }
    setProblem("");
    notifySuccess(kind === "in" ? "You are checked in." : "You are checked out.");
    await onChanged?.();
  };

  /** Step 1: location (only blocks when required and the branch has an office location), then face or send. */
  const startPunch = async (kind) => {
    setProblem("");
    if (faceRequired && !today?.faceEnrolled) {
      setProblem("Enroll your face first. Use the \"Enroll my face\" button.");
      return;
    }
    setBusy(kind);
    let pos = null;
    try {
      try {
        pos = await getLocation();
      } catch (err) {
        if (locationRequired && fence) throw err;
      }
      setPosition(pos);
      if (pos && fence) {
        const d = distanceMeters(fence.latitude, fence.longitude, pos.latitude, pos.longitude);
        setDistance(d);
        if (locationRequired && d > fence.radiusMeters) {
          throw new Error(`You are ${formatDistance(d)} from ${fence.branchName || "the office"}. You must be within ${fence.radiusMeters} m to check ${kind}.`);
        }
      }
    } catch (err) {
      setProblem(err?.message || "Could not get your location.");
      setBusy(null);
      return;
    }
    if (faceRequired) {
      setBusy(null);
      setCamera(kind);
      return;
    }
    try {
      // Position state may not be set yet in this render, so pass it directly.
      await send(kind, { latitude: pos?.latitude, longitude: pos?.longitude, accuracy: pos?.accuracy });
    } catch (err) {
      notifyError(err.message);
    } finally {
      setBusy(null);
    }
  };

  /** Step 2 (face on): photo captured. Errors are shown inside the camera dialog too. */
  const onCaptured = async ({ descriptor, photo }) => {
    if (camera === "enroll") {
      await attendanceApi.enrollMyFace({ descriptor, photo });
      notifySuccess("Your face is enrolled. You can now check in.");
      setCamera(null);
      await onChanged?.();
      return;
    }
    await send(camera, { descriptor, photo });
    setCamera(null);
  };

  const status = today?.status || "NotMarked";

  return (
    <section className="att-today" aria-label="Today">
      <div className="att-today-top">
        <div>
          <div className="att-today-date">
            {WEEKDAYS[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]} {now.getFullYear()}
          </div>
          <div className="att-clock" aria-live="off">
            {pad(now.getHours())}:{pad(now.getMinutes())}<span>:{pad(now.getSeconds())}</span>
          </div>
          {today?.shiftName && (
            <div className="att-today-shift">{today.shiftName}: {hhmm(today.shiftStart)} – {hhmm(today.shiftEnd)}</div>
          )}
        </div>
        <div className="att-today-total">
          <span className="att-today-label"><Timer size={13} /> Worked today</span>
          <b className={open ? "running" : ""}>{hoursText(totalMinutes)}</b>
          <span className="att-status-chip"><Badge status={status} /></span>
        </div>
      </div>

      {loading && !today ? (
        <Spinner />
      ) : error && !today ? (
        <div className="att-alert" role="alert"><AlertTriangle size={16} /> {errorMessage(error, "Could not load today.")}</div>
      ) : (
        <>
          {problem && <div className="att-alert" role="alert"><AlertTriangle size={16} /> <span>{problem}</span></div>}

          <div className="att-today-actions">
            {faceRequired && today && !today.faceEnrolled && (
              <Button icon={ScanFace} variant="ghost" onClick={() => setCamera("enroll")}>Enroll my face</Button>
            )}
            {open ? (
              <Button icon={LogOut} loading={busy === "out"} disabled={!!busy || !today} onClick={() => startPunch("out")}>
                {busy === "out" ? "Please wait…" : "Check out"}
              </Button>
            ) : doneForDay ? (
              <span className="att-done">You are done for today.</span>
            ) : (
              <Button icon={LogIn} loading={busy === "in"} disabled={!!busy || !today} onClick={() => startPunch("in")}>
                {busy === "in" ? "Please wait…" : sessions.length ? "Check in again" : "Check in"}
              </Button>
            )}
            {open && <span className="att-live-dot">Checked in since {hhmm(open.checkIn)}</span>}
          </div>

          {today && (faceRequired || (locationRequired && fence)) && (
            <div className="hx-punch-checks">
              {faceRequired && (
                <span className={today.faceEnrolled ? "ok" : "warn"}>
                  <ScanFace size={14} /> {today.faceEnrolled ? "Face check on" : "Face not enrolled yet"}
                </span>
              )}
              {locationRequired && fence && (
                <span className="ok">
                  <MapPin size={14} /> {fence.branchName || "Office"} · within {fence.radiusMeters} m
                  {distance !== null ? ` · you: ${formatDistance(distance)}` : ""}
                </span>
              )}
            </div>
          )}

          <div>
            <div className="att-section-title">Today's sessions</div>
            {sessions.length === 0 && !open ? (
              <div className="hx-muted" style={{ fontSize: ".85rem" }}>No check-in yet today.</div>
            ) : (
              <ol className="att-tl">
                {open && !openInList && <SessionRow s={open} open now={now} todayIso={todayIso} />}
                {sessions.map((s, i) => (
                  <SessionRow
                    key={s.sessionId && !s.legacy ? s.sessionId : `l${i}`}
                    s={s}
                    open={!!open && s.sessionId === open.sessionId}
                    now={now}
                    todayIso={todayIso}
                  />
                ))}
              </ol>
            )}
          </div>
        </>
      )}

      <CameraCapture
        open={!!camera}
        title={camera === "enroll" ? "Enroll my face" : camera === "in" ? "Check in: look at the camera" : "Check out: look at the camera"}
        hint={
          camera === "enroll"
            ? "This photo is used for every check-in. You can do this only once. Face the camera, in good light, without a cap or sunglasses."
            : fence && distance !== null
              ? `Location OK: ${formatDistance(distance)} from ${fence.branchName || "the office"}.`
              : "Look straight at the camera."
        }
        confirmLabel={camera === "enroll" ? "Enroll my face" : camera === "in" ? "Check in" : "Check out"}
        onCapture={onCaptured}
        onClose={() => setCamera(null)}
      />
    </section>
  );
}

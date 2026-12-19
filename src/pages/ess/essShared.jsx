import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserX, LogIn, LogOut, Clock, MapPin, ScanFace } from "lucide-react";
import {
  Card, Button, Badge, Spinner, useApi, notifyError, notifySuccess,
  formatTime, minutesToHm, formatDate,
} from "../../components/hrms";
import CameraCapture from "../../components/hrms/face/CameraCapture";
import { getLocation, distanceMeters, formatDistance } from "../../components/hrms/face/geo";
import { attendanceApi } from "../../services/hrmsApi";

/* ── "Not linked" handling ─────────────────────────────────────────── */

/** True when a /my/* or /Ess/* call failed because the login has no employee record. */
export const isNotLinked = (err) => {
  if (err?.response?.status !== 404) return false;
  const msg = err.response?.data?.message || "";
  return !msg || /employee record|linked/i.test(msg);
};

export const NotLinked = () => (
  <div className="hx-page">
    <div className="hx-card" style={{ textAlign: "center", padding: "3rem 1.5rem" }}>
      <UserX size={36} style={{ color: "var(--gold-primary)", marginBottom: 12 }} />
      <h1 className="hx-title" style={{ fontSize: "1.25rem" }}>Your login isn't linked to an employee record yet</h1>
      <p className="hx-subtitle" style={{ maxWidth: 460, margin: ".6rem auto 0" }}>
        Ask HR to create your login from Employee Master. Once it's linked, your attendance, leave and payslips
        will appear here.
      </p>
    </div>
  </div>
);

/**
 * useApi for self-service endpoints: never toasts a "not linked" 404,
 * toasts every other error once. Returns useApi's result plus notLinked.
 */
export const useEssApi = (fetcher, deps = [], opts = {}) => {
  const res = useApi(fetcher, deps, { ...opts, silent: true });
  const notLinked = isNotLinked(res.error);
  useEffect(() => {
    if (res.error && !isNotLinked(res.error)) notifyError(res.error);
  }, [res.error]);
  return { ...res, notLinked };
};

/* ── Leave helpers ─────────────────────────────────────────────────── */

export const balanceTotal = (b) => (Number(b.allocated) || 0) + (Number(b.carriedForward) || 0);

export const BalanceCard = ({ balance }) => {
  const total = balanceTotal(balance);
  const available = Number(balance.available) || 0;
  const pct = total > 0 ? Math.min(100, Math.max(0, (available / total) * 100)) : 0;
  return (
    <div className="hx-stat" style={{ flexDirection: "column", alignItems: "stretch", gap: ".45rem" }}>
      <div className="hx-stat-label">{balance.leaveTypeName}</div>
      <div className="hx-row" style={{ alignItems: "baseline" }}>
        <span className="hx-stat-value">{available}</span>
        <span className="hx-muted" style={{ fontSize: ".8rem" }}>of {total} days</span>
      </div>
      <div className="hx-bar"><span style={{ width: `${pct}%` }} /></div>
      <div className="hx-stat-hint">
        Used {Number(balance.used) || 0}
        {Number(balance.pending) > 0 && ` · Pending ${balance.pending}`}
        {Number(balance.encashed) > 0 && ` · Encashed ${balance.encashed}`}
      </div>
    </div>
  );
};

/* ── Punch card ────────────────────────────────────────────────────── */

const useNow = (ms = 1000) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
};

/**
 * Today's attendance with Check in / Check out.
 * today: Attendance my/today shape. onChanged: reload callback after a punch.
 */
export const PunchCard = ({ today, loading, onChanged }) => {
  const now = useNow();
  const [busy, setBusy] = useState(null);       // "in" | "out" while locating
  const [camera, setCamera] = useState(null);   // "in" | "out" | "enroll" while the camera dialog is open
  const [position, setPosition] = useState(null);
  const [distance, setDistance] = useState(null);

  const fence = today?.geoFence;

  /** Step 1: location (pre-checked here, enforced by the server), then open the camera. */
  const startPunch = async (kind) => {
    if (!today?.faceEnrolled) {
      notifyError("Enroll your face first, using the \"Enroll my face\" button.");
      return;
    }
    setBusy(kind);
    try {
      let pos = null;
      try {
        pos = await getLocation();
      } catch (err) {
        if (fence) throw err; // location is mandatory only when an office location is set
      }
      setPosition(pos);
      if (fence && pos) {
        const d = distanceMeters(fence.latitude, fence.longitude, pos.latitude, pos.longitude);
        setDistance(d);
        if (d > fence.radiusMeters) {
          notifyError(`You are ${formatDistance(d)} from ${fence.branchName || "the office"}. You must be within ${fence.radiusMeters} m to check ${kind}.`);
          return;
        }
      }
      setCamera(kind);
    } catch (err) {
      notifyError(err?.message || "Could not get your location.");
    } finally {
      setBusy(null);
    }
  };

  /** Step 2: face captured — send everything; the server verifies face + distance. */
  const submitPunch = async ({ descriptor, photo }) => {
    if (camera === "enroll") {
      await attendanceApi.enrollMyFace({ descriptor, photo });
      notifySuccess("Your face is enrolled. You can now check in.");
      setCamera(null);
      await onChanged?.();
      return;
    }
    const body = {
      latitude: position?.latitude,
      longitude: position?.longitude,
      accuracy: position?.accuracy,
      descriptor,
      photo,
    };
    if (camera === "in") await attendanceApi.checkIn(body);
    else await attendanceApi.checkOut(body);
    notifySuccess(camera === "in" ? "Checked in — face and location verified." : "Checked out — face and location verified.");
    setCamera(null);
    await onChanged?.();
  };

  const checkedIn = !!today?.checkIn;
  const checkedOut = !!today?.checkOut;
  const liveMinutes = checkedIn && !checkedOut
    ? Math.max(0, Math.floor((now - new Date(today.checkIn)) / 60000))
    : today?.workMinutes;

  return (
    <Card title="Today" actions={<Clock size={15} style={{ color: "var(--gold-primary)" }} />}>
      {loading && !today ? (
        <Spinner />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: ".85rem" }}>
          <div>
            <div className="hx-stat-value" style={{ fontSize: "1.9rem" }}>
              {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}
            </div>
            <div className="hx-muted" style={{ fontSize: ".8rem" }}>
              {now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </div>
          </div>

          {today?.shiftName && (
            <div style={{ fontSize: ".82rem", color: "var(--text-secondary)" }}>
              {today.shiftName}: {formatTime(today.shiftStart)} – {formatTime(today.shiftEnd)}
            </div>
          )}

          <dl className="hx-kv">
            <dt>Status</dt>
            <dd><Badge status={today?.status || "NotMarked"} /></dd>
            <dt>Check in</dt>
            <dd>{formatTime(today?.checkIn)}{today?.lateMinutes > 0 && <span className="hx-sub">{today.lateMinutes} min late</span>}</dd>
            <dt>Check out</dt>
            <dd>{formatTime(today?.checkOut)}</dd>
            <dt>Worked</dt>
            <dd>{minutesToHm(liveMinutes)}</dd>
          </dl>

          {today && (
            <div className="hx-punch-checks">
              <span className={today.faceEnrolled ? "ok" : "warn"}>
                <ScanFace size={14} /> {today.faceEnrolled ? "Face enrolled" : "Face not enrolled yet — enroll it once to start checking in"}
              </span>
              <span className="ok">
                <MapPin size={14} />{" "}
                {fence
                  ? `${fence.branchName || "Office"} · within ${fence.radiusMeters} m${distance !== null ? ` · you: ${formatDistance(distance)}` : ""}`
                  : "No office location set"}
              </span>
            </div>
          )}

          <div className="hx-row">
            {today && !today.faceEnrolled && (
              <Button icon={ScanFace} onClick={() => setCamera("enroll")}>Enroll my face</Button>
            )}
            {!checkedIn && (
              <Button icon={LogIn} loading={busy === "in"} disabled={!!busy || !today || !today.faceEnrolled} onClick={() => startPunch("in")}>
                {busy === "in" ? "Getting location…" : "Check in"}
              </Button>
            )}
            {checkedIn && !checkedOut && (
              <Button icon={LogOut} loading={busy === "out"} disabled={!!busy || !today.faceEnrolled} onClick={() => startPunch("out")}>
                {busy === "out" ? "Getting location…" : "Check out"}
              </Button>
            )}
            {checkedOut && <span className="hx-muted" style={{ fontSize: ".82rem" }}>Done for today. See you tomorrow!</span>}
          </div>
        </div>
      )}
      <CameraCapture
        open={!!camera}
        title={camera === "enroll" ? "Enroll my face" : camera === "in" ? "Check in — verify your face" : "Check out — verify your face"}
        hint={
          camera === "enroll"
            ? "This photo becomes your reference for every check-in, and you can only do this once — HR handles any later changes. Face the camera straight on, in good light, without a cap or sunglasses."
            : fence && distance !== null
              ? `Location OK: ${formatDistance(distance)} from ${fence.branchName || "the office"}.`
              : "Look straight at the camera."
        }
        confirmLabel={camera === "enroll" ? "Enroll my face" : camera === "in" ? "Verify & check in" : "Verify & check out"}
        onCapture={submitPunch}
        onClose={() => setCamera(null)}
      />
    </Card>
  );
};

/* ── Small shared bits ─────────────────────────────────────────────── */

export const HolidayList = ({ holidays }) =>
  !holidays || holidays.length === 0 ? (
    <div className="hx-muted" style={{ fontSize: ".85rem" }}>No upcoming holidays.</div>
  ) : (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: ".55rem" }}>
      {holidays.map((h) => (
        <li key={`${h.holidayDate}-${h.holidayName}`} className="hx-row" style={{ justifyContent: "space-between", fontSize: ".85rem" }}>
          <span>{h.holidayName}</span>
          <span className="hx-muted">{formatDate(h.holidayDate)}</span>
        </li>
      ))}
    </ul>
  );

export const CardLink = ({ to, children }) => (
  <Link to={to} style={{ fontSize: ".78rem", color: "var(--gold-primary)", textDecoration: "none", textTransform: "none", letterSpacing: 0 }}>
    {children}
  </Link>
);

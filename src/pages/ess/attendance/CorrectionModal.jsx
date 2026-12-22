import React, { useEffect, useMemo, useState } from "react";
import { Modal, Button, Field, Input, Select, TextArea, Checkbox, notifySuccess } from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import {
  attendanceSessionsApi, hhmm, addDays, dayLabelYear, wallDate,
} from "../../../services/attendanceSessionsApi";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * "Ask for correction". Checks here only mirror the API's rules so the person
 * sees mistakes early; the API stays the judge.
 * props: date (yyyy-MM-dd, optional), sessionId (optional), todayIso, getNow (() => Date in company time),
 *        backDays (number or null), onClose, onSaved
 */
export default function CorrectionModal({ open, date: initialDate, sessionId: initialSession, todayIso, getNow, backDays, onClose, onSaved }) {
  const [date, setDate] = useState(initialDate || todayIso);
  const [sessionId, setSessionId] = useState(initialSession || "");
  const [inTime, setInTime] = useState("");
  const [outTime, setOutTime] = useState("");
  const [nextDay, setNextDay] = useState(false);
  const [reason, setReason] = useState("");
  const [day, setDay] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(initialDate || todayIso);
    setSessionId(initialSession || "");
    setInTime(""); setOutTime(""); setNextDay(false); setReason("");
    setErrors({}); setServerError("");
  }, [open, initialDate, initialSession, todayIso]);

  // Load the day's sessions so the person can pick one to fix.
  useEffect(() => {
    if (!open || !date || date > todayIso) { setDay(null); return undefined; }
    let alive = true;
    attendanceSessionsApi.myDay(date)
      .then((d) => alive && setDay(d))
      .catch(() => alive && setDay(null));
    return () => { alive = false; };
  }, [open, date, todayIso]);

  const sessions = useMemo(() => (day?.sessions || []).filter((s) => s.sessionId && !s.legacy), [day]);

  // Pre-fill the times of the chosen session.
  useEffect(() => {
    const s = sessions.find((x) => x.sessionId === sessionId);
    if (s) {
      setInTime(hhmm(s.checkIn) === "—" ? "" : hhmm(s.checkIn));
      setOutTime(s.checkOut ? hhmm(s.checkOut) : "");
      setNextDay(!!s.checkOut && String(s.checkOut).slice(0, 10) > date);
    } else if (sessionId && day) {
      setSessionId("");
    }
  }, [sessionId, sessions, date, day]);

  const minDate = backDays !== null && backDays !== undefined ? addDays(todayIso, -Number(backDays)) : undefined;

  const validate = () => {
    const e = {};
    if (!date) e.date = "Choose a date.";
    else if (date > todayIso) e.date = "The date cannot be in the future.";
    else if (minDate && date < minDate) e.date = `You can ask only for the last ${backDays} day(s).`;
    if (inTime && !TIME_RE.test(inTime)) e.inTime = "Use HH:mm, like 09:30.";
    if (outTime && !TIME_RE.test(outTime)) e.outTime = "Use HH:mm, like 18:00.";
    if (sessionId) {
      if (!inTime && !outTime) e.inTime = "Give at least one time.";
    } else {
      if (!inTime) e.inTime = "Check-in time is needed to add a session.";
      if (!outTime) e.outTime = "Check-out time is needed to add a session.";
    }
    const inAt = inTime ? wallDate(`${date}T${inTime}:00`) : null;
    const outAt = outTime ? wallDate(`${nextDay ? addDays(date, 1) : date}T${outTime}:00`) : null;
    if (!e.inTime && !e.outTime && inAt && outAt && outAt <= inAt) e.outTime = "Check-out must be after check-in.";
    const nowWall = getNow ? getNow() : null;
    if (nowWall) {
      if (!e.inTime && inAt && inAt > nowWall) e.inTime = "This time is in the future.";
      if (!e.outTime && outAt && outAt > nowWall) e.outTime = "This time is in the future.";
    }
    const r = reason.trim();
    if (!r) e.reason = "Write a reason.";
    else if (r.length > 500) e.reason = "Keep the reason under 500 letters.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    setServerError("");
    if (!validate()) return;
    setSaving(true);
    try {
      await attendanceSessionsApi.createCorrection({
        date,
        sessionId: sessionId || null,
        requestedIn: inTime ? `${date}T${inTime}:00` : null,
        requestedOut: outTime ? `${nextDay ? addDays(date, 1) : date}T${outTime}:00` : null,
        reason: reason.trim(),
      });
      notifySuccess("Your request is sent. HR or your manager will check it.");
      onSaved?.();
    } catch (err) {
      setServerError(errorMessage(err, "Could not send the request."));
    } finally {
      setSaving(false);
    }
  };

  const sessionOptions = [
    { value: "", label: "Add a missing session" },
    ...sessions.map((s) => ({
      value: s.sessionId,
      label: `${hhmm(s.checkIn)} → ${s.checkOut ? hhmm(s.checkOut) : "open"}${s.isMissed ? " (missed check-out)" : ""}`,
    })),
  ];

  return (
    <Modal
      open={open}
      title="Ask for correction"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>Send request</Button>
        </>
      }
    >
      {serverError && <div className="att-alert" role="alert">{serverError}</div>}
      <Field label="Date" required error={errors.date}>
        <Input type="date" value={date} max={todayIso} min={minDate} onChange={(e) => { setDate(e.target.value); setSessionId(""); }} />
      </Field>
      {date && <div className="hx-muted" style={{ fontSize: ".8rem", marginTop: "-.4rem" }}>{dayLabelYear(date)}{day?.status ? ` · ${day.status}` : ""}</div>}
      <Field label="What to fix">
        <Select value={sessionId} onChange={(e) => setSessionId(e.target.value)} options={sessionOptions} />
      </Field>
      <div className="att-two">
        <Field label="Check-in time" required={!sessionId} error={errors.inTime}>
          <Input type="time" value={inTime} onChange={(e) => setInTime(e.target.value)} />
        </Field>
        <Field label="Check-out time" required={!sessionId} error={errors.outTime}>
          <Input type="time" value={outTime} onChange={(e) => setOutTime(e.target.value)} />
        </Field>
      </div>
      <Checkbox label="Check-out was on the next day (night shift)" checked={nextDay} onChange={(e) => setNextDay(e.target.checked)} />
      <Field label="Reason" required error={errors.reason}>
        <TextArea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="For example: my phone battery died" />
      </Field>
      <div className="hx-muted" style={{ fontSize: ".78rem", textAlign: "right", marginTop: "-.5rem" }}>{reason.trim().length}/500</div>
    </Modal>
  );
}

import React, { useEffect, useId, useState } from "react";
import { CalendarPlus, Save, Video, Link2 } from "lucide-react";
import { meetingsApi } from "../../services/hrmsApi";
import { Modal, Field, Input, TextArea, Select, Button, notifySuccess, notifyError } from "../../components/hrms";
import PeoplePicker from "./PeoplePicker";
import { DURATIONS, durationLabel, isHttpsUrl, localDateKey, localTime, nextHalfHour, toDate } from "./meetingUtils";

const blankForm = () => {
  const { date, time } = nextHalfHour();
  return { title: "", date, time, duration: "30", people: [], linkMode: "auto", customUrl: "", agenda: "" };
};

const fromMeeting = (m) => {
  const start = toDate(m.startsOn);
  return {
    title: m.title || "",
    date: localDateKey(start),
    time: localTime(start),
    duration: String(m.durationMinutes || 30),
    people: (m.participants || [])
      .filter((p) => !p.isOrganizer)
      .map((p) => ({ userId: p.userId, name: p.name, designationName: p.designationName, hasPhoto: p.hasPhoto })),
    linkMode: m.linkMode === "custom" ? "custom" : "auto",
    customUrl: m.linkMode === "custom" ? m.joinUrl || "" : "",
    agenda: m.agenda || "",
  };
};

const startOf = (form) => {
  if (!form.date || !form.time) return null;
  const d = new Date(`${form.date}T${form.time}`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * Schedule (meeting = {}) or edit (meeting = MeetingDto). Closed when meeting is null.
 * onSaved(savedMeetingOrNull) after a successful save.
 */
export default function MeetingFormModal({ meeting, onClose, onSaved }) {
  const open = !!meeting;
  const isEdit = !!meeting?.meetingId;
  const [form, setForm] = useState(blankForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const ids = { people: useId(), peopleErr: useId(), link: useId(), linkHint: useId() };

  useEffect(() => {
    if (!meeting) return;
    setForm(meeting.meetingId ? fromMeeting(meeting) : blankForm());
    setErrors({});
  }, [meeting]);

  const set = (k) => (e) => {
    const v = e && e.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er));
  };

  const originalStart = isEdit ? toDate(meeting.startsOn).getTime() : null;
  const start = startOf(form);
  const timeChanged = isEdit && start && start.getTime() !== originalStart;

  const durationOptions = (DURATIONS.includes(Number(form.duration)) ? DURATIONS : [...DURATIONS, Number(form.duration)].sort((a, b) => a - b))
    .map((n) => ({ value: String(n), label: durationLabel(n) }));

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = "Give the meeting a title.";
    else if (form.title.trim().length > 200) next.title = "Keep the title under 200 characters.";
    if (!start) next.when = "Pick a date and time.";
    else if ((!isEdit || timeChanged) && start.getTime() < Date.now()) next.when = "Pick a time in the future.";
    if (form.people.length === 0) next.people = "Invite at least one person.";
    if (form.linkMode === "custom" && !isHttpsUrl(form.customUrl)) {
      next.customUrl = "Paste the full meeting link, starting with https:// (Google Meet, Zoom, Teams…).";
    }
    if (form.agenda.length > 4000) next.agenda = "Keep the agenda under 4,000 characters.";
    return next;
  };

  const save = async () => {
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      title: form.title.trim(),
      agenda: form.agenda.trim() || null,
      startsOn: new Date(`${form.date}T${form.time}`).toISOString(),
      durationMinutes: Number(form.duration),
      linkMode: form.linkMode,
      customUrl: form.linkMode === "custom" ? form.customUrl.trim() : null,
      participantUserIds: form.people.map((p) => p.userId),
    };
    setSaving(true);
    try {
      const saved = isEdit ? await meetingsApi.update(meeting.meetingId, body) : await meetingsApi.create(body);
      notifySuccess(isEdit ? "Meeting updated. Everyone invited has been told." : "Meeting scheduled. Invites are on their way.");
      onSaved?.(saved && saved.meetingId ? saved : null);
    } catch (err) {
      notifyError(err, isEdit ? "Couldn't update the meeting." : "Couldn't schedule the meeting.");
    } finally {
      setSaving(false);
    }
  };

  const close = () => { if (!saving) onClose(); };

  return (
    <Modal
      open={open}
      size="lg"
      title={isEdit ? "Edit meeting" : "Schedule a meeting"}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={saving}>Cancel</Button>
          <Button icon={isEdit ? Save : CalendarPlus} onClick={save} loading={saving}>
            {isEdit ? "Save changes" : "Schedule and invite"}
          </Button>
        </>
      }
    >
      <Field label="Title" required error={errors.title}>
        <Input value={form.title} onChange={set("title")} maxLength={200} placeholder="e.g. Weekly design review" autoFocus />
      </Field>

      <div className="mt-when">
        <Field label="Date" required error={errors.when}>
          <Input type="date" value={form.date} onChange={set("date")} min={isEdit ? undefined : localDateKey(new Date())} />
        </Field>
        <Field label="Start time" required>
          <Input type="time" value={form.time} onChange={set("time")} step={300} />
        </Field>
        <Field label="Duration">
          <Select value={form.duration} onChange={set("duration")} options={durationOptions} />
        </Field>
      </div>
      {timeChanged && (
        <p className="mt-note">Changing the time asks everyone to accept or decline again.</p>
      )}

      <div className="hx-field">
        <span className="hx-label" id={ids.people}>People<span className="hx-req">*</span></span>
        <PeoplePicker
          value={form.people}
          onChange={set("people")}
          invalid={!!errors.people}
          labelId={ids.people}
          describedBy={errors.people ? ids.peopleErr : undefined}
        />
        {errors.people && <span className="hx-error" id={ids.peopleErr}>{errors.people}</span>}
      </div>

      <fieldset className="mt-modes">
        <legend className="hx-label">How people join</legend>
        <div className="mt-mode-grid">
          <label className={`mt-mode ${form.linkMode === "auto" ? "selected" : ""}`}>
            <input type="radio" name="mt-link-mode" value="auto" checked={form.linkMode === "auto"} onChange={set("linkMode")} />
            <span className="mt-mode-icon" aria-hidden="true"><Video size={18} /></span>
            <span className="mt-mode-text">
              <span className="mt-mode-title">Video room</span>
              <span className="mt-mode-sub">Created automatically{isEdit && meeting.linkMode === "auto" ? ". The link stays the same." : "."}</span>
            </span>
          </label>
          <label className={`mt-mode ${form.linkMode === "custom" ? "selected" : ""}`}>
            <input type="radio" name="mt-link-mode" value="custom" checked={form.linkMode === "custom"} onChange={set("linkMode")} />
            <span className="mt-mode-icon" aria-hidden="true"><Link2 size={18} /></span>
            <span className="mt-mode-text">
              <span className="mt-mode-title">Use my own link</span>
              <span className="mt-mode-sub">Google Meet, Zoom, Teams or similar.</span>
            </span>
          </label>
        </div>
      </fieldset>

      {form.linkMode === "custom" && (
        <div className="hx-field">
          <label className="hx-label" htmlFor={ids.link}>Meeting link<span className="hx-req">*</span></label>
          <Input
            id={ids.link}
            type="url"
            inputMode="url"
            value={form.customUrl}
            onChange={set("customUrl")}
            placeholder="https://meet.google.com/abc-defg-hij"
            aria-invalid={!!errors.customUrl || undefined}
            aria-describedby={ids.linkHint}
          />
          {errors.customUrl
            ? <span className="hx-error" id={ids.linkHint}>{errors.customUrl}</span>
            : <span className="mt-hint" id={ids.linkHint}>Paste a Google Meet, Zoom or Teams link (starts with https://)</span>}
        </div>
      )}

      <Field label="Agenda (optional)" error={errors.agenda}>
        <TextArea value={form.agenda} onChange={set("agenda")} rows={4} maxLength={4000} placeholder="What will you cover? People see this in the invite." />
      </Field>
    </Modal>
  );
}

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button, Badge, Input, Spinner, useApi, notifySuccess } from "../../components/hrms";
import { errorMessage } from "../../services/http";
import { attendanceSessionsApi, isCompanyAdmin } from "../../services/attendanceSessionsApi";
import "../ess/attendance/attendance.css";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const ROWS = [
  { key: "faceRequired", name: "Face check", help: "Ask for a face photo at every check-in and check-out." },
  { key: "locationRequired", name: "Location check", help: "Employees must be near their branch office (when the branch has a location)." },
  { key: "multipleSessions", name: "Many check-ins a day", help: "Allow more than one check-in and check-out in a day." },
];

const Switch = ({ checked, disabled, onChange, label }) => (
  <label className="att-switch">
    <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span aria-hidden="true" />
  </label>
);

/** Company attendance settings. Everyone who opens the page can read them; only Admin can save (the API checks). */
export default function AttendanceSettingsCard() {
  const canEdit = isCompanyAdmin();
  const { data, loading, error, reload } = useApi(() => attendanceSessionsApi.settings(), [], { silent: true });
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverErr, setServerErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (data) setForm({ ...data, correctionBackDays: String(data.correctionBackDays ?? 7) }); }, [data]);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <div className="att-alert" role="alert">{errorMessage(error, "Could not load the settings.")}</div>;
  if (!form) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = data && (
    ROWS.some((r) => !!form[r.key] !== !!data[r.key])
    || form.autoCloseAt !== data.autoCloseAt
    || Number(form.correctionBackDays) !== Number(data.correctionBackDays)
  );

  const save = async () => {
    const e = {};
    if (!TIME_RE.test(form.autoCloseAt || "")) e.autoCloseAt = "Use HH:mm, like 23:59.";
    const days = Number(form.correctionBackDays);
    if (form.correctionBackDays === "" || !Number.isInteger(days) || days < 0 || days > 60) e.correctionBackDays = "Use a number from 0 to 60.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setServerErr("");
    try {
      await attendanceSessionsApi.saveSettings({
        faceRequired: !!form.faceRequired,
        locationRequired: !!form.locationRequired,
        multipleSessions: !!form.multipleSessions,
        autoCloseAt: form.autoCloseAt,
        correctionBackDays: days,
      });
      notifySuccess("Attendance settings saved.");
      reload();
    } catch (err) {
      setServerErr(errorMessage(err, "Could not save the settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: ".75rem" }}>
      <div className="hx-muted" style={{ fontSize: ".85rem" }}>
        {canEdit ? "These apply to the whole company." : "These apply to the whole company. Only Admin can change them."}
      </div>
      {serverErr && <div className="att-alert" role="alert">{serverErr}</div>}
      <div className="att-set-list">
        {ROWS.map((r) => (
          <div key={r.key} className="att-set-row">
            <div><div className="att-set-name">{r.name}</div><div className="att-set-help">{r.help}</div></div>
            {canEdit
              ? <Switch label={r.name} checked={!!form[r.key]} onChange={(v) => set(r.key, v)} />
              : <Badge color={form[r.key] ? "green" : "gray"}>{form[r.key] ? "On" : "Off"}</Badge>}
          </div>
        ))}
        <div className="att-set-row">
          <div>
            <div className="att-set-name">Close open sessions at</div>
            <div className="att-set-help">Forgotten check-outs of day shifts are closed at this time and marked "Missed".</div>
            {errors.autoCloseAt && <span className="hx-error">{errors.autoCloseAt}</span>}
          </div>
          {canEdit
            ? <Input type="time" aria-label="Close open sessions at" value={form.autoCloseAt || ""} onChange={(e) => set("autoCloseAt", e.target.value)} />
            : <Badge color="blue">{form.autoCloseAt}</Badge>}
        </div>
        <div className="att-set-row">
          <div>
            <div className="att-set-name">Back-dated corrections</div>
            <div className="att-set-help">How many days back employees may ask for a correction (0 to 60).</div>
            {errors.correctionBackDays && <span className="hx-error">{errors.correctionBackDays}</span>}
          </div>
          {canEdit
            ? <Input type="number" min="0" max="60" step="1" aria-label="Back-dated corrections, days" value={form.correctionBackDays} onChange={(e) => set("correctionBackDays", e.target.value)} />
            : <Badge color="blue">{form.correctionBackDays} days</Badge>}
        </div>
      </div>
      {canEdit && (
        <div className="hx-row" style={{ justifyContent: "flex-end" }}>
          <Button variant="ghost" disabled={!dirty || saving} onClick={() => { setErrors({}); setServerErr(""); setForm({ ...data, correctionBackDays: String(data.correctionBackDays) }); }}>Undo</Button>
          <Button icon={Save} loading={saving} disabled={!dirty} onClick={save}>Save settings</Button>
        </div>
      )}
    </div>
  );
}

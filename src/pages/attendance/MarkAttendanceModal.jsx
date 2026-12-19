import React, { useEffect, useState } from "react";
import { attendanceApi } from "../../services/hrmsApi";
import {
  Modal, Button, Field, Input, Select, TextArea, notifyError, notifySuccess, formatDate,
} from "../../components/hrms";

const STATUS_OPTIONS = [
  { value: "Present", label: "Present" },
  { value: "Late", label: "Late" },
  { value: "HalfDay", label: "Half day" },
  { value: "Absent", label: "Absent" },
];

/** "2026-12-09T09:30:00" → "09:30" (local wall time as stored by the API). */
const toHm = (v) => {
  if (!v) return "";
  const m = /T(\d{2}:\d{2})/.exec(v);
  if (m) return m[1];
  const d = new Date(v);
  return isNaN(d) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function MarkAttendanceModal({ row, date, onClose, onSaved }) {
  const [form, setForm] = useState({ checkIn: "", checkOut: "", status: "", remarks: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!row) return;
    const marked = ["Present", "Late", "HalfDay", "Absent"].includes(row.status);
    setForm({
      checkIn: toHm(row.checkIn),
      checkOut: toHm(row.checkOut),
      status: marked && row.status === "Absent" ? "Absent" : "",
      remarks: row.remarks || "",
    });
    setError("");
  }, [row]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (!form.status && !form.checkIn) {
      setError("Enter a check-in time or choose a status.");
      return;
    }
    if (form.checkIn && form.checkOut && form.checkOut <= form.checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }
    setSaving(true);
    try {
      await attendanceApi.mark({
        employeeId: row.employeeId,
        date,
        checkIn: form.checkIn || null,
        checkOut: form.checkOut || null,
        status: form.status || null,
        remarks: form.remarks || null,
      });
      notifySuccess("Attendance saved.");
      onSaved();
    } catch (err) {
      notifyError(err, "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!row}
      title={row ? `Attendance · ${row.fullName}` : ""}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>Save</Button>
        </>
      }
    >
      {row && (
        <>
          <div className="hx-muted" style={{ fontSize: ".85rem" }}>
            {formatDate(date)} · {row.shiftName ? `${row.shiftName} (${(row.shiftStart || "").slice(0, 5)}–${(row.shiftEnd || "").slice(0, 5)})` : "No shift assigned"}
          </div>
          <div className="hx-grid hx-grid-2">
            <Field label="Check-in">
              <Input type="time" value={form.checkIn} onChange={set("checkIn")} />
            </Field>
            <Field label="Check-out">
              <Input type="time" value={form.checkOut} onChange={set("checkOut")} />
            </Field>
          </div>
          <Field label="Status" error={error}>
            <Select
              value={form.status}
              onChange={set("status")}
              options={STATUS_OPTIONS}
              placeholder="Auto (from times, shift and attendance rule)"
            />
          </Field>
          <Field label="Remarks">
            <TextArea value={form.remarks} onChange={set("remarks")} placeholder="Optional" />
          </Field>
        </>
      )}
    </Modal>
  );
}

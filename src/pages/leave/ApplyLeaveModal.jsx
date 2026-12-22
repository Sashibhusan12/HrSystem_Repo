import React, { useEffect, useState } from "react";
import { leaveApi } from "../../services/hrmsApi";
import {
  Modal, Button, Field, Input, Select, TextArea, Checkbox, notifyError, notifySuccess,
  formatDate, formatNumber, toOptions,
} from "../../components/hrms";
import { employeeOptions } from "./useLookups";

const EMPTY = { employeeId: "", leaveTypeId: "", fromDate: "", toDate: "", isHalfDay: false, halfDaySession: "First", reason: "" };

/**
 * Apply leave. Pass `employees` to apply on someone's behalf (HR);
 * omit it to apply for the logged-in employee.
 */
export default function ApplyLeaveModal({ open, employees, leaveTypes, onClose, onSaved }) {
  const onBehalf = Array.isArray(employees);
  const [form, setForm] = useState(EMPTY);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) { setForm(EMPTY); setPreview(null); setErrors({}); }
  }, [open]);

  const sameDay = form.fromDate && form.fromDate === form.toDate;

  // Live preview of working days and balance.
  useEffect(() => {
    if (!open) return undefined;
    const ready = form.leaveTypeId && form.fromDate && form.toDate && form.toDate >= form.fromDate
      && (!onBehalf || form.employeeId);
    if (!ready) { setPreview(null); return undefined; }
    let alive = true;
    setPreviewing(true);
    const t = setTimeout(() => {
      leaveApi
        .calculateDays({
          employeeId: onBehalf ? form.employeeId : undefined,
          leaveTypeId: form.leaveTypeId,
          fromDate: form.fromDate,
          toDate: form.toDate,
          isHalfDay: sameDay && form.isHalfDay,
        })
        .then((res) => alive && setPreview(res))
        .catch((err) => { if (alive) { setPreview(null); notifyError(err, "Could not calculate leave days."); } })
        .finally(() => alive && setPreviewing(false));
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [open, onBehalf, form.employeeId, form.leaveTypeId, form.fromDate, form.toDate, form.isHalfDay, sameDay]);

  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "fromDate" && (!f.toDate || f.toDate < v)) next.toDate = v;
      if ((k === "fromDate" || k === "toDate") && next.fromDate !== next.toDate) next.isHalfDay = false;
      return next;
    });
  };

  const validate = () => {
    const e = {};
    if (onBehalf && !form.employeeId) e.employeeId = "Select an employee.";
    if (!form.leaveTypeId) e.leaveTypeId = "Select a leave type.";
    if (!form.fromDate) e.fromDate = "Required.";
    if (!form.toDate) e.toDate = "Required.";
    else if (form.fromDate && form.toDate < form.fromDate) e.toDate = "Must be on or after the from date.";
    if (form.fromDate && form.toDate && form.fromDate.slice(0, 4) !== form.toDate.slice(0, 4))
      e.toDate = "Apply separately for each calendar year.";
    if (preview && Number(preview.days) <= 0) e.toDate = "No working days in this range.";
    if (preview && preview.available !== null && preview.available !== undefined && Number(preview.days) > Number(preview.available))
      e.leaveTypeId = `Only ${formatNumber(preview.available, 1)} day(s) available.`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const res = await leaveApi.apply({
        employeeId: onBehalf ? form.employeeId : undefined,
        leaveTypeId: form.leaveTypeId,
        fromDate: form.fromDate,
        toDate: form.toDate,
        isHalfDay: !!(sameDay && form.isHalfDay),
        halfDaySession: sameDay && form.isHalfDay ? form.halfDaySession : undefined,
        reason: form.reason || null,
      });
      notifySuccess(`Leave applied for ${formatNumber(res?.days ?? preview?.days ?? 0, 1)} day(s).`);
      onSaved?.();
    } catch (err) {
      notifyError(err, "Failed to apply leave.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={onBehalf ? "Apply leave on behalf" : "Apply leave"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} disabled={previewing} onClick={submit}>Submit</Button>
        </>
      }
    >
      {onBehalf && (
        <Field label="Employee" required error={errors.employeeId}>
          <Select value={form.employeeId} onChange={set("employeeId")} options={employeeOptions(employees)} placeholder="Select employee" />
        </Field>
      )}
      <Field label="Leave type" required error={errors.leaveTypeId}>
        <Select value={form.leaveTypeId} onChange={set("leaveTypeId")} options={toOptions(leaveTypes)} placeholder="Select leave type" />
      </Field>
      <div className="hx-grid hx-grid-2">
        <Field label="From" required error={errors.fromDate}>
          <Input type="date" value={form.fromDate} onChange={set("fromDate")} />
        </Field>
        <Field label="To" required error={errors.toDate}>
          <Input type="date" value={form.toDate} min={form.fromDate || undefined} onChange={set("toDate")} />
        </Field>
      </div>
      {sameDay && <Checkbox label="Half day" checked={form.isHalfDay} onChange={set("isHalfDay")} />}
      {sameDay && form.isHalfDay && (
        <Field label="Which half">
          <Select
            value={form.halfDaySession}
            onChange={set("halfDaySession")}
            options={[{ value: "First", label: "First half" }, { value: "Second", label: "Second half" }]}
          />
        </Field>
      )}
      <Field label="Reason">
        <TextArea value={form.reason} onChange={set("reason")} placeholder="Optional" maxLength={500} />
      </Field>

      {(preview || previewing) && (
        <div className="hx-card" style={{ padding: ".75rem 1rem", fontSize: ".85rem" }}>
          {previewing && !preview ? (
            <span className="hx-muted">Calculating…</span>
          ) : (
            <>
              <div className="hx-row">
                <span>Working days: <b>{formatNumber(preview.days, 1)}</b></span>
                {preview.available !== null && preview.available !== undefined && (
                  <span className="hx-muted">· Available: <b>{formatNumber(preview.available, 1)}</b></span>
                )}
              </div>
              {preview.attachmentRequired && (
                <div style={{ marginTop: ".35rem", color: "var(--c-saffron)" }}>
                  Document needed for this leave. Add it from Leave Requests (Files) before approving.
                </div>
              )}
              {preview.excludedDates?.length > 0 && (
                <div className="hx-muted" style={{ marginTop: ".35rem", fontSize: ".78rem" }}>
                  Excluded: {preview.excludedDates.map((d) => `${formatDate(d.date)} (${d.reason})`).join(", ")}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

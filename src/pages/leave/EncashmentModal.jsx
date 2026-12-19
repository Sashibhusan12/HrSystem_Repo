import React, { useEffect, useState } from "react";
import { leaveApi } from "../../services/hrmsApi";
import {
  Modal, Button, Field, Input, Select, TextArea, notifyError, notifySuccess,
  formatMoney, formatNumber, toOptions, yearOptions, currentYear,
} from "../../components/hrms";
import { employeeOptions } from "./useLookups";

const EMPTY = { employeeId: "", leaveTypeId: "", year: currentYear(), days: "", remarks: "" };

/** New encashment request. Pass `employees` for HR (on behalf); omit for self. */
export default function EncashmentModal({ open, employees, leaveTypes, onClose, onSaved }) {
  const onBehalf = Array.isArray(employees);
  const [form, setForm] = useState(EMPTY);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const encashable = (leaveTypes || []).filter((t) => t.encashment);

  useEffect(() => {
    if (open) { setForm({ ...EMPTY, year: currentYear() }); setQuote(null); setErrors({}); }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const ready = form.leaveTypeId && form.year && (!onBehalf || form.employeeId);
    if (!ready) { setQuote(null); return undefined; }
    let alive = true;
    setQuoting(true);
    const t = setTimeout(() => {
      leaveApi
        .encashmentQuote({
          employeeId: onBehalf ? form.employeeId : undefined,
          leaveTypeId: form.leaveTypeId,
          year: form.year,
          days: Number(form.days) > 0 ? form.days : undefined,
        })
        .then((res) => alive && setQuote(res))
        .catch((err) => { if (alive) { setQuote(null); notifyError(err, "Could not fetch a quote."); } })
        .finally(() => alive && setQuoting(false));
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [open, onBehalf, form.employeeId, form.leaveTypeId, form.year, form.days]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    const e = {};
    const days = Number(form.days);
    if (onBehalf && !form.employeeId) e.employeeId = "Select an employee.";
    if (!form.leaveTypeId) e.leaveTypeId = "Select a leave type.";
    if (!(days > 0)) e.days = "Enter the number of days.";
    else if (quote && days > Number(quote.available)) e.days = `Only ${formatNumber(quote.available, 1)} day(s) available.`;
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      await leaveApi.requestEncashment({
        employeeId: onBehalf ? form.employeeId : undefined,
        leaveTypeId: form.leaveTypeId,
        year: Number(form.year),
        days,
        remarks: form.remarks || null,
      });
      notifySuccess("Encashment request created.");
      onSaved?.();
    } catch (err) {
      notifyError(err, "Failed to create encashment.");
    } finally {
      setSaving(false);
    }
  };

  const days = Number(form.days) || 0;
  const amount = quote ? (quote.amount && days > 0 ? quote.amount : Number(quote.perDayAmount || 0) * days) : 0;

  return (
    <Modal
      open={open}
      title="New leave encashment"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} disabled={quoting} onClick={submit}>Submit</Button>
        </>
      }
    >
      {encashable.length === 0 && (
        <div className="hx-error">No leave type allows encashment. Enable it under Organization Setup → Leave Types.</div>
      )}
      {onBehalf && (
        <Field label="Employee" required error={errors.employeeId}>
          <Select value={form.employeeId} onChange={set("employeeId")} options={employeeOptions(employees)} placeholder="Select employee" />
        </Field>
      )}
      <div className="hx-grid hx-grid-2">
        <Field label="Leave type" required error={errors.leaveTypeId}>
          <Select value={form.leaveTypeId} onChange={set("leaveTypeId")} options={toOptions(encashable)} placeholder="Select type" />
        </Field>
        <Field label="Balance year" required>
          <Select value={form.year} onChange={set("year")} options={yearOptions(2, 0)} />
        </Field>
      </div>
      <Field label="Days to encash" required error={errors.days}>
        <Input type="number" min="0.5" step="0.5" value={form.days} onChange={set("days")} />
      </Field>
      <Field label="Remarks">
        <TextArea value={form.remarks} onChange={set("remarks")} placeholder="Optional" maxLength={500} />
      </Field>

      {(quote || quoting) && (
        <div className="hx-card" style={{ padding: ".75rem 1rem", fontSize: ".85rem" }}>
          {quoting && !quote ? (
            <span className="hx-muted">Calculating…</span>
          ) : (
            <dl className="hx-kv">
              <dt>Available</dt><dd>{formatNumber(quote.available, 1)} days</dd>
              <dt>Per-day amount</dt><dd>{formatMoney(quote.perDayAmount)}</dd>
              <dt>Estimated amount</dt><dd><b>{formatMoney(amount)}</b></dd>
            </dl>
          )}
        </div>
      )}
    </Modal>
  );
}

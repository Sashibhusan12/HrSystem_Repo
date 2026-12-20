import React, { useEffect, useState } from "react";
import {
  Modal, Field, Input, Select, TextArea, Checkbox, Button,
  notifySuccess, notifyError, formatDate, formatMoney, todayISO, currentYear,
} from "../../components/hrms";
import { errorMessage } from "../../services/http";
import { leaveApi } from "../../services/hrmsApi";

/** Leave types the employee may use: genderApplicable "All"/empty, or matching gender. */
export const typesForGender = (leaveTypes = [], gender) =>
  leaveTypes.filter((t) => {
    const g = (t.genderApplicable || "All").toLowerCase();
    return g === "all" || !gender || g === String(gender).toLowerCase();
  });

/** Runs fn after `delay` ms when deps change; cancels stale runs. */
const useDebounced = (fn, deps, delay = 350) => {
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => fn(() => cancelled), delay);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};

const EMPTY_LEAVE = { leaveTypeId: "", fromDate: "", toDate: "", isHalfDay: false, reason: "" };

const Info = ({ children, tone }) => (
  <div style={{
    fontSize: ".83rem", padding: ".6rem .75rem", borderRadius: 9,
    background: tone === "error" ? "rgba(224,82,82,.1)" : "rgba(201,168,76,.08)",
    color: tone === "error" ? "var(--accent-red)" : "var(--text-secondary)",
    border: `1px solid ${tone === "error" ? "rgba(224,82,82,.3)" : "var(--navy-border)"}`,
  }}>{children}</div>
);

/** initial: values to start with, e.g. from the HR Assistant. */
export const ApplyLeaveModal = ({ open, onClose, leaveTypes, onSaved, initial }) => {
  const [form, setForm] = useState(EMPTY_LEAVE);
  const [calc, setCalc] = useState(null); // { days, excludedDates, available } | { error }
  const [calcLoading, setCalcLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setForm({ ...EMPTY_LEAVE, ...initial }); setCalc(null); setErrors({}); }
  }, [open, initial]);

  const set = (key, value) => setForm((f) => {
    const next = { ...f, [key]: value };
    if (key === "fromDate" && (!next.toDate || next.toDate < value)) next.toDate = value;
    if (next.fromDate !== next.toDate) next.isHalfDay = false;
    return next;
  });

  const datesValid = form.fromDate && form.toDate && form.toDate >= form.fromDate;

  useDebounced(async (isCancelled) => {
    if (!open || !form.leaveTypeId || !datesValid) { setCalc(null); setCalcLoading(false); return; }
    setCalcLoading(true);
    try {
      const res = await leaveApi.calculateDays({
        leaveTypeId: form.leaveTypeId, fromDate: form.fromDate, toDate: form.toDate, isHalfDay: form.isHalfDay,
      });
      if (!isCancelled()) setCalc(res);
    } catch (err) {
      if (!isCancelled()) setCalc({ error: errorMessage(err, "Could not calculate days.") });
    } finally {
      if (!isCancelled()) setCalcLoading(false);
    }
  }, [open, form.leaveTypeId, form.fromDate, form.toDate, form.isHalfDay]);

  const selectedType = leaveTypes.find((t) => t.id === form.leaveTypeId);
  const hasLimit = selectedType?.isPaid && typeof calc?.available === "number";
  const overBalance = hasLimit && calc.days > calc.available;

  const validate = () => {
    const e = {};
    if (!form.leaveTypeId) e.leaveTypeId = "Choose a leave type.";
    if (!form.fromDate) e.fromDate = "Choose a start date.";
    if (!form.toDate) e.toDate = "Choose an end date.";
    else if (form.fromDate && form.toDate < form.fromDate) e.toDate = "End date can't be before the start date.";
    if (form.fromDate && form.toDate && form.fromDate.slice(0, 4) !== form.toDate.slice(0, 4))
      e.toDate = "Apply separately for each calendar year.";
    if (!form.reason.trim()) e.reason = "Add a short reason.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    if (calc && !calc.error && calc.days <= 0) return notifyError("Those dates are all holidays or weekly offs.");
    if (overBalance) return notifyError(`Only ${calc.available} day(s) available for ${selectedType.name}.`);
    setSaving(true);
    try {
      const res = await leaveApi.apply({ ...form, reason: form.reason.trim() });
      notifySuccess(`Leave request submitted (${res?.days ?? calc?.days ?? ""} day(s)).`);
      onSaved?.();
      onClose();
    } catch (err) {
      notifyError(err, "Could not submit the leave request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Apply for leave"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} disabled={calcLoading || overBalance} onClick={submit}>Submit request</Button>
        </>
      }
    >
      <Field label="Leave type" required error={errors.leaveTypeId}>
        <Select
          value={form.leaveTypeId}
          onChange={(e) => set("leaveTypeId", e.target.value)}
          placeholder="Select leave type"
          options={leaveTypes.map((t) => ({ value: t.id, label: `${t.name}${t.isPaid ? "" : " (unpaid)"}` }))}
        />
      </Field>
      <div className="hx-grid hx-grid-2">
        <Field label="From" required error={errors.fromDate}>
          <Input type="date" value={form.fromDate} onChange={(e) => set("fromDate", e.target.value)} />
        </Field>
        <Field label="To" required error={errors.toDate}>
          <Input type="date" value={form.toDate} min={form.fromDate || undefined} onChange={(e) => set("toDate", e.target.value)} />
        </Field>
      </div>
      {form.fromDate && form.fromDate === form.toDate && (
        <Checkbox label="Half day" checked={form.isHalfDay} onChange={(e) => set("isHalfDay", e.target.checked)} />
      )}
      <Field label="Reason" required error={errors.reason}>
        <TextArea value={form.reason} maxLength={500} onChange={(e) => set("reason", e.target.value)} />
      </Field>

      {calcLoading && <Info>Calculating days…</Info>}
      {!calcLoading && calc?.error && <Info tone="error">{calc.error}</Info>}
      {!calcLoading && calc && !calc.error && (
        <Info tone={overBalance || calc.days <= 0 ? "error" : undefined}>
          <strong>{calc.days}</strong> working day(s)
          {typeof calc.available === "number" && <> · <strong>{calc.available}</strong> available</>}
          {overBalance && " — not enough balance."}
          {calc.excludedDates?.length > 0 && (
            <div style={{ marginTop: ".35rem" }}>
              Excluded: {calc.excludedDates.map((d) => `${formatDate(d.date)} (${d.reason})`).join(", ")}
            </div>
          )}
        </Info>
      )}
    </Modal>
  );
};

const EMPTY_ENCASH = { leaveTypeId: "", days: "", remarks: "" };

export const EncashmentModal = ({ open, onClose, leaveTypes, onSaved }) => {
  const [form, setForm] = useState(EMPTY_ENCASH);
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const year = currentYear();

  useEffect(() => {
    if (open) { setForm(EMPTY_ENCASH); setQuote(null); setErrors({}); }
  }, [open]);

  const days = Number(form.days);

  useDebounced(async (isCancelled) => {
    if (!open || !form.leaveTypeId) { setQuote(null); setQuoteLoading(false); return; }
    setQuoteLoading(true);
    try {
      const res = await leaveApi.encashmentQuote({ leaveTypeId: form.leaveTypeId, year, days: days > 0 ? days : 0 });
      if (!isCancelled()) setQuote(res);
    } catch (err) {
      if (!isCancelled()) setQuote({ error: errorMessage(err, "Could not get a quote.") });
    } finally {
      if (!isCancelled()) setQuoteLoading(false);
    }
  }, [open, form.leaveTypeId, form.days]);

  const submit = async () => {
    const e = {};
    if (!form.leaveTypeId) e.leaveTypeId = "Choose a leave type.";
    if (!(days > 0)) e.days = "Enter the number of days.";
    else if ((days * 2) % 1 !== 0) e.days = "Use whole or half days.";
    else if (typeof quote?.available === "number" && days > quote.available) e.days = `Only ${quote.available} day(s) available.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await leaveApi.requestEncashment({ leaveTypeId: form.leaveTypeId, year, days, remarks: form.remarks.trim() });
      notifySuccess("Encashment request submitted.");
      onSaved?.();
      onClose();
    } catch (err) {
      notifyError(err, "Could not submit the encashment request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={`Request leave encashment (${year})`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} disabled={quoteLoading} onClick={submit}>Submit request</Button>
        </>
      }
    >
      {leaveTypes.length === 0 ? (
        <Info>None of your leave types can be encashed.</Info>
      ) : (
        <>
          <Field label="Leave type" required error={errors.leaveTypeId}>
            <Select
              value={form.leaveTypeId}
              onChange={(e) => setForm((f) => ({ ...f, leaveTypeId: e.target.value }))}
              placeholder="Select leave type"
              options={leaveTypes.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Field>
          <Field label="Days" required error={errors.days}>
            <Input type="number" min="0.5" step="0.5" value={form.days}
              onChange={(e) => setForm((f) => ({ ...f, days: e.target.value }))} />
          </Field>
          <Field label="Remarks">
            <TextArea value={form.remarks} maxLength={500} onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))} />
          </Field>
          {quoteLoading && <Info>Getting a quote…</Info>}
          {!quoteLoading && quote?.error && <Info tone="error">{quote.error}</Info>}
          {!quoteLoading && quote && !quote.error && (
            <Info>
              Available: <strong>{quote.available}</strong> day(s) · Per day: <strong>{formatMoney(quote.perDayAmount)}</strong>
              {days > 0 && <> · Estimated amount: <strong>{formatMoney(quote.amount)}</strong></>}
              <div style={{ marginTop: ".3rem" }}>Approved encashments are paid with the next payroll run.</div>
            </Info>
          )}
        </>
      )}
    </Modal>
  );
};

/** Pending, or Approved and starting after today. */
export const canCancel = (r) =>
  r.status === "Pending" || (r.status === "Approved" && String(r.fromDate).slice(0, 10) > todayISO());

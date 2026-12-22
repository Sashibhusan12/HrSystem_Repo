import React, { useEffect, useState } from "react";
import {
  Modal, Field, Input, Select, TextArea, Button,
  notifySuccess, notifyError, formatDate, formatMoney, todayISO, currentYear,
} from "../../components/hrms";
import { errorMessage } from "../../services/http";
import { leaveApi } from "../../services/hrmsApi";
import { Segmented, Note, Group, FilePicker, uploadFiles } from "./leave/leaveShared";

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

const DAY_MODES = [
  { value: "full", label: "Full day(s)" },
  { value: "first", label: "First half" },
  { value: "second", label: "Second half" },
];

const EMPTY_LEAVE = { leaveTypeId: "", fromDate: "", toDate: "", mode: "full", reason: "" };

const Info = ({ children, tone }) => <Note tone={tone}>{children}</Note>;

/** Form values from `initial` (e.g. the HR Assistant: { leaveTypeId, fromDate, toDate, isHalfDay, reason }). */
const fromInitial = (initial) => {
  if (!initial) return EMPTY_LEAVE;
  const { isHalfDay, halfDaySession, ...rest } = initial;
  const mode = isHalfDay ? (String(halfDaySession || "").toLowerCase() === "second" ? "second" : "first") : "full";
  const next = { ...EMPTY_LEAVE, ...rest, mode };
  if (mode !== "full") next.toDate = next.fromDate;
  return next;
};

/** initial: values to start with, e.g. from the HR Assistant. */
export const ApplyLeaveModal = ({ open, onClose, leaveTypes, onSaved, initial }) => {
  const [form, setForm] = useState(EMPTY_LEAVE);
  const [files, setFiles] = useState([]);
  const [calc, setCalc] = useState(null); // { days, excludedDates, available, attachmentRequired } | { error }
  const [calcLoading, setCalcLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (open) { setForm(fromInitial(initial)); setFiles([]); setCalc(null); setErrors({}); setServerError(null); }
  }, [open, initial]);

  const half = form.mode !== "full";

  const set = (key, value) => {
    setServerError(null);
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "fromDate" && (half || !next.toDate || next.toDate < value)) next.toDate = value;
      if (key === "mode" && value !== "full") next.toDate = next.fromDate;
      return next;
    });
  };

  const datesValid = form.fromDate && form.toDate && form.toDate >= form.fromDate;

  useDebounced(async (isCancelled) => {
    if (!open || !form.leaveTypeId || !datesValid) { setCalc(null); setCalcLoading(false); return; }
    setCalcLoading(true);
    try {
      const res = await leaveApi.calculateDays({
        leaveTypeId: form.leaveTypeId, fromDate: form.fromDate, toDate: form.toDate, isHalfDay: half,
      });
      if (!isCancelled()) setCalc(res);
    } catch (err) {
      if (!isCancelled()) setCalc({ error: errorMessage(err, "Could not count the days.") });
    } finally {
      if (!isCancelled()) setCalcLoading(false);
    }
  }, [open, form.leaveTypeId, form.fromDate, form.toDate, half]);

  const selectedType = leaveTypes.find((t) => t.id === form.leaveTypeId);
  const hasLimit = selectedType?.isPaid && typeof calc?.available === "number";
  const overBalance = hasLimit && calc.days > calc.available;
  const docNeeded = !!calc?.attachmentRequired;
  const pastStart = form.fromDate && form.fromDate < todayISO();

  const validate = () => {
    const e = {};
    if (!form.leaveTypeId) e.leaveTypeId = "Choose a leave type.";
    if (!form.fromDate) e.fromDate = half ? "Choose the date." : "Choose a start date.";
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
    if (calc && !calc.error && calc.days <= 0) return setServerError("Those dates are all holidays or weekly offs.");
    if (overBalance) return setServerError(`Only ${calc.available} day(s) available for ${selectedType.name}.`);
    setSaving(true);
    setServerError(null);
    let res;
    try {
      res = await leaveApi.apply({
        leaveTypeId: form.leaveTypeId,
        fromDate: form.fromDate,
        toDate: half ? form.fromDate : form.toDate,
        isHalfDay: half,
        halfDaySession: half ? (form.mode === "second" ? "Second" : "First") : undefined,
        reason: form.reason.trim(),
      });
    } catch (err) {
      setServerError(errorMessage(err, "Could not send the leave request."));
      setSaving(false);
      return;
    }
    const days = res?.days ?? calc?.days ?? "";
    if (files.length && res?.leaveRequestId) {
      const failed = await uploadFiles(res.leaveRequestId, files);
      if (failed.length) {
        notifyError(`Leave request sent, but ${failed.length === 1 ? "a file was" : "some files were"} not added. Add ${failed.length === 1 ? "it" : "them"} again from My requests. ${failed.join(" ")}`);
      } else {
        notifySuccess(`Leave request sent (${days} day(s)) with ${files.length} file(s).`);
      }
    } else if (res?.attachmentRequired) {
      notifySuccess(`Leave request sent (${days} day(s)). Please add the document from My requests.`);
    } else {
      notifySuccess(`Leave request sent (${days} day(s)).`);
    }
    setSaving(false);
    onSaved?.();
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Apply for leave"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} disabled={calcLoading || overBalance} onClick={submit}>Send request</Button>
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
      <Group label="Day type">
        <Segmented block label="Day type" options={DAY_MODES} value={form.mode} onChange={(v) => set("mode", v)} />
      </Group>
      {half ? (
        <Field label="Date" required error={errors.fromDate}>
          <Input type="date" value={form.fromDate} onChange={(e) => set("fromDate", e.target.value)} />
        </Field>
      ) : (
        <div className="hx-grid hx-grid-2">
          <Field label="From" required error={errors.fromDate}>
            <Input type="date" value={form.fromDate} onChange={(e) => set("fromDate", e.target.value)} />
          </Field>
          <Field label="To" required error={errors.toDate}>
            <Input type="date" value={form.toDate} min={form.fromDate || undefined} onChange={(e) => set("toDate", e.target.value)} />
          </Field>
        </div>
      )}
      {pastStart && (
        <Info tone="warn">This date is in the past. Only some leave types allow past dates.</Info>
      )}
      <Field label="Reason" required error={errors.reason}>
        <TextArea value={form.reason} maxLength={1000} onChange={(e) => set("reason", e.target.value)} />
      </Field>

      {calcLoading && <Info>Counting days…</Info>}
      {!calcLoading && calc?.error && <Info tone="error">{calc.error}</Info>}
      {!calcLoading && calc && !calc.error && (
        <Info tone={overBalance || calc.days <= 0 ? "error" : "ok"}>
          <strong>{calc.days}</strong> day(s) of leave
          {half && <> · {form.mode === "second" ? "second" : "first"} half</>}
          {typeof calc.available === "number" && <> · <strong>{calc.available}</strong> available</>}
          {overBalance && " — not enough balance."}
          {calc.excludedDates?.length > 0 && (
            <div style={{ marginTop: ".35rem" }}>
              Not counted: {calc.excludedDates.map((d) => `${formatDate(d.date)} (${d.reason})`).join(", ")}
            </div>
          )}
        </Info>
      )}
      {!calcLoading && docNeeded && (
        <Info tone="warn">
          <strong>Document needed.</strong> Add a file (for example a doctor's note). You can also add it later from
          My requests, but your leave can't be approved without it.
        </Info>
      )}

      <Group label={docNeeded ? "Document" : "Attach a file (optional)"}>
        <FilePicker files={files} onChange={setFiles} needed={docNeeded} disabled={saving} />
      </Group>

      {serverError && (
        <Info tone="error"><strong>Can't send this request.</strong> {serverError}</Info>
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

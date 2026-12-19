import React, { useEffect, useState } from "react";
import { leaveApi } from "../../services/hrmsApi";
import {
  Modal, Button, Field, Input, Checkbox, notifyError, notifySuccess, formatNumber,
} from "../../components/hrms";

/** Adjust allocated / carried-forward on one balance row. target: { employee, balance } */
export function AdjustBalanceModal({ target, year, onClose, onSaved }) {
  const [form, setForm] = useState({ allocated: "", carriedForward: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (target) {
      setForm({
        allocated: String(target.balance.allocated ?? 0),
        carriedForward: String(target.balance.carriedForward ?? 0),
      });
      setError("");
    }
  }, [target]);

  const save = async () => {
    const allocated = Number(form.allocated);
    const carriedForward = Number(form.carriedForward);
    if (form.allocated === "" || isNaN(allocated) || allocated < 0 || isNaN(carriedForward) || carriedForward < 0) {
      setError("Enter non-negative numbers.");
      return;
    }
    const b = target.balance;
    const committed = Number(b.used || 0) + Number(b.encashed || 0);
    if (allocated + carriedForward < committed) {
      setError(`Total cannot be below used + encashed (${formatNumber(committed, 1)}).`);
      return;
    }
    setSaving(true);
    try {
      await leaveApi.updateBalance(b.leaveBalanceId, { allocated, carriedForward });
      notifySuccess("Balance updated.");
      onSaved();
    } catch (err) {
      notifyError(err, "Failed to update balance.");
    } finally {
      setSaving(false);
    }
  };

  const b = target?.balance;
  return (
    <Modal
      open={!!target}
      title={target ? `${b.leaveTypeName} · ${target.employee.fullName}` : ""}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>Save</Button>
        </>
      }
    >
      {target && (
        <>
          <dl className="hx-kv">
            <dt>Year</dt><dd>{year}</dd>
            <dt>Used</dt><dd>{formatNumber(b.used, 1)}</dd>
            <dt>Encashed</dt><dd>{formatNumber(b.encashed, 1)}</dd>
            <dt>Pending requests</dt><dd>{formatNumber(b.pending, 1)}</dd>
            <dt>Available now</dt><dd><b>{formatNumber(b.available, 1)}</b></dd>
          </dl>
          <div className="hx-grid hx-grid-2">
            <Field label="Allocated" required error={error}>
              <Input type="number" min="0" step="0.5" value={form.allocated} onChange={(e) => setForm((f) => ({ ...f, allocated: e.target.value }))} />
            </Field>
            <Field label="Carried forward">
              <Input type="number" min="0" step="0.5" value={form.carriedForward} onChange={(e) => setForm((f) => ({ ...f, carriedForward: e.target.value }))} />
            </Field>
          </div>
        </>
      )}
    </Modal>
  );
}

/** Bulk-allocate balances for a year from each leave type's MaxDays. */
export function AllocateModal({ open, year, leaveTypes, onClose, onSaved }) {
  const [selected, setSelected] = useState(new Set());
  const [carryForward, setCarryForward] = useState(true);
  const [overwrite, setOverwrite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) {
      setSelected(new Set(leaveTypes.map((t) => t.id)));
      setCarryForward(true);
      setOverwrite(false);
      setResult(null);
    }
  }, [open, leaveTypes]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const run = async () => {
    if (selected.size === 0) { notifyError("Select at least one leave type."); return; }
    setSaving(true);
    try {
      const res = await leaveApi.allocate({
        year,
        leaveTypeIds: [...selected],
        carryForward,
        overwrite,
      });
      setResult(res || { created: 0, updated: 0 });
      notifySuccess("Allocation complete.");
      onSaved();
    } catch (err) {
      notifyError(err, "Allocation failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={`Allocate leave for ${year}`}
      onClose={onClose}
      footer={
        result ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button loading={saving} onClick={run}>Allocate</Button>
          </>
        )
      }
    >
      {result ? (
        <div style={{ fontSize: ".95rem" }}>
          <b>{result.created}</b> balance{result.created === 1 ? "" : "s"} created and <b>{result.updated}</b> updated for {year}.
        </div>
      ) : (
        <>
          <div className="hx-muted" style={{ fontSize: ".85rem" }}>
            Each active employee gets the leave type's maximum days (respecting gender applicability).
          </div>
          <Field label="Leave types">
            <div className="hx-grid hx-grid-2" style={{ gap: ".4rem" }}>
              {leaveTypes.map((t) => (
                <Checkbox
                  key={t.id}
                  checked={selected.has(t.id)}
                  onChange={() => toggle(t.id)}
                  label={`${t.name} (${formatNumber(t.maxDays, 1)} days)`}
                />
              ))}
            </div>
          </Field>
          <Checkbox
            checked={carryForward}
            onChange={(e) => setCarryForward(e.target.checked)}
            label={`Carry forward unused ${year - 1} balance (types that allow carry forward)`}
          />
          <Checkbox
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            label="Overwrite existing allocations for this year"
          />
        </>
      )}
    </Modal>
  );
}

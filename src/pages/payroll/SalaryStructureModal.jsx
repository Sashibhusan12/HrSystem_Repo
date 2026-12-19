import React, { useEffect, useMemo, useState } from "react";
import { payrollApi } from "../../services/hrmsApi";
import {
  Modal, Button, Field, Input, Spinner, Badge, Empty,
  formatMoney, formatDate, todayISO, notifyError, notifySuccess,
} from "../../components/hrms";
import { buildRows, recompute, totals, isDeduction, isPercentage } from "./salaryMath";

const firstOfMonth = () => `${todayISO().slice(0, 8)}01`;

function LinesTable({ title, rows, onChange }) {
  if (rows.length === 0) {
    return (
      <div>
        <div className="hx-label" style={{ marginBottom: 6 }}>{title}</div>
        <div className="hx-muted" style={{ fontSize: ".82rem" }}>No {title.toLowerCase()} components configured.</div>
      </div>
    );
  }
  return (
    <div>
      <div className="hx-label" style={{ marginBottom: 6 }}>{title}</div>
      <div className="hx-table-wrap">
        <table className="hx-table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.salaryComponentId}>
                <td>
                  {r.name}
                  <span className="hx-sub">
                    {r.code}
                    {isPercentage(r) && r.percentage ? ` · ${r.percentage}% of basic` : ""}
                  </span>
                </td>
                <td style={{ width: 150 }}>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={r.amount}
                    aria-label={`${r.name} monthly amount`}
                    onChange={(e) => onChange(r.salaryComponentId, e.target.value)}
                    style={{ textAlign: "right" }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Create a new salary-structure version for one employee.
 * employee: row from payrollApi.structures; components: lookups.salaryComponents.
 */
export default function SalaryStructureModal({ employee, components, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [rows, setRows] = useState([]);
  const [effectiveFrom, setEffectiveFrom] = useState(firstOfMonth());
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!employee) return;
    let alive = true;
    setLoading(true);
    setError("");
    payrollApi
      .employeeStructure(employee.employeeId)
      .then((res) => {
        if (!alive) return;
        setHistory(res?.history || []);
        setRows(buildRows(components, res?.current));
        setEffectiveFrom(firstOfMonth());
        setRemarks("");
      })
      .catch((err) => {
        if (!alive) return;
        notifyError(err);
        setRows(buildRows(components, null));
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [employee, components]);

  const t = useMemo(() => totals(rows), [rows]);
  const earnings = rows.filter((r) => !isDeduction(r));
  const deductions = rows.filter(isDeduction);

  const change = (id, value) =>
    setRows((prev) => recompute(prev.map((r) => (r.salaryComponentId === id ? { ...r, amount: value, touched: true } : r))));

  const save = async () => {
    if (!effectiveFrom) return setError("Choose an effective-from date.");
    if (rows.some((r) => Number(r.amount) < 0)) return setError("Amounts cannot be negative.");
    if (t.gross <= 0) return setError("Enter at least one earning amount.");
    if (t.net < 0) return setError("Deductions cannot exceed gross pay.");
    setError("");
    setSaving(true);
    try {
      await payrollApi.saveStructure({
        employeeId: employee.employeeId,
        effectiveFrom,
        remarks,
        lines: rows
          .filter((r) => Number(r.amount) > 0)
          .map((r) => ({ salaryComponentId: r.salaryComponentId, monthlyAmount: Number(r.amount) })),
      });
      notifySuccess(`Salary saved for ${employee.fullName}.`);
      onSaved?.();
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!employee}
      size="lg"
      title={employee ? `Salary structure — ${employee.fullName}` : ""}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={loading}>Save new version</Button>
        </>
      }
    >
      {loading ? (
        <Spinner />
      ) : components.length === 0 && rows.length === 0 ? (
        <Empty>No active salary components. Add them under Organization Setup → Salary Components.</Empty>
      ) : (
        <>
          <div className="hx-grid hx-grid-2">
            <Field label="Effective from" required>
              <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
            </Field>
            <Field label="Remarks">
              <Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Annual revision" />
            </Field>
          </div>

          <div className="hx-grid hx-grid-2">
            <LinesTable title="Earnings" rows={earnings} onChange={change} />
            <LinesTable title="Deductions" rows={deductions} onChange={change} />
          </div>

          <div className="hx-grid hx-grid-3">
            <div className="hx-stat"><div><div className="hx-stat-label">Monthly gross</div><div className="hx-stat-value">{formatMoney(t.gross)}</div></div></div>
            <div className="hx-stat"><div><div className="hx-stat-label">Deductions</div><div className="hx-stat-value">{formatMoney(t.deductions)}</div></div></div>
            <div className="hx-stat"><div><div className="hx-stat-label">Monthly net</div><div className="hx-stat-value">{formatMoney(t.net)}</div><div className="hx-stat-hint">Annual CTC (gross × 12): {formatMoney(t.gross * 12)}</div></div></div>
          </div>

          {error && <div className="hx-error" style={{ fontSize: ".85rem" }}>{error}</div>}

          {history.length > 0 && (
            <div>
              <div className="hx-label" style={{ marginBottom: 6 }}>History</div>
              <div className="hx-table-wrap">
                <table className="hx-table">
                  <thead>
                    <tr><th>Effective from</th><th className="hx-num">Gross</th><th className="hx-num">Net</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.salaryStructureId}>
                        <td>{formatDate(h.effectiveFrom)}</td>
                        <td className="hx-num">{formatMoney(h.monthlyGross)}</td>
                        <td className="hx-num">{formatMoney(h.monthlyNet)}</td>
                        <td><Badge status={h.isActive ? "Active" : "Inactive"} color={h.isActive ? "green" : "gray"}>{h.isActive ? "Active" : "Superseded"}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

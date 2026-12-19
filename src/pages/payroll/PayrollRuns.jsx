import React, { useState } from "react";
import { Play } from "lucide-react";
import { payrollApi } from "../../services/hrmsApi";
import {
  Page, Card, Toolbar, Field, Select, Button, Badge, DataTable, Modal,
  useApi, formatMoney, formatDateTime, monthName, MONTHS, yearOptions, currentYear,
  notifyError, notifySuccess,
} from "../../components/hrms";
import PayrollRunDetail from "./PayrollRunDetail";

const monthOptions = MONTHS.map((m, i) => ({ value: i + 1, label: m }));

function ProcessModal({ open, onClose, onDone }) {
  const now = new Date();
  // Default to the previous month — payroll is usually run after month end.
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const [month, setMonth] = useState(prev.getMonth() + 1);
  const [year, setYear] = useState(prev.getFullYear());
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const res = await payrollApi.process(Number(year), Number(month));
      notifySuccess(`${monthName(month)} ${year} payroll processed as draft.`);
      onDone(res?.payrollRunId, Number(year));
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Process payroll"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button icon={Play} loading={busy} onClick={run}>Process</Button>
        </>
      }
    >
      <div className="hx-grid hx-grid-2">
        <Field label="Month">
          <Select value={month} onChange={(e) => setMonth(e.target.value)} options={monthOptions} />
        </Field>
        <Field label="Year">
          <Select value={year} onChange={(e) => setYear(e.target.value)} options={yearOptions(3, 0)} />
        </Field>
      </div>
      <div style={{ fontSize: ".85rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
        Creates a <strong>draft</strong> run (or recalculates an existing draft) for every active employee with a salary
        structure in force. Pay is prorated by paid days: absent and half days, unpaid leave and days before joining count as
        loss of pay. Days with no attendance marked are <em>not</em> treated as LOP. Approved leave encashments are added as an
        earning. Nothing is visible to employees until you lock the run.
      </div>
    </Modal>
  );
}

export default function PayrollRuns() {
  const [year, setYear] = useState(currentYear());
  const [selected, setSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const runs = useApi(() => payrollApi.runs(year), [year]);

  const columns = [
    { key: "period", header: "Period", render: (r) => <strong>{monthName(r.month)} {r.year}</strong> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "employeeCount", header: "Employees", align: "right" },
    { key: "totalGross", header: "Gross", align: "right", render: (r) => formatMoney(r.totalGross) },
    { key: "totalDeductions", header: "Deductions", align: "right", render: (r) => formatMoney(r.totalDeductions) },
    { key: "totalNet", header: "Net pay", align: "right", render: (r) => <strong>{formatMoney(r.totalNet)}</strong> },
    { key: "processedOn", header: "Processed", render: (r) => <span className="hx-muted">{formatDateTime(r.processedOn)}</span> },
  ];

  return (
    <Page
      eyebrow="Payroll"
      title="Payroll Runs"
      subtitle="Process a month as a draft, review payslips, then lock it to publish payslips to employees."
      actions={!selected && <Button icon={Play} onClick={() => setProcessing(true)}>Process payroll</Button>}
    >
      {selected ? (
        <PayrollRunDetail runId={selected} onBack={() => setSelected(null)} onChanged={runs.reload} />
      ) : (
        <Card>
          <Toolbar>
            <Field label="Year">
              <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions(4, 0)} />
            </Field>
          </Toolbar>
          <div style={{ marginTop: "1rem" }}>
            <DataTable
              columns={columns}
              rows={runs.data || []}
              rowKey="payrollRunId"
              loading={runs.loading}
              onRowClick={(r) => setSelected(r.payrollRunId)}
              empty={`No payroll runs in ${year}. Use “Process payroll” to create one.`}
            />
          </div>
        </Card>
      )}

      <ProcessModal
        open={processing}
        onClose={() => setProcessing(false)}
        onDone={(runId, y) => {
          setProcessing(false);
          if (y !== year) setYear(y);
          else runs.reload();
          if (runId) setSelected(runId);
        }}
      />
    </Page>
  );
}

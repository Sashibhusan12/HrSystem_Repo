import React, { useEffect, useMemo, useState } from "react";
import { payrollApi } from "../../services/hrmsApi";
import {
  Page, Card, Toolbar, Field, Select, Badge, DataTable, Empty,
  useApi, formatMoney, formatNumber, monthName, exportCsv, yearOptions, currentYear,
} from "../../components/hrms";
import ReportActions from "./ReportActions";

export default function PayrollReport() {
  const [year, setYear] = useState(currentYear());
  const [runId, setRunId] = useState("");

  const runs = useApi(() => payrollApi.runs(year), [year]);
  const runList = useMemo(() => runs.data || [], [runs.data]);

  // Default to the most recent run of the year.
  useEffect(() => {
    if (!runList.length) { setRunId(""); return; }
    setRunId((cur) => (runList.some((r) => r.payrollRunId === cur) ? cur : runList[0].payrollRunId));
  }, [runList]);

  const reg = useApi(() => payrollApi.register(runId), [runId], { skip: !runId });
  const data = runId ? reg.data : null;
  const components = useMemo(() => data?.components || [], [data]);
  const rows = useMemo(() => data?.rows || [], [data]);
  const earnings = components.filter((c) => !/deduct/i.test(c.type));
  const deductions = components.filter((c) => /deduct/i.test(c.type));

  const amountCol = (c) => ({
    key: `c:${c.name}`,
    header: c.name,
    align: "right",
    render: (r) => (r.amounts?.[c.name] ? formatMoney(r.amounts[c.name]) : "—"),
  });

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (<>{r.fullName}<span className="hx-sub">{r.employeeCode}</span></>) },
    { key: "departmentName", header: "Department" },
    { key: "paidDays", header: "Paid days", align: "right", render: (r) => formatNumber(r.paidDays) },
    { key: "lopDays", header: "LOP", align: "right", render: (r) => formatNumber(r.lopDays) },
    ...earnings.map(amountCol),
    { key: "gross", header: "Gross", align: "right", render: (r) => <strong>{formatMoney(r.gross)}</strong> },
    ...deductions.map(amountCol),
    { key: "deductions", header: "Deductions", align: "right", render: (r) => <strong>{formatMoney(r.deductions)}</strong> },
    { key: "net", header: "Net pay", align: "right", render: (r) => <strong>{formatMoney(r.net)}</strong> },
  ];

  const t = data?.totals || {};
  const footer = [
    "Total", "", "", "",
    ...earnings.map((c) => formatMoney(t.amounts?.[c.name])),
    formatMoney(t.gross),
    ...deductions.map((c) => formatMoney(t.amounts?.[c.name])),
    formatMoney(t.deductions),
    formatMoney(t.net),
  ];

  const run = data?.run || runList.find((r) => r.payrollRunId === runId);

  const download = () =>
    exportCsv(`payroll-register-${run?.year}-${String(run?.month).padStart(2, "0")}`, [
      { header: "Code", value: (r) => r.employeeCode },
      { header: "Name", value: (r) => r.fullName },
      { header: "Department", value: (r) => r.departmentName },
      { header: "Paid Days", value: (r) => r.paidDays },
      { header: "LOP Days", value: (r) => r.lopDays },
      ...earnings.map((c) => ({ header: c.name, value: (r) => r.amounts?.[c.name] ?? 0 })),
      { header: "Gross", value: (r) => r.gross },
      ...deductions.map((c) => ({ header: c.name, value: (r) => r.amounts?.[c.name] ?? 0 })),
      { header: "Deductions", value: (r) => r.deductions },
      { header: "Net", value: (r) => r.net },
    ], rows);

  return (
    <Page
      eyebrow="Reports"
      title="Payroll Register"
      subtitle={run ? (<span className="hx-row">{monthName(run.month)} {run.year} <Badge status={run.status} /></span>) : "Component-wise pay for a payroll run"}
      actions={<ReportActions onExport={download} disabled={!rows.length} />}
    >
      <Card>
        <Toolbar>
          <Field label="Year">
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions(4, 0)} />
          </Field>
          <Field label="Payroll run">
            <Select
              value={runId}
              onChange={(e) => setRunId(e.target.value)}
              disabled={!runList.length}
              options={runList.map((r) => ({ value: r.payrollRunId, label: `${monthName(r.month)} ${r.year} · ${r.status}` }))}
              placeholder={runList.length ? undefined : "No runs this year"}
            />
          </Field>
        </Toolbar>
      </Card>

      {!runs.loading && !runList.length ? (
        <Card><Empty>No payroll runs in {year}.</Empty></Card>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey="employeeCode"
          loading={runs.loading || reg.loading}
          footer={rows.length ? footer : null}
          empty="This run has no payslips."
        />
      )}
    </Page>
  );
}

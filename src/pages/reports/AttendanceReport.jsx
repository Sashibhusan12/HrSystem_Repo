import React, { useMemo, useState } from "react";
import { attendanceApi, lookupsApi } from "../../services/hrmsApi";
import {
  Page, Card, Toolbar, Field, Select, DataTable,
  useApi, toOptions, exportCsv, formatNumber, monthName, MONTHS, yearOptions,
} from "../../components/hrms";
import ReportActions from "./ReportActions";

const monthOptions = MONTHS.map((m, i) => ({ value: i + 1, label: m }));

const METRICS = [
  { key: "present", header: "P", title: "Present" },
  { key: "late", header: "L", title: "Late" },
  { key: "halfDay", header: "HD", title: "Half day" },
  { key: "absent", header: "A", title: "Absent" },
  { key: "leave", header: "LV", title: "Leave" },
  { key: "holiday", header: "H", title: "Holiday" },
  { key: "weeklyOff", header: "WO", title: "Weekly off" },
  { key: "notMarked", header: "NM", title: "Not marked" },
  { key: "lopDays", header: "LOP", title: "Loss of pay days" },
  { key: "payableDays", header: "Payable", title: "Payable days" },
];

export default function AttendanceReport() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [departmentId, setDepartmentId] = useState("");

  const masters = useApi(() => lookupsApi.masters(), []);
  const reg = useApi(() => attendanceApi.register({ year, month, departmentId }), [year, month, departmentId]);
  const rows = useMemo(() => reg.data?.employees || [], [reg.data]);

  const totals = useMemo(() => {
    const t = {};
    METRICS.forEach((m) => { t[m.key] = rows.reduce((s, r) => s + (Number(r.summary?.[m.key]) || 0), 0); });
    return t;
  }, [rows]);

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (<>{r.fullName}<span className="hx-sub">{r.employeeCode}</span></>) },
    { key: "departmentName", header: "Department" },
    ...METRICS.map((m) => ({
      key: m.key,
      header: <abbr title={m.title} style={{ textDecoration: "none" }}>{m.header}</abbr>,
      align: "right",
      render: (r) => formatNumber(r.summary?.[m.key] ?? 0),
    })),
  ];

  const footer = ["Total", "", ...METRICS.map((m) => formatNumber(totals[m.key]))];

  const download = () =>
    exportCsv(`attendance-${year}-${String(month).padStart(2, "0")}`, [
      { header: "Code", value: (r) => r.employeeCode },
      { header: "Name", value: (r) => r.fullName },
      { header: "Department", value: (r) => r.departmentName },
      ...METRICS.map((m) => ({ header: m.title, value: (r) => r.summary?.[m.key] ?? 0 })),
    ], rows);

  return (
    <Page
      eyebrow="Reports"
      title="Attendance Report"
      subtitle={`${monthName(month)} ${year} · ${reg.data?.daysInMonth ?? "—"} days · P present, L late, HD half day, A absent, LV leave, H holiday, WO weekly off, NM not marked`}
      actions={<ReportActions onExport={download} disabled={!rows.length} />}
    >
      <Card>
        <Toolbar>
          <Field label="Month">
            <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} options={monthOptions} />
          </Field>
          <Field label="Year">
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions(4, 0)} />
          </Field>
          <Field label="Department">
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} placeholder="All departments" options={toOptions(masters.data?.departments)} />
          </Field>
        </Toolbar>
      </Card>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey="employeeId"
        loading={reg.loading}
        footer={rows.length ? footer : null}
        empty="No employees for this selection."
      />
    </Page>
  );
}

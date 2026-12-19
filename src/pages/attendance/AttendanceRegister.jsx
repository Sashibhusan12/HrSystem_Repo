import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { attendanceApi } from "../../services/hrmsApi";
import {
  Page, Card, Toolbar, Field, Select, Button, Spinner, Empty, useApi, toOptions,
  MONTHS, monthName, yearOptions, exportCsv, formatNumber, formatTime,
} from "../../components/hrms";
import useLookups from "../leave/useLookups";
import "./register.css";

export const CODE_LABELS = {
  P: "Present", L: "Late", HD: "Half day", A: "Absent", LV: "Leave", H: "Holiday", WO: "Weekly off",
};

const SUMMARY_COLS = [
  { key: "present", label: "P", title: "Present" },
  { key: "late", label: "L", title: "Late" },
  { key: "halfDay", label: "HD", title: "Half day" },
  { key: "absent", label: "A", title: "Absent" },
  { key: "leave", label: "LV", title: "Leave" },
  { key: "lopDays", label: "LOP", title: "Loss of pay days" },
  { key: "payableDays", label: "Pay", title: "Payable days" },
];

const cellTitle = (cell, day) => {
  if (!cell) return "";
  const parts = [`${day?.date ? day.date.slice(0, 10) : ""}`, CODE_LABELS[cell.code] || "Not marked"];
  if (day?.holidayName) parts.push(day.holidayName);
  if (cell.checkIn) parts.push(`In ${formatTime(cell.checkIn)}`);
  if (cell.checkOut) parts.push(`Out ${formatTime(cell.checkOut)}`);
  return parts.filter(Boolean).join(" · ");
};

export function RegisterGrid({ data }) {
  const days = data?.days || [];
  const employees = data?.employees || [];
  const dayClass = (d) => (d.isHoliday ? "ar-hol" : d.weekday === "Sunday" || d.weekday === "Saturday" ? "ar-off" : "");

  if (employees.length === 0) return <Empty>No employees for this month.</Empty>;

  return (
    <div className="ar-wrap">
      <table className="ar-table">
        <thead>
          <tr>
            <th className="ar-emp">Employee</th>
            {days.map((d) => (
              <th key={d.day} className={`ar-day ${dayClass(d)}`} title={d.holidayName || d.weekday}>
                {d.day}
                <small>{(d.weekday || "").slice(0, 2)}</small>
              </th>
            ))}
            {SUMMARY_COLS.map((c) => (
              <th key={c.key} className="ar-sum" title={c.title}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {employees.map((emp) => {
            const byDay = Object.fromEntries((emp.cells || []).map((c) => [c.day, c]));
            return (
              <tr key={emp.employeeId}>
                <td className="ar-emp" title={`${emp.fullName} (${emp.employeeCode})`}>
                  {emp.fullName}
                  <small>{emp.employeeCode}{emp.departmentName ? ` · ${emp.departmentName}` : ""}</small>
                </td>
                {days.map((d) => {
                  const cell = byDay[d.day];
                  const code = cell?.code || "";
                  return (
                    <td key={d.day} className={dayClass(d)} title={cellTitle(cell, d)}>
                      <span className={`ar-cell ${code ? `ar-${code}` : ""}`}>{code || "·"}</span>
                    </td>
                  );
                })}
                {SUMMARY_COLS.map((c) => (
                  <td key={c.key} className="ar-sum">{formatNumber(emp.summary?.[c.key] ?? 0, 1)}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export const Legend = () => (
  <div className="ar-legend">
    {Object.entries(CODE_LABELS).map(([code, label]) => (
      <span key={code}><b className={`ar-${code}`}>{code}</b>{label}</span>
    ))}
    <span><b>·</b>Not marked</span>
  </div>
);

export const exportRegisterCsv = (data) => {
  const days = data?.days || [];
  const columns = [
    { header: "Employee Code", value: (e) => e.employeeCode },
    { header: "Employee", value: (e) => e.fullName },
    { header: "Department", value: (e) => e.departmentName || "" },
    ...days.map((d) => ({
      header: String(d.day),
      value: (e) => (e.cells || []).find((c) => c.day === d.day)?.code || "",
    })),
    ...SUMMARY_COLS.map((c) => ({ header: c.title, value: (e) => e.summary?.[c.key] ?? 0 })),
  ];
  exportCsv(`attendance-register-${data.year}-${String(data.month).padStart(2, "0")}`, columns, data.employees || []);
};

export default function AttendanceRegister() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [departmentId, setDepartmentId] = useState("");
  const { masters } = useLookups();

  const { data, loading } = useApi(
    () => attendanceApi.register({ year, month, departmentId }),
    [year, month, departmentId]
  );

  const monthOptions = useMemo(() => MONTHS.map((m, i) => ({ value: i + 1, label: m })), []);
  const count = data?.employees?.length || 0;

  return (
    <Page
      eyebrow="Attendance"
      title="Attendance Register"
      subtitle="Monthly muster roll. Hover a cell for check-in/out times. LOP counts absences, half days, unpaid leave and days before joining."
      actions={
        <Button variant="ghost" icon={Download} disabled={!count} onClick={() => exportRegisterCsv(data)}>
          Export CSV
        </Button>
      }
    >
      <Toolbar>
        <Field label="Month">
          <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} options={monthOptions} />
        </Field>
        <Field label="Year">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions()} />
        </Field>
        <Field label="Department">
          <Select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={toOptions(masters.departments)}
            placeholder="All departments"
          />
        </Field>
      </Toolbar>

      <Card title={`${monthName(month)} ${year} · ${count} employee${count === 1 ? "" : "s"}`}>
        <div style={{ marginBottom: ".75rem" }}><Legend /></div>
        {loading ? <Spinner /> : <RegisterGrid data={data} />}
      </Card>
    </Page>
  );
}

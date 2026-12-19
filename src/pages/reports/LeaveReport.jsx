import React, { useMemo, useState } from "react";
import { leaveApi, lookupsApi } from "../../services/hrmsApi";
import { fetchAllPages } from "../../services/paging";
import {
  Page, Card, Toolbar, Field, Input, Select, Badge, DataTable,
  useApi, toOptions, formatDate, formatNumber, exportCsv, toISODate,
} from "../../components/hrms";
import ReportActions from "./ReportActions";

const STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];

export default function LeaveReport() {
  const y = new Date().getFullYear();
  const [filters, setFilters] = useState({
    fromDate: toISODate(new Date(y, 0, 1)),
    toDate: toISODate(new Date(y, 11, 31)),
    status: "",
    leaveTypeId: "",
    departmentId: "",
  });
  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  const masters = useApi(() => lookupsApi.masters(), []);
  const result = useApi(() => fetchAllPages(leaveApi.requests, filters), [filters]);
  const rows = useMemo(() => result.data?.data || [], [result.data]);
  const truncated = !!result.data?.truncated;

  const byType = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const k = r.leaveTypeName || "—";
      const cur = map.get(k) || { name: k, count: 0, days: 0, approvedDays: 0 };
      cur.count += 1;
      cur.days += Number(r.days) || 0;
      if (r.status === "Approved") cur.approvedDays += Number(r.days) || 0;
      map.set(k, cur);
    });
    return [...map.values()].sort((a, b) => b.days - a.days);
  }, [rows]);

  const totalDays = rows.reduce((s, r) => s + (Number(r.days) || 0), 0);

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (<>{r.fullName}<span className="hx-sub">{r.employeeCode}</span></>) },
    { key: "departmentName", header: "Department" },
    { key: "leaveTypeName", header: "Leave type", render: (r) => (<>{r.leaveTypeName}{r.isPaid === false && <span className="hx-sub">Unpaid</span>}</>) },
    { key: "period", header: "Period", render: (r) => `${formatDate(r.fromDate)} – ${formatDate(r.toDate)}${r.isHalfDay ? " (½)" : ""}` },
    { key: "days", header: "Days", align: "right", render: (r) => formatNumber(r.days) },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "approverName", header: "Decided by", render: (r) => (r.approverName ? (<>{r.approverName}<span className="hx-sub">{formatDate(r.approvedOn)}</span></>) : "—") },
    { key: "reason", header: "Reason", render: (r) => <span title={r.reason}>{r.reason ? (r.reason.length > 40 ? `${r.reason.slice(0, 40)}…` : r.reason) : "—"}</span> },
  ];

  const download = () =>
    exportCsv("leave-report", [
      { header: "Code", value: (r) => r.employeeCode },
      { header: "Name", value: (r) => r.fullName },
      { header: "Department", value: (r) => r.departmentName },
      { header: "Leave Type", value: (r) => r.leaveTypeName },
      { header: "From", value: (r) => r.fromDate?.slice(0, 10) },
      { header: "To", value: (r) => r.toDate?.slice(0, 10) },
      { header: "Half Day", value: (r) => (r.isHalfDay ? "Yes" : "No") },
      { header: "Days", value: (r) => r.days },
      { header: "Status", value: (r) => r.status },
      { header: "Approver", value: (r) => r.approverName },
      { header: "Reason", value: (r) => r.reason },
      { header: "Applied On", value: (r) => r.createdOn?.slice(0, 10) },
    ], rows);

  return (
    <Page
      eyebrow="Reports"
      title="Leave Report"
      subtitle={`${rows.length} request${rows.length === 1 ? "" : "s"}${truncated ? ` (first ${rows.length} of ${result.data.totalRecords})` : ""} · ${formatNumber(totalDays)} days`}
      actions={<ReportActions onExport={download} disabled={!rows.length} />}
    >
      <Card>
        <Toolbar>
          <Field label="From">
            <Input type="date" value={filters.fromDate} onChange={set("fromDate")} />
          </Field>
          <Field label="To">
            <Input type="date" value={filters.toDate} onChange={set("toDate")} />
          </Field>
          <Field label="Status">
            <Select value={filters.status} onChange={set("status")} placeholder="Any status" options={STATUSES} />
          </Field>
          <Field label="Leave type">
            <Select value={filters.leaveTypeId} onChange={set("leaveTypeId")} placeholder="All types" options={toOptions(masters.data?.leaveTypes)} />
          </Field>
          <Field label="Department">
            <Select value={filters.departmentId} onChange={set("departmentId")} placeholder="All departments" options={toOptions(masters.data?.departments)} />
          </Field>
        </Toolbar>
      </Card>

      {byType.length > 0 && (
        <Card title="By leave type">
          <DataTable
            columns={[
              { key: "name", header: "Leave type" },
              { key: "count", header: "Requests", align: "right" },
              { key: "days", header: "Days (all statuses)", align: "right", render: (r) => formatNumber(r.days) },
              { key: "approvedDays", header: "Approved days", align: "right", render: (r) => formatNumber(r.approvedDays) },
            ]}
            rows={byType}
            rowKey="name"
          />
        </Card>
      )}

      <DataTable columns={columns} rows={rows} rowKey="leaveRequestId" loading={result.loading} empty="No leave requests for these filters." />
    </Page>
  );
}

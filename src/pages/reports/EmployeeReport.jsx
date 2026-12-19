import React, { useEffect, useMemo, useState } from "react";
import { employeeApi, lookupsApi } from "../../services/hrmsApi";
import { fetchAllPages } from "../../services/paging";
import {
  Page, Card, Toolbar, Field, Input, Select, Badge, DataTable,
  useApi, toOptions, formatDate, exportCsv, yearOptions,
} from "../../components/hrms";
import ReportActions from "./ReportActions";

const STATUSES = ["Active", "On Leave", "Probation", "Notice Period", "Resigned", "Terminated", "Inactive"];

export default function EmployeeReport() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ departmentId: "", branchId: "", status: "", joiningYear: "" });

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const masters = useApi(() => lookupsApi.masters(), []);
  const result = useApi(
    () => fetchAllPages(employeeApi.search, { search: query, ...filters }),
    [query, filters]
  );
  const rows = useMemo(() => result.data?.data || [], [result.data]);
  const truncated = !!result.data?.truncated;
  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  const columns = [
    { key: "employeeCode", header: "Code", render: (r) => <span className="hx-mono">{r.employeeCode}</span> },
    { key: "fullName", header: "Name", render: (r) => r.fullName || [r.firstName, r.lastName].filter(Boolean).join(" ") },
    { key: "departmentName", header: "Department" },
    { key: "designationName", header: "Designation" },
    { key: "branchName", header: "Branch" },
    { key: "employmentTypeName", header: "Type" },
    { key: "joiningDate", header: "Joined", render: (r) => formatDate(r.joiningDate) },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status || "—"} /> },
    { key: "mobile", header: "Mobile" },
    { key: "officialEmail", header: "Email" },
  ];

  const download = () =>
    exportCsv("employee-report", [
      { header: "Code", value: (r) => r.employeeCode },
      { header: "Name", value: (r) => r.fullName || [r.firstName, r.lastName].filter(Boolean).join(" ") },
      { header: "Department", value: (r) => r.departmentName },
      { header: "Designation", value: (r) => r.designationName },
      { header: "Branch", value: (r) => r.branchName },
      { header: "Employment Type", value: (r) => r.employmentTypeName },
      { header: "Joining Date", value: (r) => r.joiningDate?.slice(0, 10) },
      { header: "Status", value: (r) => r.status },
      { header: "Mobile", value: (r) => r.mobile },
      { header: "Official Email", value: (r) => r.officialEmail },
    ], rows);

  return (
    <Page
      eyebrow="Reports"
      title="Employee Report"
      subtitle={`${rows.length} employee${rows.length === 1 ? "" : "s"}${truncated ? ` (first ${rows.length} of ${result.data.totalRecords})` : ""}`}
      actions={<ReportActions onExport={download} disabled={!rows.length} />}
    >
      <Card>
        <Toolbar>
          <Field label="Search" style={{ flex: 1 }}>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, code, email or mobile" />
          </Field>
          <Field label="Branch">
            <Select value={filters.branchId} onChange={set("branchId")} placeholder="All branches" options={toOptions(masters.data?.branches)} />
          </Field>
          <Field label="Department">
            <Select value={filters.departmentId} onChange={set("departmentId")} placeholder="All departments" options={toOptions(masters.data?.departments)} />
          </Field>
          <Field label="Status">
            <Select value={filters.status} onChange={set("status")} placeholder="Any status" options={STATUSES} />
          </Field>
          <Field label="Joining year">
            <Select value={filters.joiningYear} onChange={set("joiningYear")} placeholder="Any year" options={yearOptions(15, 0)} />
          </Field>
        </Toolbar>
      </Card>
      <DataTable columns={columns} rows={rows} rowKey="employeeId" loading={result.loading} empty="No employees match these filters." />
    </Page>
  );
}

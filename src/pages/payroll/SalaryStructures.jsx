import React, { useEffect, useMemo, useState } from "react";
import { Wallet, Users, AlertCircle, Download } from "lucide-react";
import { payrollApi, lookupsApi } from "../../services/hrmsApi";
import {
  Page, Card, Grid, StatCard, Toolbar, Field, Input, Select, Button, DataTable,
  useApi, toOptions, formatMoney, formatDate, exportCsv,
} from "../../components/hrms";
import SalaryStructureModal from "./SalaryStructureModal";

export default function SalaryStructures() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [editing, setEditing] = useState(null);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const masters = useApi(() => lookupsApi.masters(), []);
  const list = useApi(() => payrollApi.structures({ search: query, departmentId }), [query, departmentId]);

  const rows = useMemo(() => list.data || [], [list.data]);
  const components = useMemo(() => masters.data?.salaryComponents || [], [masters.data]);

  const stats = useMemo(() => {
    const withSalary = rows.filter((r) => r.salaryStructureId);
    return {
      total: rows.length,
      configured: withSalary.length,
      missing: rows.length - withSalary.length,
      gross: withSalary.reduce((s, r) => s + (Number(r.monthlyGross) || 0), 0),
    };
  }, [rows]);

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (<>{r.fullName}<span className="hx-sub">{r.employeeCode}</span></>) },
    { key: "department", header: "Department", render: (r) => (<>{r.departmentName || "—"}<span className="hx-sub">{r.designationName || ""}</span></>) },
    { key: "effectiveFrom", header: "Effective from", render: (r) => (r.salaryStructureId ? formatDate(r.effectiveFrom) : <span className="hx-muted">Not set</span>) },
    { key: "monthlyGross", header: "Gross / month", align: "right", render: (r) => (r.salaryStructureId ? formatMoney(r.monthlyGross) : "—") },
    { key: "monthlyDeductions", header: "Deductions", align: "right", render: (r) => (r.salaryStructureId ? formatMoney(r.monthlyDeductions) : "—") },
    { key: "monthlyNet", header: "Net / month", align: "right", render: (r) => (r.salaryStructureId ? formatMoney(r.monthlyNet) : "—") },
    {
      key: "action", header: "", align: "right",
      render: (r) => (
        <Button size="sm" variant={r.salaryStructureId ? "ghost" : "primary"} onClick={() => setEditing(r)}>
          {r.salaryStructureId ? "Revise" : "Set salary"}
        </Button>
      ),
    },
  ];

  const download = () =>
    exportCsv("salary-structures", [
      { header: "Code", value: (r) => r.employeeCode },
      { header: "Name", value: (r) => r.fullName },
      { header: "Department", value: (r) => r.departmentName },
      { header: "Designation", value: (r) => r.designationName },
      { header: "Effective From", value: (r) => r.effectiveFrom?.slice(0, 10) },
      { header: "Monthly Gross", value: (r) => r.monthlyGross },
      { header: "Monthly Deductions", value: (r) => r.monthlyDeductions },
      { header: "Monthly Net", value: (r) => r.monthlyNet },
    ], rows);

  return (
    <Page
      eyebrow="Payroll"
      title="Salary Structures"
      subtitle="Each save creates a new version effective from the chosen date; payroll uses the version in force for the month."
      actions={<Button variant="ghost" icon={Download} onClick={download} disabled={!rows.length}>Export CSV</Button>}
    >
      <Grid cols={3}>
        <StatCard icon={Users} label="Employees" value={stats.total} hint={`${stats.configured} with salary set`} />
        <StatCard icon={AlertCircle} label="Salary not set" value={stats.missing} hint="Excluded from payroll runs" color="var(--c-saffron)" />
        <StatCard icon={Wallet} label="Monthly gross (all)" value={formatMoney(stats.gross)} />
      </Grid>

      <Card>
        <Toolbar>
          <Field label="Search" style={{ flex: 1 }}>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or employee code" />
          </Field>
          <Field label="Department">
            <Select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              placeholder="All departments"
              options={toOptions(masters.data?.departments)}
            />
          </Field>
        </Toolbar>
        <div style={{ marginTop: "1rem" }}>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey="employeeId"
            loading={list.loading}
            empty="No employees match these filters."
          />
        </div>
      </Card>

      <SalaryStructureModal
        employee={editing}
        components={components}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); list.reload(); }}
      />
    </Page>
  );
}

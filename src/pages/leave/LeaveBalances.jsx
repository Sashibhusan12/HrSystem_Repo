import React, { useMemo, useState } from "react";
import { Layers, Download } from "lucide-react";
import { leaveApi } from "../../services/hrmsApi";
import {
  Page, Card, Toolbar, Field, Input, Select, Button, Spinner, Empty, useApi, toOptions,
  yearOptions, currentYear, formatNumber, exportCsv,
} from "../../components/hrms";
import useLookups from "./useLookups";
import { AdjustBalanceModal, AllocateModal } from "./BalanceModals";

const cellTip = (b) =>
  [
    `Allocated ${formatNumber(b.allocated, 1)}`,
    `Carried fwd ${formatNumber(b.carriedForward, 1)}`,
    `Used ${formatNumber(b.used, 1)}`,
    `Encashed ${formatNumber(b.encashed, 1)}`,
    `Pending ${formatNumber(b.pending, 1)}`,
    b.leaveBalanceId ? "Click to adjust" : "Not allocated yet",
  ].join(" · ");

export default function LeaveBalances() {
  const [year, setYear] = useState(currentYear());
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [adjust, setAdjust] = useState(null);
  const [allocateOpen, setAllocateOpen] = useState(false);
  const { masters } = useLookups();

  const { data, loading, reload } = useApi(
    () => leaveApi.balances({ year, search: query, departmentId }),
    [year, query, departmentId],
    { initial: [] }
  );

  // Columns: leave types present in the response (one per active type), else masters.
  const types = useMemo(() => {
    const seen = new Map();
    (data || []).forEach((e) =>
      (e.balances || []).forEach((b) => {
        if (!seen.has(b.leaveTypeId)) seen.set(b.leaveTypeId, b.leaveTypeName);
      })
    );
    if (seen.size === 0) masters.leaveTypes.forEach((t) => seen.set(t.id, t.name));
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [data, masters.leaveTypes]);

  const exportRows = () => {
    const cols = [
      { header: "Employee Code", value: (e) => e.employeeCode },
      { header: "Employee", value: (e) => e.fullName },
      { header: "Department", value: (e) => e.departmentName || "" },
    ];
    types.forEach((t) => {
      const pick = (e) => (e.balances || []).find((b) => b.leaveTypeId === t.id) || {};
      cols.push({ header: `${t.name} Allocated`, value: (e) => pick(e).allocated ?? 0 });
      cols.push({ header: `${t.name} Carried Fwd`, value: (e) => pick(e).carriedForward ?? 0 });
      cols.push({ header: `${t.name} Used`, value: (e) => pick(e).used ?? 0 });
      cols.push({ header: `${t.name} Encashed`, value: (e) => pick(e).encashed ?? 0 });
      cols.push({ header: `${t.name} Available`, value: (e) => pick(e).available ?? 0 });
    });
    exportCsv(`leave-balances-${year}`, cols, data || []);
  };

  const rows = data || [];

  return (
    <Page
      eyebrow="Leave Management"
      title="Leave Balances"
      subtitle="Available / total days per employee and leave type. Click a cell to adjust it."
      actions={
        <>
          <Button variant="ghost" icon={Download} disabled={!rows.length} onClick={exportRows}>Export CSV</Button>
          <Button icon={Layers} onClick={() => setAllocateOpen(true)}>Allocate for {year}</Button>
        </>
      }
    >
      <Toolbar>
        <Field label="Year">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions()} />
        </Field>
        <Field label="Department">
          <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} options={toOptions(masters.departments)} placeholder="All departments" />
        </Field>
        <Field label="Search">
          <form onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => setQuery(search.trim())} placeholder="Name or code, then Enter" />
          </form>
        </Field>
      </Toolbar>

      <Card>
        {loading ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <Empty>No employees found.</Empty>
        ) : (
          <div className="hx-table-wrap">
            <table className="hx-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  {types.map((t) => <th key={t.id} className="hx-num">{t.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((emp) => (
                  <tr key={emp.employeeId}>
                    <td>
                      {emp.fullName}
                      <span className="hx-sub">{emp.employeeCode}{emp.departmentName ? ` · ${emp.departmentName}` : ""}</span>
                    </td>
                    {types.map((t) => {
                      const b = (emp.balances || []).find((x) => x.leaveTypeId === t.id);
                      if (!b) return <td key={t.id} className="hx-num hx-muted">—</td>;
                      const total = Number(b.allocated || 0) + Number(b.carriedForward || 0);
                      const editable = !!b.leaveBalanceId;
                      return (
                        <td
                          key={t.id}
                          className="hx-num"
                          title={cellTip(b)}
                          onClick={editable ? () => setAdjust({ employee: emp, balance: b }) : undefined}
                          style={{ cursor: editable ? "pointer" : "default" }}
                        >
                          {editable ? (
                            <>
                              <b style={{ color: Number(b.available) <= 0 ? "var(--accent-red)" : undefined }}>
                                {formatNumber(b.available, 1)}
                              </b>
                              <span className="hx-muted"> / {formatNumber(total, 1)}</span>
                              {Number(b.pending) > 0 && <span className="hx-sub">{formatNumber(b.pending, 1)} pending</span>}
                            </>
                          ) : (
                            <span className="hx-muted">not allocated</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <AdjustBalanceModal
        target={adjust}
        year={year}
        onClose={() => setAdjust(null)}
        onSaved={() => { setAdjust(null); reload(); }}
      />
      <AllocateModal
        open={allocateOpen}
        year={year}
        leaveTypes={masters.leaveTypes}
        onClose={() => setAllocateOpen(false)}
        onSaved={reload}
      />
    </Page>
  );
}

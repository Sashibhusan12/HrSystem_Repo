import React, { useMemo, useState } from "react";
import { Check, X, Plus, Download } from "lucide-react";
import { leaveApi } from "../../services/hrmsApi";
import {
  Page, Card, Toolbar, Field, Select, Button, Badge, DataTable, Tabs, ConfirmModal,
  useApi, notifyError, notifySuccess, formatDate, formatMoney, formatNumber, yearOptions,
  currentYear, exportCsv,
} from "../../components/hrms";
import useLookups from "./useLookups";
import EncashmentModal from "./EncashmentModal";

const STATUS_TABS = [
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Paid", label: "Paid" },
  { value: "Rejected", label: "Rejected" },
  { value: "", label: "All" },
];

const ACTIONS = {
  approve: { title: "Approve encashment", label: "Approve", variant: "success", call: (r, remarks) => leaveApi.approveEncashment(r.encashmentId, remarks), done: "Encashment approved." },
  reject: { title: "Reject encashment", label: "Reject", variant: "danger", call: (r, remarks) => leaveApi.rejectEncashment(r.encashmentId, remarks), done: "Encashment rejected." },
};

export default function LeaveEncashment() {
  const [status, setStatus] = useState("Pending");
  const [year, setYear] = useState(currentYear());
  const [action, setAction] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const { masters, employees } = useLookups({ employees: true });

  const { data, loading, reload } = useApi(
    () => leaveApi.encashments({ status, year }),
    [status, year],
    { initial: [] }
  );
  const rows = useMemo(() => data || [], [data]);

  const totals = useMemo(
    () => rows.reduce((t, r) => ({ days: t.days + Number(r.days || 0), amount: t.amount + Number(r.amount || 0) }), { days: 0, amount: 0 }),
    [rows]
  );

  const runAction = async (remarks) => {
    const cfg = ACTIONS[action.type];
    try {
      await cfg.call(action.row, remarks);
      notifySuccess(cfg.done);
      setAction(null);
      reload();
    } catch (err) {
      notifyError(err, `${cfg.label} failed.`);
    }
  };

  const exportRows = () =>
    exportCsv(`leave-encashments-${year}${status ? `-${status.toLowerCase()}` : ""}`, [
      { header: "Employee Code", value: (r) => r.employeeCode },
      { header: "Employee", value: (r) => r.fullName },
      { header: "Department", value: (r) => r.departmentName || "" },
      { header: "Leave Type", value: (r) => r.leaveTypeName },
      { header: "Year", value: (r) => r.year },
      { header: "Days", value: (r) => r.days },
      { header: "Per Day", value: (r) => r.perDayAmount },
      { header: "Amount", value: (r) => r.amount },
      { header: "Status", value: (r) => r.status },
      { header: "Remarks", value: (r) => r.remarks || "" },
      { header: "Requested", value: (r) => (r.createdOn || "").slice(0, 10) },
    ], rows);

  const columns = [
    {
      key: "employee",
      header: "Employee",
      render: (r) => (
        <>
          {r.fullName}
          <span className="hx-sub">{r.employeeCode}{r.departmentName ? ` · ${r.departmentName}` : ""}</span>
        </>
      ),
    },
    { key: "type", header: "Leave type", render: (r) => <>{r.leaveTypeName}<span className="hx-sub">{r.year}</span></> },
    { key: "days", header: "Days", align: "right", render: (r) => formatNumber(r.days, 1) },
    { key: "perDay", header: "Per day", align: "right", render: (r) => formatMoney(r.perDayAmount) },
    { key: "amount", header: "Amount", align: "right", render: (r) => <b>{formatMoney(r.amount)}</b> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <>
          <Badge status={r.status} />
          {r.status === "Approved" && r.payrollRunId && <span className="hx-sub">In draft payroll</span>}
          {r.approverName && <span className="hx-sub">by {r.approverName}</span>}
        </>
      ),
    },
    {
      key: "remarks",
      header: "Remarks",
      render: (r) => (r.remarks ? <span title={r.remarks}>{r.remarks.length > 35 ? `${r.remarks.slice(0, 35)}…` : r.remarks}</span> : <span className="hx-muted">—</span>),
    },
    { key: "created", header: "Requested", render: (r) => formatDate(r.createdOn) },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) =>
        r.status === "Pending" ? (
          <span className="hx-row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
            <Button size="sm" variant="success" icon={Check} onClick={() => setAction({ type: "approve", row: r })}>Approve</Button>
            <Button size="sm" variant="danger" icon={X} onClick={() => setAction({ type: "reject", row: r })}>Reject</Button>
          </span>
        ) : null,
    },
  ];

  const cfg = action ? ACTIONS[action.type] : null;

  return (
    <Page
      eyebrow="Leave Management"
      title="Leave Encashment"
      subtitle="Convert unused leave into pay. Approved encashments are paid automatically in the next payroll run."
      actions={
        <>
          <Button variant="ghost" icon={Download} disabled={!rows.length} onClick={exportRows}>Export CSV</Button>
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>New encashment</Button>
        </>
      }
    >
      <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
      <Toolbar>
        <Field label="Year">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions()} />
        </Field>
      </Toolbar>

      <Card>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey="encashmentId"
          loading={loading}
          empty={status ? `No ${status.toLowerCase()} encashments for ${year}.` : `No encashments for ${year}.`}
          footer={rows.length ? ["Total", "", formatNumber(totals.days, 1), "", formatMoney(totals.amount), "", "", "", ""] : undefined}
        />
      </Card>

      <ConfirmModal
        open={!!action}
        title={cfg?.title}
        message={action ? `${action.row.fullName} · ${action.row.leaveTypeName} · ${formatNumber(action.row.days, 1)} day(s) · ${formatMoney(action.row.amount)}` : ""}
        confirmLabel={cfg?.label}
        variant={cfg?.variant}
        withRemarks
        onConfirm={runAction}
        onClose={() => setAction(null)}
      />

      <EncashmentModal
        open={createOpen}
        employees={employees}
        leaveTypes={masters.leaveTypes}
        onClose={() => setCreateOpen(false)}
        onSaved={() => { setCreateOpen(false); reload(); }}
      />
    </Page>
  );
}

import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Check, X, Ban, Plus, Download } from "lucide-react";
import { leaveApi } from "../../services/hrmsApi";
import { fetchAllPages, toPaged } from "../../services/paging";
import {
  Page, Card, Toolbar, Field, Input, Select, Button, Badge, DataTable, Pager, Tabs,
  ConfirmModal, useApi, notifyError, notifySuccess, toOptions, formatDate, formatNumber, exportCsv, isHrRole,
} from "../../components/hrms";
import useLookups from "./useLookups";
import ApplyLeaveModal from "./ApplyLeaveModal";
import { errorMessage } from "../../services/http";
import {
  LeaveDatesCell, sessionLabel, AttachmentChip, AttachmentsModal, DocNeededModal, isDocNeededError, Segmented,
} from "../ess/leave/leaveShared";
import { CompOffApprovals } from "../ess/leave/CompOff";

const STATUS_TABS = [
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "", label: "All" },
];
const PAGE_SIZE = 15;

const ACTIONS = {
  approve: { title: "Approve leave", label: "Approve", variant: "success", call: (r, remarks) => leaveApi.approve(r.leaveRequestId, remarks), done: "Leave approved." },
  reject: { title: "Reject leave", label: "Reject", variant: "danger", call: (r, remarks) => leaveApi.reject(r.leaveRequestId, remarks), done: "Leave rejected." },
  cancel: { title: "Cancel leave", label: "Cancel leave", variant: "danger", call: (r) => leaveApi.cancel(r.leaveRequestId), done: "Leave cancelled." },
};

export const leaveRange = (r) =>
  r.fromDate === r.toDate || formatDate(r.fromDate) === formatDate(r.toDate)
    ? `${formatDate(r.fromDate)}${r.isHalfDay ? ` (${(sessionLabel(r) || "half").toLowerCase()})` : ""}`
    : `${formatDate(r.fromDate)} – ${formatDate(r.toDate)}`;

const VIEWS = [
  { value: "leave", label: "Leave requests" },
  { value: "compoff", label: "Comp-off requests" },
];

/** Leave request emails go to HR and the manager together; managers decide in Team Approvals. */
export default function LeaveRequests() {
  return isHrRole() ? <AllRequests /> : <Navigate to="/app/ess/approvals" replace />;
}

function AllRequests() {
  const [view, setView] = useState("leave");
  const [status, setStatus] = useState("Pending");
  const [filesFor, setFilesFor] = useState(null);
  const [docNeeded, setDocNeeded] = useState(null); // { request, message }
  const [filters, setFilters] = useState({ leaveTypeId: "", departmentId: "", fromDate: "", toDate: "" });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null); // { type, row }
  const [applyOpen, setApplyOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { masters, employees } = useLookups({ employees: true });

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, loading, reload } = useApi(
    () => leaveApi.requests({ status, ...filters, search: query, pageNumber: page, pageSize: PAGE_SIZE })
      .then((res) => toPaged(res, { pageNumber: page, pageSize: PAGE_SIZE })),
    [status, filters, query, page]
  );

  // After approving/cancelling the last row on the last page, step back a page.
  useEffect(() => {
    if (data && page > data.totalPages) setPage(Math.max(1, data.totalPages));
  }, [data, page]);

  const setFilter = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })); };

  const runAction = async (remarks) => {
    const cfg = ACTIONS[action.type];
    try {
      await cfg.call(action.row, remarks);
      notifySuccess(cfg.done);
      setAction(null);
      reload();
    } catch (err) {
      if (action.type === "approve" && isDocNeededError(err)) {
        setDocNeeded({ request: action.row, message: errorMessage(err) });
        setAction(null);
        return;
      }
      notifyError(err, `${cfg.label} failed.`);
    }
  };

  const exportAll = async () => {
    setExporting(true);
    try {
      const res = await fetchAllPages(leaveApi.requests, { status, ...filters, search: query });
      exportCsv(`leave-requests${status ? `-${status.toLowerCase()}` : ""}`, [
        { header: "Employee Code", value: (r) => r.employeeCode },
        { header: "Employee", value: (r) => r.fullName },
        { header: "Department", value: (r) => r.departmentName || "" },
        { header: "Leave Type", value: (r) => r.leaveTypeName },
        { header: "From", value: (r) => (r.fromDate || "").slice(0, 10) },
        { header: "To", value: (r) => (r.toDate || "").slice(0, 10) },
        { header: "Days", value: (r) => r.days },
        { header: "Half Day", value: (r) => sessionLabel(r) || "" },
        { header: "Files", value: (r) => r.attachmentCount ?? 0 },
        { header: "Status", value: (r) => r.status },
        { header: "Reason", value: (r) => r.reason || "" },
        { header: "Approver", value: (r) => r.approverName || "" },
        { header: "Approver Remarks", value: (r) => r.approverRemarks || "" },
      ], res.data);
      if (res.truncated) notifySuccess(`Exported the first ${res.data.length} of ${res.totalRecords} requests.`);
    } catch (err) {
      notifyError(err, "Export failed.");
    } finally {
      setExporting(false);
    }
  };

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
    {
      key: "type",
      header: "Leave type",
      render: (r) => (
        <>
          {r.leaveTypeName}
          {r.isPaid === false && <span className="hx-sub">Unpaid</span>}
        </>
      ),
    },
    { key: "dates", header: "Dates", render: (r) => <LeaveDatesCell request={r} /> },
    { key: "days", header: "Days", align: "right", render: (r) => formatNumber(r.days, 1) },
    {
      key: "reason",
      header: "Reason",
      render: (r) => (r.reason ? <span title={r.reason}>{r.reason.length > 40 ? `${r.reason.slice(0, 40)}…` : r.reason}</span> : <span className="hx-muted">—</span>),
    },
    { key: "files", header: "Files", render: (r) => <AttachmentChip count={r.attachmentCount} onClick={() => setFilesFor(r)} /> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <>
          <Badge status={r.status} />
          {r.approverName && <span className="hx-sub">by {r.approverName}</span>}
          {r.approverRemarks && <span className="hx-sub" title={r.approverRemarks}>“{r.approverRemarks.length > 30 ? `${r.approverRemarks.slice(0, 30)}…` : r.approverRemarks}”</span>}
        </>
      ),
    },
    { key: "applied", header: "Applied", render: (r) => formatDate(r.createdOn) },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) => (
        <span className="hx-row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
          {r.status === "Pending" && (
            <>
              <Button size="sm" variant="success" icon={Check} onClick={() => setAction({ type: "approve", row: r })}>Approve</Button>
              <Button size="sm" variant="danger" icon={X} onClick={() => setAction({ type: "reject", row: r })}>Reject</Button>
            </>
          )}
          {(r.status === "Pending" || r.status === "Approved") && (
            <Button size="sm" variant="ghost" icon={Ban} onClick={() => setAction({ type: "cancel", row: r })}>Cancel</Button>
          )}
        </span>
      ),
    },
  ];

  const cfg = action ? ACTIONS[action.type] : null;

  return (
    <Page
      eyebrow="Leave Management"
      title="Leave Requests"
      subtitle="Review, approve and manage leave across the organisation."
      actions={
        <>
          <Button variant="ghost" icon={Download} loading={exporting} onClick={exportAll}>Export CSV</Button>
          <Button icon={Plus} onClick={() => setApplyOpen(true)}>Apply on behalf</Button>
        </>
      }
    >
      <Segmented label="Request type" options={VIEWS} value={view} onChange={setView} />

      {view === "compoff" ? <CompOffApprovals /> : (<>
      <Tabs tabs={STATUS_TABS} value={status} onChange={(v) => { setPage(1); setStatus(v); }} />

      <Toolbar>
        <Field label="Employee">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or code" />
        </Field>
        <Field label="Leave type">
          <Select value={filters.leaveTypeId} onChange={setFilter("leaveTypeId")} options={toOptions(masters.leaveTypes)} placeholder="All types" />
        </Field>
        <Field label="Department">
          <Select value={filters.departmentId} onChange={setFilter("departmentId")} options={toOptions(masters.departments)} placeholder="All departments" />
        </Field>
        <Field label="From">
          <Input type="date" value={filters.fromDate} onChange={setFilter("fromDate")} />
        </Field>
        <Field label="To">
          <Input type="date" value={filters.toDate} onChange={setFilter("toDate")} />
        </Field>
        {(search || Object.values(filters).some(Boolean)) && (
          <Button variant="ghost" onClick={() => { setPage(1); setSearch(""); setQuery(""); setFilters({ leaveTypeId: "", departmentId: "", fromDate: "", toDate: "" }); }}>
            Clear
          </Button>
        )}
      </Toolbar>

      <Card>
        <DataTable
          columns={columns}
          rows={data?.data || []}
          rowKey="leaveRequestId"
          loading={loading}
          empty={status ? `No ${status.toLowerCase()} leave requests.` : "No leave requests."}
        />
        <div style={{ marginTop: ".75rem" }}>
          <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
        </div>
      </Card>
      </>)}

      <ConfirmModal
        open={!!action}
        title={cfg?.title}
        message={
          action
            ? `${action.row.fullName} · ${action.row.leaveTypeName} · ${leaveRange(action.row)} (${formatNumber(action.row.days, 1)} day${Number(action.row.days) === 1 ? "" : "s"})`
            : ""
        }
        confirmLabel={cfg?.label}
        variant={cfg?.variant}
        withRemarks={action?.type !== "cancel"}
        onConfirm={runAction}
        onClose={() => setAction(null)}
      />

      <AttachmentsModal
        request={filesFor}
        canUpload
        onClose={() => setFilesFor(null)}
        onChanged={() => reload()}
      />
      <DocNeededModal
        info={docNeeded}
        onClose={() => setDocNeeded(null)}
        onOpenFiles={() => { setFilesFor(docNeeded.request); setDocNeeded(null); }}
      />

      <ApplyLeaveModal
        open={applyOpen}
        employees={employees}
        leaveTypes={masters.leaveTypes}
        onClose={() => setApplyOpen(false)}
        onSaved={() => { setApplyOpen(false); reload(); }}
      />
    </Page>
  );
}

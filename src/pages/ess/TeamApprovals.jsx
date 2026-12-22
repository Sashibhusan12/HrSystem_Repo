import React, { useEffect, useState } from "react";
import { Check, X, ShieldOff } from "lucide-react";
import {
  Page, Card, Tabs, Toolbar, Field, Input, Button, Badge, DataTable, Pager, ConfirmModal,
  notifySuccess, notifyError, formatDate, currentRole, isHrRole,
} from "../../components/hrms";
import { leaveApi } from "../../services/hrmsApi";
import { toPaged } from "../../services/paging";
import { useEssApi, NotLinked } from "./essShared";
import {
  LeaveDatesCell, leaveDates, AttachmentChip, AttachmentsModal, DocNeededModal, isDocNeededError, Segmented,
} from "./leave/leaveShared";
import { CompOffApprovals } from "./leave/CompOff";
import { errorMessage } from "../../services/http";

const TABS = [
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
  { value: "", label: "All" },
];
const PAGE_SIZE = 20;

const dateRange = leaveDates;

const VIEWS = [
  { value: "leave", label: "Leave requests" },
  { value: "compoff", label: "Comp-off requests" },
];

const NotAvailable = () => (
  <Page eyebrow="My Workspace" title="Team Approvals">
    <Card>
      <div className="hx-empty">
        <ShieldOff size={28} style={{ opacity: 0.6, marginBottom: 8 }} />
        <div>Team approvals are available to managers and HR only.</div>
      </div>
    </Card>
  </Page>
);

function Approvals() {
  const [view, setView] = useState("leave");
  return (
    <Page
      eyebrow="My Workspace"
      title="Team Approvals"
      subtitle={isHrRole() ? "Leave and comp-off requests from all employees." : "Leave and comp-off requests from people who report to you."}
    >
      <Segmented label="Request type" options={VIEWS} value={view} onChange={setView} />
      {view === "leave" ? <LeaveApprovals /> : <CompOffApprovals />}
    </Page>
  );
}

function LeaveApprovals() {
  const [status, setStatus] = useState("Pending");
  const [filesFor, setFilesFor] = useState(null);
  const [docNeeded, setDocNeeded] = useState(null); // { request, message }
  const [action, setAction] = useState(null); // { kind: "approve" | "reject", request }
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, notLinked, reload } = useEssApi(
    () => leaveApi.teamRequests({ status, search: query, pageNumber: page, pageSize: PAGE_SIZE })
      .then((res) => toPaged(res, { pageNumber: page, pageSize: PAGE_SIZE })),
    [status, query, page]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  // After approving/rejecting the last row on the last page, step back a page.
  useEffect(() => {
    if (data && page > data.totalPages) setPage(Math.max(1, data.totalPages));
  }, [data, page]);

  if (notLinked) return <NotLinked />;

  const run = async (remarks) => {
    const { kind, request } = action;
    try {
      if (kind === "approve") await leaveApi.approve(request.leaveRequestId, remarks);
      else await leaveApi.reject(request.leaveRequestId, remarks);
      notifySuccess(kind === "approve" ? "Leave approved." : "Leave rejected.");
      setAction(null);
      reload();
    } catch (err) {
      if (kind === "approve" && isDocNeededError(err)) {
        setAction(null);
        setDocNeeded({ request, message: errorMessage(err) });
        return;
      }
      notifyError(err, `Could not ${kind} the request.`);
    }
  };

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (
      <>{r.fullName}<span className="hx-sub">{[r.employeeCode, r.departmentName].filter(Boolean).join(" · ")}</span></>
    ) },
    { key: "leaveTypeName", header: "Type", render: (r) => <>{r.leaveTypeName}{r.isPaid === false && <span className="hx-sub">Unpaid</span>}</> },
    { key: "dates", header: "Dates", render: (r) => <LeaveDatesCell request={r} /> },
    { key: "days", header: "Days", align: "right" },
    { key: "reason", header: "Reason", render: (r) => r.reason || "—" },
    { key: "files", header: "Files", render: (r) => <AttachmentChip count={r.attachmentCount} onClick={() => setFilesFor(r)} /> },
    { key: "status", header: "Status", render: (r) => (
      <>
        <Badge status={r.status} />
        {r.approverName && <span className="hx-sub">by {r.approverName}</span>}
        {r.approverRemarks && <span className="hx-sub">“{r.approverRemarks}”</span>}
      </>
    ) },
    { key: "createdOn", header: "Applied", render: (r) => formatDate(r.createdOn) },
    { key: "actions", header: "", render: (r) => r.status === "Pending" && (
      <div className="hx-row" style={{ flexWrap: "nowrap" }}>
        <Button size="sm" variant="success" icon={Check} onClick={() => setAction({ kind: "approve", request: r })}>Approve</Button>
        <Button size="sm" variant="danger" icon={X} onClick={() => setAction({ kind: "reject", request: r })}>Reject</Button>
      </div>
    ) },
  ];

  const req = action?.request;

  return (
    <>
      <Tabs tabs={TABS} value={status} onChange={(v) => { setPage(1); setStatus(v); }} />
      <Toolbar>
        <Field label="Employee">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or code" />
        </Field>
      </Toolbar>
      <Card>
        <DataTable
          columns={columns}
          rows={data?.data || []}
          rowKey="leaveRequestId"
          loading={loading}
          empty={status === "Pending" ? "No requests waiting for you." : "No requests here."}
        />
        <div style={{ marginTop: ".75rem" }}>
          <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
        </div>
      </Card>
      <ConfirmModal
        open={!!action}
        title={action?.kind === "approve" ? "Approve leave?" : "Reject leave?"}
        message={req && `${req.fullName} · ${req.leaveTypeName} · ${dateRange(req)} (${req.days} day(s))`}
        confirmLabel={action?.kind === "approve" ? "Approve" : "Reject"}
        variant={action?.kind === "approve" ? "primary" : "danger"}
        withRemarks
        onConfirm={run}
        onClose={() => setAction(null)}
      />
      <AttachmentsModal
        request={filesFor}
        canUpload={isHrRole()}
        onClose={() => setFilesFor(null)}
        onChanged={() => reload()}
      />
      <DocNeededModal
        info={docNeeded}
        onClose={() => setDocNeeded(null)}
        onOpenFiles={() => { setFilesFor(docNeeded.request); setDocNeeded(null); }}
      />
    </>
  );
}

export default function TeamApprovals() {
  const role = currentRole();
  if (!isHrRole(role) && role !== 5) return <NotAvailable />;
  return <Approvals />;
}

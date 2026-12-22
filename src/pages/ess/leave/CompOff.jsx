import React, { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import {
  Modal, Card, Field, Input, TextArea, Button, Badge, DataTable, Pager, Tabs, ConfirmModal,
  useApi, notifySuccess, notifyError, formatDate, todayISO, toISODate, parseDate,
} from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { toPaged } from "../../../services/paging";
import { leaveExtraApi } from "../../../services/leaveHolidayApi";
import { Segmented, Note, Group } from "./leaveShared";
import "./leave.css";

const DAY_OPTIONS = [
  { value: "1", label: "Full day (1)" },
  { value: "0.5", label: "Half day (0.5)" },
];

const daysAgoISO = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
};

const EMPTY = { workedOn: "", days: "1", reason: "" };

/** Employee asks for comp-off for a holiday or weekly off they worked. */
export const CompOffRequestModal = ({ open, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const today = todayISO();
  const earliest = daysAgoISO(30);

  useEffect(() => {
    if (open) { setForm(EMPTY); setErrors({}); setServerError(null); }
  }, [open]);

  const set = (k, v) => { setServerError(null); setForm((f) => ({ ...f, [k]: v })); };

  const submit = async () => {
    const e = {};
    if (!form.workedOn) e.workedOn = "Choose the day you worked.";
    else if (form.workedOn > today) e.workedOn = "This day is in the future.";
    else if (form.workedOn < earliest) e.workedOn = "Ask within 30 days of the day you worked.";
    if (form.reason.length > 500) e.reason = "Keep the reason under 500 characters.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await leaveExtraApi.requestCompOff({ workedOn: form.workedOn, days: Number(form.days), reason: form.reason.trim() });
      notifySuccess("Comp-off request sent.");
      onSaved?.();
      onClose();
    } catch (err) {
      setServerError(errorMessage(err, "Could not send the comp-off request."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Request comp-off"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={submit}>Send request</Button>
        </>
      }
    >
      <Note>
        Did you work on a holiday or your weekly off? Ask for comp-off within <strong>30 days</strong>.
        After approval you can use it for <strong>90 days</strong> from the day you worked.
      </Note>
      <Field label="Day you worked" required error={errors.workedOn}>
        <Input type="date" value={form.workedOn} min={earliest} max={today} onChange={(e) => set("workedOn", e.target.value)} />
      </Field>
      <Group label="Days">
        <Segmented block label="Days" options={DAY_OPTIONS} value={form.days} onChange={(v) => set("days", v)} />
      </Group>
      <Field label="Reason" error={errors.reason}>
        <TextArea value={form.reason} maxLength={500} placeholder="What work did you do?" onChange={(e) => set("reason", e.target.value)} />
      </Field>
      {serverError && <Note tone="error"><strong>Can't send this request.</strong> {serverError}</Note>}
    </Modal>
  );
};

/** Days left until expiry (negative when gone). */
const daysLeft = (iso) => {
  const d = parseDate(iso);
  if (!d) return null;
  const t = parseDate(todayISO());
  return Math.round((d - t) / 86400000);
};

const ExpiryCell = ({ row }) => {
  if (row.status === "Rejected" || row.status === "Cancelled") return <span className="hx-muted">—</span>;
  const left = daysLeft(row.expiresOn);
  if (row.status === "Expired" || (left !== null && left < 0)) return <span className="lv-expired">{formatDate(row.expiresOn)}</span>;
  return (
    <>
      {formatDate(row.expiresOn)}
      {left !== null && (
        <span className={`hx-sub ${left <= 14 ? "lv-expiry-soon" : ""}`}>
          {left === 0 ? "Expires today" : `${left} day${left === 1 ? "" : "s"} left`}
        </span>
      )}
    </>
  );
};

const StatusCell = ({ row }) => (
  <>
    <Badge status={row.status} color={row.status === "Expired" ? "gray" : undefined} />
    {row.approverName && <span className="hx-sub">by {row.approverName}</span>}
    {row.approverRemarks && <span className="hx-sub">“{row.approverRemarks}”</span>}
  </>
);

/** The employee's own comp-off credits. reloadKey: change it to reload. */
export const MyCompOffCard = ({ reloadKey }) => {
  const { data, loading, error } = useApi(() => leaveExtraApi.myCompOff(), [reloadKey], { silent: true });
  const columns = [
    { key: "workedOn", header: "Worked on", render: (r) => formatDate(r.workedOn) },
    { key: "days", header: "Days", align: "right" },
    { key: "expiresOn", header: "Use by", render: (r) => <ExpiryCell row={r} /> },
    { key: "reason", header: "Reason", render: (r) => r.reason || <span className="hx-muted">—</span> },
    { key: "status", header: "Status", render: (r) => <StatusCell row={r} /> },
    { key: "createdOn", header: "Asked on", render: (r) => formatDate(r.createdOn) },
  ];
  return (
    <Card title="My comp-off">
      {error ? (
        <Note tone="error">{errorMessage(error, "Could not load your comp-off.")}</Note>
      ) : (
        <DataTable
          columns={columns}
          rows={Array.isArray(data) ? data : data?.data || []}
          rowKey="creditId"
          loading={loading && !data}
          empty="No comp-off yet. Worked on a holiday or weekly off? Use “Request comp-off”."
        />
      )}
    </Card>
  );
};

const STATUS_TABS = [
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
  { value: "Expired", label: "Expired" },
  { value: "", label: "All" },
];
const PAGE_SIZE = 20;

/** Comp-off requests to decide (HR: everyone; manager: direct reports). */
export const CompOffApprovals = () => {
  const [status, setStatus] = useState("Pending");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null); // { kind, row }
  const { data, loading, error, reload } = useApi(
    () => leaveExtraApi.compOffRequests({ status, pageNumber: page, pageSize: PAGE_SIZE })
      .then((res) => toPaged(res, { pageNumber: page, pageSize: PAGE_SIZE })),
    [status, page],
    { silent: true }
  );

  useEffect(() => {
    if (data && page > data.totalPages) setPage(Math.max(1, data.totalPages));
  }, [data, page]);

  const run = async (remarks) => {
    const { kind, row } = action;
    try {
      if (kind === "approve") await leaveExtraApi.approveCompOff(row.creditId, remarks);
      else await leaveExtraApi.rejectCompOff(row.creditId, remarks);
      notifySuccess(kind === "approve" ? "Comp-off approved. The days are added to the leave balance." : "Comp-off rejected.");
      setAction(null);
      reload();
    } catch (err) {
      notifyError(err, `Could not ${kind} the comp-off.`);
    }
  };

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (
      <>{r.fullName || "—"}<span className="hx-sub">{[r.employeeCode, r.departmentName].filter(Boolean).join(" · ")}</span></>
    ) },
    { key: "workedOn", header: "Worked on", render: (r) => formatDate(r.workedOn) },
    { key: "days", header: "Days", align: "right" },
    { key: "expiresOn", header: "Use by", render: (r) => <ExpiryCell row={r} /> },
    { key: "reason", header: "Reason", render: (r) => r.reason || <span className="hx-muted">—</span> },
    { key: "status", header: "Status", render: (r) => <StatusCell row={r} /> },
    { key: "actions", header: "", render: (r) => r.status === "Pending" && (
      <div className="hx-row" style={{ flexWrap: "nowrap" }}>
        <Button size="sm" variant="success" icon={Check} onClick={() => setAction({ kind: "approve", row: r })}>Approve</Button>
        <Button size="sm" variant="danger" icon={X} onClick={() => setAction({ kind: "reject", row: r })}>Reject</Button>
      </div>
    ) },
  ];

  const row = action?.row;
  return (
    <>
      <Tabs tabs={STATUS_TABS} value={status} onChange={(v) => { setPage(1); setStatus(v); }} />
      <Card>
        {error ? (
          <Note tone="error">{errorMessage(error, "Could not load comp-off requests.")}</Note>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data?.data || []}
              rowKey="creditId"
              loading={loading}
              empty={status === "Pending" ? "No comp-off requests waiting." : "No comp-off requests here."}
            />
            <div style={{ marginTop: ".75rem" }}>
              <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
            </div>
          </>
        )}
      </Card>
      <ConfirmModal
        open={!!action}
        title={action?.kind === "approve" ? "Approve comp-off?" : "Reject comp-off?"}
        message={row && `${row.fullName || ""} · worked on ${formatDate(row.workedOn)} · ${row.days} day(s)`}
        confirmLabel={action?.kind === "approve" ? "Approve" : "Reject"}
        variant={action?.kind === "approve" ? "primary" : "danger"}
        withRemarks
        onConfirm={run}
        onClose={() => setAction(null)}
      />
    </>
  );
};

import React, { useEffect, useState } from "react";
import { Check, X, Wrench } from "lucide-react";
import {
  Page, Card, Tabs, Toolbar, Field, Input, Select, TextArea, Checkbox, Button, Badge, DataTable, Pager, Modal,
  useApi, notifySuccess, toISODate, isHrRole,
} from "../../components/hrms";
import { errorMessage } from "../../services/http";
import { toPaged } from "../../services/paging";
import { attendanceSessionsApi, hhmm, hoursText, dayLabel, isoDay, addDays } from "../../services/attendanceSessionsApi";
import { CorrectionTimes, CORRECTION_STATUSES } from "../ess/attendance/MyCorrections";
import "../ess/attendance/attendance.css";

const PAGE_SIZE = 20;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const Employee = ({ r }) => (
  <>
    <b>{r.employeeName || "—"}</b>
    <span className="hx-sub">{r.employeeCode}{r.departmentName ? ` · ${r.departmentName}` : ""}</span>
  </>
);

/* ── Approve / reject ─────────────────────────────────────────────── */

function DecideModal({ action, onClose, onDone }) {
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setRemarks(""); setErr(""); }, [action]);
  if (!action) return null;
  const { kind, item } = action;
  const approve = kind === "approve";

  const go = async () => {
    const r = remarks.trim();
    if (!approve && !r) { setErr("Write why you reject this request."); return; }
    if (r.length > 500) { setErr("Keep remarks under 500 letters."); return; }
    setBusy(true);
    setErr("");
    try {
      if (approve) await attendanceSessionsApi.approveCorrection(item.correctionId, r);
      else await attendanceSessionsApi.rejectCorrection(item.correctionId, r);
      notifySuccess(approve ? "Request approved. The attendance is updated." : "Request rejected.");
      onDone();
    } catch (e) {
      setErr(errorMessage(e, "Could not save."));
      if (e?.response?.status === 409 || e?.response?.status === 404) onDone(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={approve ? "Approve correction?" : "Reject correction?"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={approve ? "primary" : "danger"} loading={busy} onClick={go}>{approve ? "Approve" : "Reject"}</Button>
        </>
      }
    >
      {err && <div className="att-alert" role="alert">{err}</div>}
      <div style={{ fontSize: ".9rem" }}>
        <b>{item.employeeName}</b> · {dayLabel(item.attendanceDate)}
      </div>
      <CorrectionTimes c={item} />
      <div className="hx-muted" style={{ fontSize: ".85rem" }}>Reason: {item.reason}</div>
      <Field label="Remarks" required={!approve}>
        <TextArea value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} placeholder={approve ? "Optional" : "Why is it rejected?"} />
      </Field>
    </Modal>
  );
}

function CorrectionsTab() {
  const [status, setStatus] = useState("Pending");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null);

  const { data, loading, error, reload } = useApi(
    () => attendanceSessionsApi.corrections({ status, page, pageSize: PAGE_SIZE }).then((r) => toPaged(r, { pageNumber: page, pageSize: PAGE_SIZE })),
    [status, page],
    { silent: true }
  );

  const columns = [
    { key: "emp", header: "Employee", render: (r) => <Employee r={r} /> },
    { key: "day", header: "Day", render: (r) => dayLabel(r.attendanceDate) },
    { key: "times", header: "Recorded → asked for", render: (r) => <CorrectionTimes c={r} /> },
    { key: "reason", header: "Reason", render: (r) => <span className="att-clip" title={r.reason}>{r.reason}</span> },
    {
      key: "status", header: "Status",
      render: (r) => (
        <>
          <Badge status={r.status} />
          {r.approverName && r.status !== "Pending" && <span className="hx-sub">{r.approverName}</span>}
          {r.approverRemarks && <span className="hx-sub" title={r.approverRemarks}>{r.approverRemarks}</span>}
        </>
      ),
    },
    {
      key: "act", header: "", align: "right",
      render: (r) => r.status === "Pending" && (
        <span className="hx-row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
          <Button size="sm" icon={Check} onClick={() => setAction({ kind: "approve", item: r })}>Approve</Button>
          <Button size="sm" variant="ghost" icon={X} onClick={() => setAction({ kind: "reject", item: r })}>Reject</Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <Toolbar>
        <Field label="Status">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={CORRECTION_STATUSES} />
        </Field>
      </Toolbar>
      {error ? (
        <div className="att-alert" role="alert">{errorMessage(error, "Could not load the requests.")}</div>
      ) : (
        <>
          <DataTable columns={columns} rows={data?.data} rowKey="correctionId" loading={loading && !data}
            empty={status === "Pending" ? "No requests are waiting." : "No requests found."} />
          <div style={{ marginTop: ".75rem" }}>
            <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
          </div>
        </>
      )}
      <DecideModal
        action={action}
        onClose={() => setAction(null)}
        onDone={(keepOpen) => { if (!keepOpen) setAction(null); reload(); }}
      />
    </>
  );
}

/* ── Missed check-outs ───────────────────────────────────────────── */

function FixModal({ row, onClose, onDone }) {
  const date = isoDay(row.attendanceDate);
  const [inTime, setInTime] = useState(hhmm(row.checkIn) === "—" ? "" : hhmm(row.checkIn));
  const [outTime, setOutTime] = useState("");
  const [nextDay, setNextDay] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [errors, setErrors] = useState({});
  const [serverErr, setServerErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const e = {};
    if (!TIME_RE.test(inTime)) e.inTime = "Enter the check-in time.";
    if (!TIME_RE.test(outTime)) e.outTime = "Enter the check-out time.";
    if (!e.inTime && !e.outTime && !nextDay && outTime <= inTime) e.outTime = "Check-out must be after check-in.";
    if (remarks.trim().length > 500) e.remarks = "Keep remarks under 500 letters.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setServerErr("");
    try {
      await attendanceSessionsApi.fixSession(row.sessionId, {
        checkIn: `${date}T${inTime}:00`,
        checkOut: `${nextDay ? addDays(date, 1) : date}T${outTime}:00`,
        remarks: remarks.trim() || null,
      });
      notifySuccess(`Session fixed for ${row.employeeName}.`);
      onDone();
    } catch (err) {
      setServerErr(errorMessage(err, "Could not fix the session."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="Fix missed check-out"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={save}>Save</Button>
        </>
      }
    >
      {serverErr && <div className="att-alert" role="alert">{serverErr}</div>}
      <div style={{ fontSize: ".9rem" }}>
        <b>{row.employeeName}</b> · {dayLabel(row.attendanceDate)}
        <div className="hx-muted" style={{ fontSize: ".82rem" }}>
          Recorded: in {hhmm(row.checkIn)}, closed by the system at {hhmm(row.checkOut)}
        </div>
      </div>
      {row.hasPendingCorrection && (
        <div className="att-note att-note-lv">This employee has a pending correction request. You may want to check it first.</div>
      )}
      <div className="att-two">
        <Field label="Check-in time" required error={errors.inTime}>
          <Input type="time" value={inTime} onChange={(e) => setInTime(e.target.value)} />
        </Field>
        <Field label="Check-out time" required error={errors.outTime}>
          <Input type="time" value={outTime} onChange={(e) => setOutTime(e.target.value)} />
        </Field>
      </div>
      <Checkbox label="Check-out was on the next day (night shift)" checked={nextDay} onChange={(e) => setNextDay(e.target.checked)} />
      <Field label="Remarks" error={errors.remarks}>
        <TextArea value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional. Replaces the day's note." />
      </Field>
    </Modal>
  );
}

function MissedTab() {
  const now = new Date();
  const [from, setFrom] = useState(toISODate(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [to, setTo] = useState(toISODate(now));
  const [page, setPage] = useState(1);
  const [fixing, setFixing] = useState(null);

  const { data, loading, error, reload } = useApi(
    () => attendanceSessionsApi.missed({ from, to, page, pageSize: PAGE_SIZE }).then((r) => toPaged(r, { pageNumber: page, pageSize: PAGE_SIZE })),
    [from, to, page],
    { silent: true }
  );

  const columns = [
    { key: "emp", header: "Employee", render: (r) => <Employee r={r} /> },
    { key: "day", header: "Day", render: (r) => dayLabel(r.attendanceDate) },
    { key: "in", header: "Check in", render: (r) => hhmm(r.checkIn) },
    {
      key: "out", header: "Closed at",
      render: (r) => (
        <span className="hx-row" style={{ gap: ".35rem" }}>
          {hhmm(r.checkOut)} <span className="att-missed">Missed</span>
        </span>
      ),
    },
    { key: "minutes", header: "Counted", align: "right", render: (r) => hoursText(r.minutes) },
    {
      key: "pending", header: "Request",
      render: (r) => (r.hasPendingCorrection ? <Badge color="amber">Pending</Badge> : <span className="hx-muted">—</span>),
    },
    {
      key: "act", header: "", align: "right",
      render: (r) => <Button size="sm" variant="ghost" icon={Wrench} onClick={() => setFixing(r)}>Fix</Button>,
    },
  ];

  return (
    <>
      <div className="hx-muted" style={{ fontSize: ".85rem" }}>
        These sessions were still open at the end of the day, so the system closed them. Fix the time here, or let the
        employee ask for a correction.
      </div>
      <Toolbar>
        <Field label="From"><Input type="date" value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></Field>
        <Field label="To"><Input type="date" value={to} min={from} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></Field>
      </Toolbar>
      {error ? (
        <div className="att-alert" role="alert">{errorMessage(error, "Could not load missed check-outs.")}</div>
      ) : (
        <>
          <DataTable columns={columns} rows={data?.data} rowKey="sessionId" loading={loading && !data} empty="No missed check-outs in these dates." />
          <div style={{ marginTop: ".75rem" }}>
            <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
          </div>
        </>
      )}
      {fixing && <FixModal row={fixing} onClose={() => setFixing(null)} onDone={() => { setFixing(null); reload(); }} />}
    </>
  );
}

/* ── Page ────────────────────────────────────────────────────────── */

export default function AttendanceReview() {
  const [tab, setTab] = useState("corrections");
  return (
    <Page
      eyebrow="Attendance"
      title="Attendance Review"
      subtitle={isHrRole()
        ? "Check correction requests and missed check-outs for all employees."
        : "Check correction requests and missed check-outs of people who report to you."}
    >
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "corrections", label: "Correction requests" },
          { value: "missed", label: "Missed check-outs" },
        ]}
      />
      <Card>
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {tab === "corrections" ? <CorrectionsTab /> : <MissedTab />}
        </div>
      </Card>
    </Page>
  );
}

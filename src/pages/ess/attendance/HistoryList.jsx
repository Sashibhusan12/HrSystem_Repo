import React, { useState } from "react";
import { Toolbar, Field, Input, Select, Badge, DataTable, Pager, useApi } from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { toPaged } from "../../../services/paging";
import { attendanceSessionsApi, hhmm, hoursText, dayLabel, isoDay } from "../../../services/attendanceSessionsApi";

export const HISTORY_STATUSES = [
  { value: "", label: "All" },
  { value: "P", label: "Present" },
  { value: "L", label: "Late" },
  { value: "HD", label: "Half day" },
  { value: "A", label: "Absent" },
  { value: "LV", label: "Leave" },
  { value: "H", label: "Holiday" },
  { value: "WO", label: "Weekly off" },
  { value: "NM", label: "Not marked" },
  { value: "Missed", label: "Missed check-out" },
];

const PAGE_SIZE = 31;

/** One row per day (my/history), newest first. Clicking a row opens the day drawer. */
export default function HistoryList({ range, onRangeChange, todayIso, onOpenDay, reloadKey }) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { from, to } = range;

  const { data, loading, error } = useApi(
    () => attendanceSessionsApi.myHistory({ from, to, status, page, pageSize: PAGE_SIZE })
      .then((r) => toPaged(r, { pageNumber: page, pageSize: PAGE_SIZE })),
    [from, to, status, page, reloadKey],
    { silent: true }
  );

  const setRange = (k) => (e) => { setPage(1); onRangeChange({ ...range, [k]: e.target.value }); };

  const columns = [
    { key: "date", header: "Day", render: (r) => <b>{dayLabel(r.date)}</b> },
    {
      key: "status", header: "Status",
      render: (r) => (
        <span className="hx-row" style={{ gap: ".3rem" }}>
          <Badge status={r.status} />
          {r.hasMissed && <span className="att-missed">Missed</span>}
          {(r.holidayName || r.leaveTypeName) && <span className="hx-sub" style={{ width: "100%" }}>{r.holidayName || r.leaveTypeName}</span>}
        </span>
      ),
    },
    { key: "firstIn", header: "First in", render: (r) => hhmm(r.firstIn) },
    { key: "lastOut", header: "Last out", render: (r) => hhmm(r.lastOut) },
    { key: "sessionsCount", header: "Sessions", align: "right", render: (r) => r.sessionsCount || "—" },
    { key: "workedMinutes", header: "Worked", align: "right", render: (r) => (r.workedMinutes ? hoursText(r.workedMinutes) : "—") },
    { key: "lateMinutes", header: "Late", align: "right", render: (r) => (r.lateMinutes ? `${r.lateMinutes}m` : "—") },
    {
      key: "open", header: "", align: "right",
      render: (r) => (
        <button
          type="button"
          className="hx-btn hx-btn-ghost hx-btn-sm"
          onClick={(e) => { e.stopPropagation(); onOpenDay(isoDay(r.date)); }}
        >
          Details
        </button>
      ),
    },
  ];

  return (
    <>
      <Toolbar>
        <Field label="From"><Input type="date" value={from} max={to || todayIso} onChange={setRange("from")} /></Field>
        <Field label="To"><Input type="date" value={to} min={from} max={todayIso} onChange={setRange("to")} /></Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={HISTORY_STATUSES} />
        </Field>
      </Toolbar>
      {error ? (
        <div className="att-alert" role="alert">{errorMessage(error, "Could not load your attendance.")}</div>
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data?.data}
            rowKey={(r) => isoDay(r.date)}
            loading={loading && !data}
            empty="No days match these filters."
            onRowClick={(r) => onOpenDay(isoDay(r.date))}
          />
          <div style={{ marginTop: ".75rem" }}>
            <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
          </div>
        </>
      )}
    </>
  );
}

import React, { useState } from "react";
import { PencilLine } from "lucide-react";
import {
  Toolbar, Field, Select, Button, Badge, DataTable, Pager, ConfirmModal, useApi, notifySuccess, notifyError,
} from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { toPaged } from "../../../services/paging";
import { attendanceSessionsApi, hhmm, dayLabel } from "../../../services/attendanceSessionsApi";

export const CORRECTION_STATUSES = [
  { value: "", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
  { value: "Cancelled", label: "Cancelled" },
];

const t = (v) => (v ? hhmm(v) : "—");

/** "In 09:42 → 09:28 · Out — → 18:40" */
export const CorrectionTimes = ({ c }) => (
  <span className="att-corr-times">
    {!c.sessionId && <span className="hx-badge hx-badge-blue">New session</span>}
    {(c.requestedIn || c.currentIn) && (
      <span>In {c.sessionId && <s className="att-was">{t(c.currentIn)}</s>} <b>{t(c.requestedIn || c.currentIn)}</b></span>
    )}
    {(c.requestedOut || c.currentOut) && (
      <span>Out {c.sessionId && <s className="att-was">{t(c.currentOut)}</s>} <b>{t(c.requestedOut || c.currentOut)}</b></span>
    )}
  </span>
);

const PAGE_SIZE = 20;

/** The employee's own correction requests; Pending ones can be cancelled. */
export default function MyCorrections({ onAsk, reloadKey, onChanged }) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(null);

  const { data, loading, error, reload } = useApi(
    () => attendanceSessionsApi.myCorrections({ status, page, pageSize: PAGE_SIZE }).then((r) => toPaged(r, { pageNumber: page, pageSize: PAGE_SIZE })),
    [status, page, reloadKey],
    { silent: true }
  );

  const columns = [
    { key: "attendanceDate", header: "Day", render: (c) => <b>{dayLabel(c.attendanceDate)}</b> },
    { key: "times", header: "Change", render: (c) => <CorrectionTimes c={c} /> },
    { key: "reason", header: "Reason", render: (c) => <span className="att-clip" title={c.reason}>{c.reason}</span> },
    {
      key: "status", header: "Status",
      render: (c) => (
        <>
          <Badge status={c.status} />
          {c.approverRemarks && <span className="hx-sub" title={c.approverRemarks}>{c.approverName ? `${c.approverName}: ` : ""}{c.approverRemarks}</span>}
        </>
      ),
    },
    {
      key: "act", header: "", align: "right",
      render: (c) => c.status === "Pending" && (
        <Button size="sm" variant="ghost" onClick={() => setCancelling(c)}>Cancel</Button>
      ),
    },
  ];

  return (
    <>
      <Toolbar>
        <Field label="Status">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={CORRECTION_STATUSES} />
        </Field>
        <span className="hx-spacer" />
        <Button icon={PencilLine} onClick={onAsk}>Ask for correction</Button>
      </Toolbar>
      {error ? (
        <div className="att-alert" role="alert">{errorMessage(error, "Could not load your requests.")}</div>
      ) : (
        <>
          <DataTable columns={columns} rows={data?.data} rowKey="correctionId" loading={loading && !data} empty="You have not asked for any correction." />
          <div style={{ marginTop: ".75rem" }}>
            <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
          </div>
        </>
      )}
      <ConfirmModal
        open={!!cancelling}
        title="Cancel this request?"
        message={cancelling ? `Your request for ${dayLabel(cancelling.attendanceDate)} will be cancelled.` : ""}
        confirmLabel="Cancel request"
        variant="danger"
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          try {
            await attendanceSessionsApi.cancelCorrection(cancelling.correctionId);
            notifySuccess("Request cancelled.");
            setCancelling(null);
            reload();
            onChanged?.();
          } catch (err) {
            notifyError(err);
            if (err?.response?.status === 409) { setCancelling(null); reload(); }
          }
        }}
      />
    </>
  );
}

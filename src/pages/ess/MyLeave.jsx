import React, { useMemo, useState } from "react";
import { Plus, Banknote, XCircle, CalendarPlus } from "lucide-react";
import {
  Card, Toolbar, Field, Select, Button, Badge, DataTable, Empty, Spinner, ConfirmModal,
  useApi, notifySuccess, notifyError, formatDate, formatMoney, formatNumber, yearOptions, currentYear,
} from "../../components/hrms";
import { essApi, leaveApi, lookupsApi } from "../../services/hrmsApi";
import { useEssApi, NotLinked, balanceTotal } from "./essShared";
import { ApplyLeaveModal, EncashmentModal, typesForGender, canCancel } from "./LeaveModals";
import {
  HeroHeader, LeaveDatesCell, leaveDates, AttachmentChip, AttachmentsModal,
} from "./leave/leaveShared";
import { CompOffRequestModal, MyCompOffCard } from "./leave/CompOff";
import "./leave/leave.css";

/** One leave type: available / used / total with a small meter. */
const LeaveBalanceCard = ({ balance, tone }) => {
  const total = balanceTotal(balance);
  const available = Number(balance.available) || 0;
  const pct = total > 0 ? Math.min(100, Math.max(0, (available / total) * 100)) : 0;
  return (
    <div className={`lv-bal t${tone}`}>
      <div className="lv-bal-head">
        <span className="lv-bal-name" title={balance.leaveTypeName}>{balance.leaveTypeName}</span>
        <span className="lv-bal-of">of {formatNumber(total, 1)}</span>
      </div>
      <div className="lv-bal-value">{formatNumber(available, 1)}</div>
      <div className="lv-bal-label">days available</div>
      <div className="lv-meter" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={available}
        aria-label={`${balance.leaveTypeName}: ${available} of ${total} days available`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="lv-bal-foot">
        Used {formatNumber(balance.used, 1)}
        {Number(balance.pending) > 0 && ` · Waiting ${formatNumber(balance.pending, 1)}`}
        {Number(balance.encashed) > 0 && ` · Encashed ${formatNumber(balance.encashed, 1)}`}
      </div>
    </div>
  );
};

export default function MyLeave() {
  const [year, setYear] = useState(currentYear());
  const [applyOpen, setApplyOpen] = useState(false);
  const [encashOpen, setEncashOpen] = useState(false);
  const [compOffOpen, setCompOffOpen] = useState(false);
  const [compOffKey, setCompOffKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [filesFor, setFilesFor] = useState(null);

  const me = useEssApi(() => essApi.me(), []);
  const masters = useApi(() => lookupsApi.masters(), []);
  const balances = useEssApi(() => leaveApi.myBalances(year), [year]);
  const requests = useEssApi(() => leaveApi.myRequests(year), [year]);
  const encashments = useEssApi(() => leaveApi.myEncashments(), []);

  const leaveTypes = useMemo(
    () => typesForGender(masters.data?.leaveTypes || [], me.data?.gender),
    [masters.data, me.data]
  );
  const encashableTypes = useMemo(() => leaveTypes.filter((t) => t.encashment), [leaveTypes]);

  if ([me, balances, requests, encashments].some((r) => r.notLinked)) return <NotLinked />;

  const refresh = () => {
    balances.reload();
    requests.reload();
  };

  const doCancel = async () => {
    try {
      await leaveApi.cancel(cancelTarget.leaveRequestId);
      notifySuccess("Leave request cancelled.");
      setCancelTarget(null);
      refresh();
    } catch (err) {
      notifyError(err, "Could not cancel the request.");
    }
  };

  const requestColumns = [
    { key: "leaveTypeName", header: "Type", render: (r) => <>{r.leaveTypeName}{r.isPaid === false && <span className="hx-sub">Unpaid</span>}</> },
    { key: "dates", header: "Dates", render: (r) => <LeaveDatesCell request={r} /> },
    { key: "days", header: "Days", align: "right", render: (r) => formatNumber(r.days, 1) },
    { key: "reason", header: "Reason", render: (r) => <span style={{ whiteSpace: "pre-wrap" }}>{r.reason || "—"}</span> },
    { key: "files", header: "Files", render: (r) => <AttachmentChip count={r.attachmentCount} onClick={() => setFilesFor(r)} /> },
    { key: "status", header: "Status", render: (r) => (
      <>
        <Badge status={r.status} />
        {r.approverName && <span className="hx-sub">by {r.approverName}</span>}
        {r.approverRemarks && <span className="hx-sub">“{r.approverRemarks}”</span>}
      </>
    ) },
    { key: "createdOn", header: "Applied", render: (r) => formatDate(r.createdOn) },
    { key: "actions", header: "", render: (r) => canCancel(r) && (
      <Button size="sm" variant="danger" icon={XCircle} onClick={() => setCancelTarget(r)}>Cancel</Button>
    ) },
  ];

  const encashColumns = [
    { key: "leaveTypeName", header: "Type" },
    { key: "year", header: "Year" },
    { key: "days", header: "Days", align: "right" },
    { key: "amount", header: "Amount", align: "right", render: (r) => formatMoney(r.amount) },
    { key: "status", header: "Status", render: (r) => (
      <>
        <Badge status={r.status} />
        {r.remarks && <span className="hx-sub">{r.remarks}</span>}
      </>
    ) },
    { key: "createdOn", header: "Requested", render: (r) => formatDate(r.createdOn) },
  ];

  const balanceList = balances.data || [];

  return (
    <div className="hx-page">
      <HeroHeader
        eyebrow="My Workspace"
        title="My Leave"
        subtitle="Your balances, leave requests, comp-off and encashments."
        actions={
          <>
            <Button variant="ghost" icon={CalendarPlus} onClick={() => setCompOffOpen(true)}>Request comp-off</Button>
            <Button variant="ghost" icon={Banknote} disabled={encashableTypes.length === 0} onClick={() => setEncashOpen(true)}>
              Request encashment
            </Button>
            <Button icon={Plus} disabled={masters.loading} onClick={() => setApplyOpen(true)}>Apply leave</Button>
          </>
        }
      />

      <Toolbar>
        <Field label="Year">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions(3, 1)} />
        </Field>
      </Toolbar>

      <Card title={`Balances · ${year}`}>
        {balances.loading && !balances.data ? (
          <Spinner />
        ) : balanceList.length === 0 ? (
          <Empty>No leave balances given for {year} yet. Ask HR.</Empty>
        ) : (
          <div className="lv-bal-grid">
            {balanceList.map((b, i) => <LeaveBalanceCard key={b.leaveTypeId} balance={b} tone={i % 5} />)}
          </div>
        )}
      </Card>

      <Card title="My requests">
        <DataTable
          columns={requestColumns}
          rows={requests.data || []}
          rowKey="leaveRequestId"
          loading={requests.loading && !requests.data}
          empty={`No leave requests in ${year}.`}
        />
      </Card>

      <MyCompOffCard reloadKey={compOffKey} />

      <Card title="My encashments">
        <DataTable
          columns={encashColumns}
          rows={encashments.data || []}
          rowKey="encashmentId"
          loading={encashments.loading && !encashments.data}
          empty="No encashment requests yet."
        />
      </Card>

      <ApplyLeaveModal open={applyOpen} onClose={() => setApplyOpen(false)} leaveTypes={leaveTypes} onSaved={refresh} />
      <CompOffRequestModal open={compOffOpen} onClose={() => setCompOffOpen(false)} onSaved={() => setCompOffKey((k) => k + 1)} />
      <EncashmentModal
        open={encashOpen}
        onClose={() => setEncashOpen(false)}
        leaveTypes={encashableTypes}
        onSaved={() => { encashments.reload(); balances.reload(); }}
      />
      <AttachmentsModal
        request={filesFor}
        canUpload={filesFor?.status === "Pending"}
        onClose={() => setFilesFor(null)}
        onChanged={() => requests.reload()}
      />
      <ConfirmModal
        open={!!cancelTarget}
        title="Cancel leave request?"
        message={cancelTarget && `${cancelTarget.leaveTypeName}, ${leaveDates(cancelTarget)} (${cancelTarget.days} day(s)).`}
        confirmLabel="Cancel request"
        variant="danger"
        onConfirm={doCancel}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}

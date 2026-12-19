import React, { useMemo, useState } from "react";
import { Plus, Banknote, XCircle } from "lucide-react";
import {
  Page, Card, Toolbar, Field, Select, Button, Badge, DataTable, Empty, Spinner, ConfirmModal,
  useApi, notifySuccess, notifyError, formatDate, formatMoney, yearOptions, currentYear,
} from "../../components/hrms";
import { essApi, leaveApi, lookupsApi } from "../../services/hrmsApi";
import { useEssApi, NotLinked, BalanceCard } from "./essShared";
import { ApplyLeaveModal, EncashmentModal, typesForGender, canCancel } from "./LeaveModals";

const dateRange = (r) => {
  const from = formatDate(r.fromDate);
  const same = String(r.fromDate).slice(0, 10) === String(r.toDate).slice(0, 10);
  return same ? from : `${from} – ${formatDate(r.toDate)}`;
};

export default function MyLeave() {
  const [year, setYear] = useState(currentYear());
  const [applyOpen, setApplyOpen] = useState(false);
  const [encashOpen, setEncashOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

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
    { key: "dates", header: "Dates", render: (r) => <>{dateRange(r)}{r.isHalfDay && <span className="hx-sub">Half day</span>}</> },
    { key: "days", header: "Days", align: "right" },
    { key: "reason", header: "Reason", render: (r) => <span style={{ whiteSpace: "pre-wrap" }}>{r.reason || "—"}</span> },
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
    <Page
      eyebrow="My Workspace"
      title="My Leave"
      subtitle="Your balances, leave requests and encashments."
      actions={
        <>
          <Button variant="ghost" icon={Banknote} disabled={encashableTypes.length === 0} onClick={() => setEncashOpen(true)}>
            Request encashment
          </Button>
          <Button icon={Plus} disabled={masters.loading} onClick={() => setApplyOpen(true)}>Apply leave</Button>
        </>
      }
    >
      <Toolbar>
        <Field label="Year">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions(3, 1)} />
        </Field>
      </Toolbar>

      <Card title={`Balances · ${year}`}>
        {balances.loading && !balances.data ? (
          <Spinner />
        ) : balanceList.length === 0 ? (
          <Empty>No leave balances allocated for {year}.</Empty>
        ) : (
          <div className="hx-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}>
            {balanceList.map((b) => <BalanceCard key={b.leaveTypeId} balance={b} />)}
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
      <EncashmentModal
        open={encashOpen}
        onClose={() => setEncashOpen(false)}
        leaveTypes={encashableTypes}
        onSaved={() => { encashments.reload(); balances.reload(); }}
      />
      <ConfirmModal
        open={!!cancelTarget}
        title="Cancel leave request?"
        message={cancelTarget && `${cancelTarget.leaveTypeName}, ${dateRange(cancelTarget)} (${cancelTarget.days} day(s)).`}
        confirmLabel="Cancel request"
        variant="danger"
        onConfirm={doCancel}
        onClose={() => setCancelTarget(null)}
      />
    </Page>
  );
}

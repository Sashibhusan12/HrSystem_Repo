import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Check, X } from "lucide-react";
import { essApi, leaveApi } from "../../services/hrmsApi";
import {
  Badge, Button, ConfirmModal, Spinner, formatDate, formatNumber, formatTime, notifyError, notifySuccess, useApi,
} from "../../components/hrms";
import { StackedStatusBar } from "../hr/dashboard/Charts";
import { HolidayList, NotLinked, PunchCard, useEssApi } from "../ess/essShared";
import { attendanceSegments, DashHero, Figure, firstNameOf, greeting, Lines, Panel } from "../../components/dashboard/kit";

const STATUS_KEY = { Present: "present", Late: "late", HalfDay: "halfDay", Leave: "onLeave", Absent: "absent", NotMarked: "notMarked" };

const dates = (r) => {
  const from = formatDate(r.fromDate);
  const to = formatDate(r.toDate);
  return from === to ? from : `${from} – ${to}`;
};
const days = (n) => `${formatNumber(n)} ${Number(n) === 1 ? "day" : "days"}`;

const dayNote = (p) => {
  if (p.status === "Leave") return p.leaveTypeName || "";
  if (p.checkOut) return `${formatTime(p.checkIn)} – ${formatTime(p.checkOut)}`;
  return p.checkIn ? `In at ${formatTime(p.checkIn)}` : "";
};

/** Manager: who is in, who needs an answer, who is away next. */
export default function ManagerDashboard() {
  const mine = useEssApi(() => essApi.dashboard(), []);
  const { data: t, loading, error, reload } = useApi(() => essApi.team(), [], { silent: true });
  const [action, setAction] = useState(null); // { kind: "approve" | "reject", request }

  if (mine.notLinked) return <NotLinked />;
  if (mine.loading && !mine.data) return <Spinner />;

  const me = mine.data?.employee || {};
  const team = t?.team || [];
  const pending = t?.pending || [];
  const upcoming = t?.upcomingLeave || [];
  const today = {};
  team.forEach((p) => {
    const k = STATUS_KEY[p.status];
    if (k) today[k] = (today[k] || 0) + 1;
  });
  const inToday = (today.present || 0) + (today.late || 0) + (today.halfDay || 0);
  const workingDay = Object.keys(today).length > 0;
  const first = loading && !t;
  const figure = (v) => (t ? formatNumber(v) : "—");
  const failed = error && !t
    ? <p className="dash-empty">Your team didn't load. <button type="button" className="dash-retry" onClick={reload}>Try again</button></p>
    : null;

  const decide = async (remarks) => {
    const { kind, request } = action;
    try {
      await leaveApi[kind](request.leaveRequestId, remarks);
      notifySuccess(kind === "approve" ? "Leave approved." : "Leave rejected.");
      setAction(null);
      reload();
    } catch (err) {
      notifyError(err, `Could not ${kind} the request.`);
    }
  };

  return (
    <div className="sa-page dash">
      <DashHero
        title={`${greeting()}${me.fullName ? `, ${firstNameOf(me.fullName)}` : ""}`}
        subtitle={[me.designationName, me.departmentName].filter(Boolean).join(", ")}
        actions={(
          <>
            <Link to="/app/ess/dashboard" className="dash-btn dash-btn--quiet">My own page</Link>
            <Link to="/app/ess/approvals" className="dash-btn">Team approvals</Link>
          </>
        )}
      >
        <Figure loading={first} label="My team" value={figure(team.length)} hint="direct reports" />
        <Figure loading={first} label="In today" value={figure(inToday)} hint={`${figure(today.late || 0)} late`} />
        <Figure loading={first} label="On leave today" value={figure(today.onLeave || 0)} hint={`${figure(upcoming.length)} coming up`} />
        <Figure loading={first} label="Waiting for you" value={figure(t?.pendingTotal)} hint="leave requests" />
      </DashHero>

      <div className="dash-grid">
        <Panel title="Leave requests to answer" action={<Link to="/app/ess/approvals" className="dash-link">View all</Link>}>
          {failed || (first ? <Lines /> : pending.length ? (
            <ul className="dash-rows">
              {pending.map((r) => (
                <li key={r.leaveRequestId}>
                  <div className="dash-row-main">
                    <strong>{r.fullName}</strong>
                    <span>{r.leaveTypeName}, {dates(r)}, {r.isHalfDay ? "half day" : days(r.days)}{r.reason ? `: ${r.reason}` : ""}</span>
                  </div>
                  <div className="dash-row-side">
                    <Button size="sm" variant="success" icon={Check} aria-label={`Approve leave for ${r.fullName}`} onClick={() => setAction({ kind: "approve", request: r })}>Approve</Button>
                    <Button size="sm" variant="danger" icon={X} aria-label={`Reject leave for ${r.fullName}`} onClick={() => setAction({ kind: "reject", request: r })}>Reject</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="dash-empty">No one is waiting for an answer.</p>)}
        </Panel>

        <PunchCard today={mine.data?.today} loading={mine.loading} onChanged={mine.reload} />

        <Panel title="My team today">
          {failed || (first ? <Lines rows={4} /> : team.length ? (
            <>
              {workingDay && <div className="dash-team-bar"><StackedStatusBar segments={attendanceSegments(today)} /></div>}
              <ul className="dash-rows">
                {team.map((p) => (
                  <li key={p.employeeId}>
                    <div className="dash-row-main">
                      <strong>{p.fullName}</strong>
                      <span>{p.designationName || p.employeeCode}</span>
                    </div>
                    <div className="dash-row-side">{dayNote(p)}<Badge status={p.status} /></div>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="dash-empty">No one reports to you yet. HR sets the reporting manager in Employee Master.</p>)}
        </Panel>

        <div className="dash">
          <Panel title="Team leave coming up">
            {failed || (first ? <Lines /> : upcoming.length ? (
              <ul className="dash-rows">
                {upcoming.map((r) => (
                  <li key={r.leaveRequestId}>
                    <div className="dash-row-main"><strong>{r.fullName}</strong><span>{r.leaveTypeName}, {dates(r)}</span></div>
                  </li>
                ))}
              </ul>
            ) : <p className="dash-empty">No approved leave in the next 30 days.</p>)}
          </Panel>
          <Panel title="Upcoming holidays"><HolidayList holidays={mine.data?.upcomingHolidays} /></Panel>
        </div>
      </div>

      <ConfirmModal
        open={!!action}
        title={action?.kind === "reject" ? "Reject leave" : "Approve leave"}
        message={action && `${action.request.fullName}: ${action.request.leaveTypeName}, ${dates(action.request)}`}
        confirmLabel={action?.kind === "reject" ? "Reject" : "Approve"}
        variant={action?.kind === "reject" ? "danger" : "success"}
        withRemarks
        onConfirm={decide}
        onClose={() => setAction(null)}
      />
    </div>
  );
}

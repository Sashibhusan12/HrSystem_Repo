import React from "react";
import { Link } from "react-router-dom";
import {
  Page, Card, Grid, Badge, Spinner, Empty,
  formatMoney, formatNumber, monthName, isHrRole,
} from "../../components/hrms";
import { essApi } from "../../services/hrmsApi";
import { useEssApi, NotLinked, PunchCard, BalanceCard, HolidayList, CardLink } from "./essShared";
import TeamHighlights from "../announcements/TeamHighlights";
import { Figure, firstNameOf } from "../../components/dashboard/kit";
import usePhoto, { initialsOf } from "./profile/usePhoto";
import {
  useCompanyClock, greetingFor, hhmm, pad2, dayLabel,
  TodayTile, WeekTile, HolidayTile, PendingTile,
} from "./profile/essHome";
import "./ess.css";
import "./profile/essHome.css";

const LONG_DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LONG_MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function EssDashboard() {
  const { data, loading, notLinked, reload } = useEssApi(() => essApi.dashboard(), []);
  const now = useCompanyClock(data?.today?.serverNow);
  const photoSrc = usePhoto(data?.photoUrl, data?.photoFromApi);

  if (notLinked) return <NotLinked />;
  if (loading && !data) return <Page eyebrow="My Workspace" title="Dashboard"><Spinner /></Page>;
  if (!data) return <Page eyebrow="My Workspace" title="Dashboard"><Empty>Could not load your dashboard.</Empty></Page>;

  const emp = data.employee || {};
  const firstName = firstNameOf(emp.fullName);
  const showTeam = data.isManager || isHrRole();
  const balances = data.balances || [];
  const recent = data.recentRequests || [];
  const available = balances.reduce((s, b) => s + (Number(b.available) || 0), 0);
  const today = data.today || {};
  const clock = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

  return (
    <div className="hx-page">
      <section className="eh-hero">
        <div className="eh-hero-top">
          <div className="eh-who">
            <div className="eh-avatar">
              {photoSrc ? <img src={photoSrc} alt="" /> : <span aria-hidden="true">{initialsOf(emp.fullName)}</span>}
            </div>
            <div className="eh-who-text">
              <div className="eh-greet">{greetingFor(now.getHours())}</div>
              <h1 className="eh-name">{emp.fullName || firstName || "Welcome"}</h1>
              <div className="eh-role">
                {[emp.designationName, emp.departmentName].filter(Boolean).join(", ")}
                {emp.employeeCode && <span className="eh-code">{emp.employeeCode}</span>}
              </div>
            </div>
          </div>
          <div className="eh-clock">
            <div className="eh-time">
              <span className="eh-sr">Company time </span>{clock}<span className="eh-secs" aria-hidden="true">:{pad2(now.getSeconds())}</span>
            </div>
            <div className="eh-date">{LONG_DAY[now.getDay()]}, {now.getDate()} {LONG_MONTH[now.getMonth()]} · company time</div>
            {today.shiftName && (
              <div className="eh-shift">{today.shiftName} {hhmm(today.shiftStart)}–{hhmm(today.shiftEnd)}</div>
            )}
          </div>
        </div>

        <div className="eh-hero-actions">
          <Link to="/app/ess/payslips" className="dash-btn dash-btn--quiet">My payslips</Link>
          <Link to="/app/ess/leave" className="dash-btn">Apply for leave</Link>
        </div>

        <dl className="dash-figures">
          <Figure label="Leave available" value={formatNumber(available)} hint="days, all types" />
          <Figure label="Waiting for approval" value={data.pendingRequests ?? 0} hint="leave requests" />
          <Figure
            label="Last net pay"
            value={data.lastPayslip ? formatMoney(data.lastPayslip.net).replace(/\.00$/, "") : "—"}
            hint={data.lastPayslip ? `${monthName(data.lastPayslip.month)} ${data.lastPayslip.year}` : "No payslip yet"}
          />
          {showTeam && (
            <Figure label="Team approvals" value={data.teamPending ?? 0} hint={<Link to="/app/ess/approvals">Review requests</Link>} />
          )}
        </dl>
      </section>

      <div className="eh-tiles">
        <TodayTile today={data.today} now={now} />
        <WeekTile minutes={data.hoursThisWeek} weekFrom={data.weekFrom} weekTo={data.weekTo} today={data.today} />
        <HolidayTile holiday={data.nextHoliday} />
        <PendingTile leave={data.pendingRequests} corrections={data.pendingCorrections} />
      </div>

      <div className="hx-grid ess-split">
        <PunchCard today={data.today} loading={loading} onChanged={reload} />

        <Card title="Leave balances" actions={<CardLink to="/app/ess/leave">Apply leave</CardLink>}>
          {balances.length === 0 ? (
            <Empty>No leave balances for this year yet.</Empty>
          ) : (
            <div className="hx-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))" }}>
              {balances.map((b) => <BalanceCard key={b.leaveTypeId} balance={b} />)}
            </div>
          )}
        </Card>
      </div>

      <Grid cols={2}>
        <Card title="Recent requests" actions={<CardLink to="/app/ess/leave">View all</CardLink>}>
          {recent.length === 0 ? (
            <div className="hx-muted" style={{ fontSize: ".85rem" }}>No leave requests yet.</div>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: ".6rem" }}>
              {recent.map((r) => (
                <li key={r.leaveRequestId} className="hx-row" style={{ justifyContent: "space-between", fontSize: ".85rem" }}>
                  <span>
                    {r.leaveTypeName}
                    <span className="hx-sub">{dayLabel(r.fromDate)}{r.toDate !== r.fromDate && ` – ${dayLabel(r.toDate)}`} · {r.days}d</span>
                  </span>
                  <Badge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Last payslip" actions={<CardLink to="/app/ess/payslips">All payslips</CardLink>}>
          {data.lastPayslip ? (
            <div style={{ display: "flex", flexDirection: "column", gap: ".6rem" }}>
              <div className="hx-muted" style={{ fontSize: ".82rem" }}>
                {monthName(data.lastPayslip.month)} {data.lastPayslip.year}
              </div>
              <div className="hx-stat-value">{formatMoney(data.lastPayslip.net)}</div>
              <dl className="hx-kv">
                <dt>Gross</dt><dd>{formatMoney(data.lastPayslip.gross)}</dd>
                <dt>Deductions</dt><dd>{formatMoney(data.lastPayslip.totalDeductions)}</dd>
              </dl>
              <CardLink to={`/app/payroll/payslips/${data.lastPayslip.payslipId}`}>View payslip</CardLink>
            </div>
          ) : (
            <div className="hx-muted" style={{ fontSize: ".85rem" }}>Payslips appear here once payroll is locked.</div>
          )}
        </Card>

        <Card title="Upcoming holidays" actions={<CardLink to="/app/ess/holidays">All holidays</CardLink>}>
          <HolidayList holidays={data.upcomingHolidays} />
        </Card>

        <TeamHighlights />
      </Grid>
    </div>
  );
}

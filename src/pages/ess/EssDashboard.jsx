import React from "react";
import { Link } from "react-router-dom";
import {
  Page, Card, Grid, Badge, Spinner, Empty,
  formatDate, formatMoney, formatNumber, monthName, isHrRole,
} from "../../components/hrms";
import { essApi } from "../../services/hrmsApi";
import { useEssApi, NotLinked, PunchCard, BalanceCard, HolidayList, CardLink } from "./essShared";
import TeamHighlights from "../announcements/TeamHighlights";
import { DashHero, Figure, firstNameOf, greeting } from "../../components/dashboard/kit";
import "./ess.css";

export default function EssDashboard() {
  const { data, loading, notLinked, reload } = useEssApi(() => essApi.dashboard(), []);

  if (notLinked) return <NotLinked />;
  if (loading && !data) return <Page eyebrow="My Workspace" title="Dashboard"><Spinner /></Page>;
  if (!data) return <Page eyebrow="My Workspace" title="Dashboard"><Empty>Could not load your dashboard.</Empty></Page>;

  const emp = data.employee || {};
  const firstName = firstNameOf(emp.fullName);
  const showTeam = data.isManager || isHrRole();
  const balances = data.balances || [];
  const recent = data.recentRequests || [];
  const available = balances.reduce((s, b) => s + (Number(b.available) || 0), 0);

  return (
    <div className="hx-page">
      <DashHero
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        subtitle={[emp.designationName, emp.departmentName].filter(Boolean).join(", ")}
        actions={(
          <>
            <Link to="/app/ess/payslips" className="dash-btn dash-btn--quiet">My payslips</Link>
            <Link to="/app/ess/leave" className="dash-btn">Apply for leave</Link>
          </>
        )}
      >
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
      </DashHero>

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
                    <span className="hx-sub">{formatDate(r.fromDate)}{r.toDate !== r.fromDate && ` – ${formatDate(r.toDate)}`} · {r.days}d</span>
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

        <Card title="Upcoming holidays">
          <HolidayList holidays={data.upcomingHolidays} />
        </Card>

        <TeamHighlights />
      </Grid>
    </div>
  );
}

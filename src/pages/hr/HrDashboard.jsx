import React from "react";
import { Link } from "react-router-dom";
import {
  Users, UserPlus, UserCheck, UserX, CalendarClock, ClipboardList, Wallet, Clock, Play, IdCard, RefreshCw, HelpCircle,
} from "lucide-react";
import { dashboardApi } from "../../services/hrmsApi";
import { Page, Card, Grid, StatCard, Button, Spinner, Empty, useApi, formatDate } from "../../components/hrms";
import { HBarList, StackedStatusBar, PayrollTrend } from "./dashboard/Charts";

const linkStyle = { textDecoration: "none", color: "inherit", display: "block" };

const SimpleList = ({ items, render, empty }) =>
  items?.length ? (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((item, i) => (
        <li
          key={i}
          className="hx-row"
          style={{ justifyContent: "space-between", padding: ".5rem 0", borderBottom: i < items.length - 1 ? "1px solid var(--navy-border)" : "none", fontSize: ".85rem" }}
        >
          {render(item)}
        </li>
      ))}
    </ul>
  ) : (
    <Empty>{empty}</Empty>
  );

export default function HrDashboard() {
  const { data, loading, reload } = useApi(() => dashboardApi.hrSummary(), []);

  if (loading && !data) return <Page eyebrow="Overview" title="HR Dashboard"><Spinner /></Page>;

  const d = data || {};
  const hc = d.headcount || {};
  const today = d.today || {};

  const segments = [
    { key: "present", label: "Present", value: today.present || 0, color: "var(--c-green)" },
    { key: "late", label: "Late", value: today.late || 0, color: "var(--c-saffron)" },
    { key: "halfDay", label: "Half day", value: today.halfDay || 0, color: "var(--c-orange)" },
    { key: "onLeave", label: "On leave", value: today.onLeave || 0, color: "var(--c-sky)" },
    { key: "absent", label: "Absent", value: today.absent || 0, color: "var(--c-rose)" },
    { key: "notMarked", label: "Not marked", value: today.notMarked || 0, color: "var(--c-ink-3)" },
  ];

  return (
    <Page
      eyebrow="Overview"
      title="HR Dashboard"
      subtitle={`Today, ${formatDate(today.date || new Date())}`}
      actions={
        <>
          <Link to="/app/attendance/daily" className="hx-btn hx-btn-ghost"><Clock size={15} /> Daily attendance</Link>
          <Link to="/app/payroll/runs" className="hx-btn hx-btn-ghost"><Play size={15} /> Run payroll</Link>
          <Link to="/app/EmployeeMaster" className="hx-btn hx-btn-ghost"><IdCard size={15} /> Employees</Link>
          <Button variant="ghost" icon={RefreshCw} onClick={reload} loading={loading}>Refresh</Button>
        </>
      }
    >
      <Grid cols={4}>
        <StatCard icon={Users} label="Active employees" value={hc.active ?? 0} hint={`${hc.total ?? 0} on record`} />
        <StatCard icon={UserPlus} label="Joined this month" value={hc.newThisMonth ?? 0} hint={`${hc.exitsThisMonth ?? 0} exits this month`} />
        <Link to="/app/leave/requests" style={linkStyle}>
          <StatCard icon={ClipboardList} label="Pending leave approvals" value={d.pendingLeaveRequests ?? 0} hint="Review requests" color="var(--c-saffron)" />
        </Link>
        <Link to="/app/leave/encashment" style={linkStyle}>
          <StatCard icon={Wallet} label="Pending encashments" value={d.pendingEncashments ?? 0} hint="Review encashments" color="var(--c-saffron)" />
        </Link>
      </Grid>

      <Grid cols={4}>
        <StatCard icon={UserCheck} label="Present today" value={(today.present || 0) + (today.late || 0) + (today.halfDay || 0)} hint={`${today.late || 0} late · ${today.halfDay || 0} half day`} color="var(--c-green)" />
        <StatCard icon={CalendarClock} label="On leave today" value={today.onLeave ?? 0} color="var(--c-sky)" />
        <StatCard icon={UserX} label="Absent today" value={today.absent ?? 0} color="var(--c-rose)" />
        <StatCard icon={HelpCircle} label="Not marked" value={today.notMarked ?? 0} hint="No attendance recorded yet" color="var(--c-ink-3)" />
      </Grid>

      <Card title="Today's attendance" actions={<Link to="/app/attendance/daily" className="hx-btn hx-btn-ghost hx-btn-sm">Open</Link>}>
        <StackedStatusBar segments={segments} />
      </Card>

      <Grid cols={2}>
        <Card title="Net payroll — last runs" actions={<Link to="/app/payroll/runs" className="hx-btn hx-btn-ghost hx-btn-sm">Payroll</Link>}>
          <PayrollTrend points={d.payrollTrend} />
        </Card>
        <Card title="Headcount by department">
          <HBarList
            items={(d.departmentHeadcount || []).map((x) => ({ label: x.departmentName || "Unassigned", value: x.count }))}
            empty="Assign departments in Employee Master to see this."
          />
        </Card>
      </Grid>

      <Grid cols={4}>
        <Card title="Gender split">
          <HBarList items={(d.genderSplit || []).map((x) => ({ label: x.gender || "Not specified", value: x.count }))} />
        </Card>
        <Card title="Upcoming holidays">
          <SimpleList
            items={d.upcomingHolidays}
            empty="No upcoming holidays."
            render={(h) => (<><span>{h.holidayName}</span><span className="hx-muted">{formatDate(h.holidayDate)}</span></>)}
          />
        </Card>
        <Card title="Birthdays (30 days)">
          <SimpleList
            items={d.upcomingBirthdays}
            empty="No birthdays coming up."
            render={(b) => (<><span>{b.fullName}</span><span className="hx-muted">{formatDate(b.date)}</span></>)}
          />
        </Card>
        <Card title="Recent joiners">
          <SimpleList
            items={d.recentJoiners}
            empty="No recent joiners."
            render={(j) => (
              <>
                <span>{j.fullName}<span className="hx-sub">{j.departmentName || "—"}</span></span>
                <span className="hx-muted">{formatDate(j.joiningDate)}</span>
              </>
            )}
          />
        </Card>
      </Grid>
    </Page>
  );
}

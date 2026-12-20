import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Plus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { dashboardApi, lookupsApi } from "../../services/hrmsApi";
import { useApi, formatNumber } from "../../components/hrms";
import { HBarList, PayrollTrend, StackedStatusBar } from "../hr/dashboard/Charts";
import { useAiTools } from "../ai/shared";
import MonthlySummary from "../ai/MonthlySummary";
import TeamHighlights from "../announcements/TeamHighlights";
import { attendanceSegments, DashHero, Figure, firstNameOf, greeting, Lines, Panel } from "../../components/dashboard/kit";

/** Company admin: is the company set up, who is in today, what needs a decision. */
export default function AdminDashboard() {
  const { user, getTenants, getUsers, getCompanyProfile } = useAuth();
  const { data: hr, loading } = useApi(() => dashboardApi.hrSummary(), []);
  const { data: account, loading: accountLoading } = useApi(async () => {
    const [masters, tenants, users, profile] = await Promise.all([
      lookupsApi.masters(), getTenants(), getUsers({ pageSize: 1 }), getCompanyProfile(),
    ]);
    return {
      masters,
      tenant: tenants.success ? tenants.data?.[0] : null, // the API returns only the caller's company
      logins: users.success ? users.paging.totalRecords : null,
      hasProfile: profile.success,
    };
  }, []);

  const aiTools = useAiTools();
  const today = hr?.today || {};
  const head = hr?.headcount || {};
  const inToday = (today.present || 0) + (today.late || 0) + (today.halfDay || 0);
  const leave = hr?.pendingLeaveRequests ?? 0;
  const encash = hr?.pendingEncashments ?? 0;
  const tenant = account?.tenant;
  const m = account?.masters || {};
  const figure = (v) => (hr ? formatNumber(v) : "—");

  const steps = account && hr ? [
    { label: "Company profile", to: "/app/CompanyProfile", count: account.hasProfile ? 1 : 0, plain: true },
    { label: "Branches", to: "/app/BranchManagement", count: m.branches?.length },
    { label: "Departments", to: "/app/DepartmentManagement", count: m.departments?.length },
    { label: "Designations", to: "/app/DesignationManagement", count: m.designations?.length },
    { label: "Shifts", to: "/app/ShiftManagement", count: m.shifts?.length },
    { label: "Leave types", to: "/app/Leavetypes", count: m.leaveTypes?.length },
    { label: "Employees", to: "/app/EmployeeMaster", count: head.total },
  ] : [];
  const done = steps.filter((s) => s.count > 0).length;

  return (
    <div className="sa-page dash">
      <DashHero
        title={`${greeting()}, ${firstNameOf(user?.name || user?.username) || "Admin"}`}
        subtitle={`Here is how ${tenant?.displayName || tenant?.companyName || "your company"} is doing today.`}
        actions={(
          <>
            <Link to="/app/announcements" className="dash-btn dash-btn--quiet">Post announcement</Link>
            <Link to="/app/EmployeeMaster" className="dash-btn"><Plus size={16} aria-hidden="true" /> Add employee</Link>
          </>
        )}
      >
        <Figure loading={loading} label="Active employees" value={figure(head.active)} hint={`${figure(head.newThisMonth)} joined this month`} />
        <Figure loading={loading} label="In today" value={figure(inToday)} hint={`${figure(today.onLeave)} on leave`} />
        <Figure loading={loading} label="Waiting for approval" value={figure(leave + encash)} hint="leave and encashment" />
        <Figure
          loading={accountLoading}
          label="Logins"
          value={account?.logins == null ? "—" : formatNumber(account.logins)}
          hint={tenant?.maxUsers ? `of ${formatNumber(tenant.maxUsers)} allowed` : "in your company"}
        />
      </DashHero>

      <div className="dash-grid">
        {steps.length > 0 && done < steps.length && (
          <Panel
            title="Finish setting up your company"
            className="dash-wide"
            action={<span className="dash-plan-count">{done} of {steps.length} done</span>}
          >
            <ul className="dash-setup">
              {steps.map((s) => {
                const ok = s.count > 0;
                const Icon = ok ? CheckCircle2 : Circle;
                return (
                  <li key={s.label} className={ok ? "is-done" : ""}>
                    <Link to={s.to}>
                      <Icon size={18} aria-hidden="true" />
                      <span>{s.label}</span>
                      <small>{!ok ? "To do" : s.plain ? "Done" : `${formatNumber(s.count)} added`}</small>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}

        {aiTools && <Panel title="Monthly summary" className="dash-wide"><MonthlySummary /></Panel>}

        <Panel title="Attendance today" action={<Link to="/app/attendance/daily" className="dash-link">Open</Link>}>
          {loading ? <Lines rows={2} /> : <StackedStatusBar segments={attendanceSegments(today)} />}
        </Panel>

        <Panel title="Waiting for a decision">
          {loading ? <Lines rows={2} /> : (
            <ul className="dash-rows">
              {[["Leave requests", leave, "/app/leave/requests"], ["Leave encashments", encash, "/app/leave/encashment"]].map(([label, count, to]) => (
                <li key={label}>
                  <div className="dash-row-main"><strong>{label}</strong></div>
                  <div className="dash-row-side">
                    <span className="dash-count">{figure(count)}</span>
                    <Link to={to} className="dash-link" aria-label={`Review ${label.toLowerCase()}`}>Review</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Net payroll, last runs" action={<Link to="/app/payroll/runs" className="dash-link">Payroll</Link>}>
          {loading ? <Lines rows={4} /> : hr?.payrollTrend?.length
            ? <PayrollTrend points={hr.payrollTrend} />
            : <p className="dash-empty">No payroll has been run yet. <Link to="/app/payroll/runs">Run payroll</Link> once salary structures are in place.</p>}
        </Panel>

        <Panel title="Employees by department">
          {loading ? <Lines rows={4} /> : hr?.departmentHeadcount?.length
            ? <HBarList items={hr.departmentHeadcount.map((x) => ({ label: x.departmentName, value: x.count }))} />
            : <p className="dash-empty">No employees yet. <Link to="/app/EmployeeMaster">Add your first employee</Link>.</p>}
        </Panel>

        <div className="dash-wide"><TeamHighlights /></div>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlertCircle, Building2, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { DashHero, Figure, firstNameOf, greeting, Lines, Panel } from "../../components/dashboard/kit";

const COMPANIES_PATH = "/app/superadmin/tenants/create";
const PLANS_PATH = "/app/plans";
const MONTHS_SHOWN = 12;
const COMPANIES_SHOWN = 6;

// ── helpers ──────────────────────────────────────────────────────────────

const num = (n) => (Number(n) || 0).toLocaleString("en-IN");
const plural = (n, one, many) => `${num(n)} ${Number(n) === 1 ? one : many}`;

// The API sends UTC date-times without a "Z"; without it the browser would
// read them as local time and be off by the time-zone offset.
function toDate(value) {
  if (!value) return null;
  const d = new Date(/Z$|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const shortDate = (value) =>
  toDate(value)?.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) ?? "—";

function timeAgo(value) {
  const then = toDate(value);
  if (!then) return "";
  const mins = Math.floor((Date.now() - then.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${plural(mins, "minute", "minutes")} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${plural(hours, "hour", "hours")} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  return days < 30 ? `${days} days ago` : shortDate(value);
}

/** New companies per month for the last MONTHS_SHOWN months, oldest first. */
function signupsByMonth(tenants) {
  const now = new Date();
  const months = Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS_SHOWN - 1 - i), 1);
    return {
      id: `${d.getFullYear()}-${d.getMonth()}`,
      short: d.toLocaleDateString("en-IN", { month: "short" }),
      long: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
      count: 0,
    };
  });
  const index = new Map(months.map((m) => [m.id, m]));
  tenants.forEach((t) => {
    const d = toDate(t.createdOn);
    const month = d && index.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (month) month.count += 1;
  });
  return months;
}

/** Every plan on offer, plus any plan name still used by a company. */
function planUsage(plans, breakdown) {
  const key = (s) => (s || "").trim().toLowerCase();
  const used = new Map((breakdown || []).map((b) => [key(b.planType), b]));
  const rows = (plans || []).map((p) => {
    const match = used.get(key(p.planName));
    used.delete(key(p.planName));
    return { name: p.planName, price: p.price, count: match?.count ?? 0 };
  });
  used.forEach((b) => rows.push({ name: b.planType || "No plan", price: null, count: b.count }));
  return rows.sort((a, b) => b.count - a.count);
}

const companyStatus = (t) =>
  !t.isActive ? { label: "Inactive", tone: "off" } : t.isTrial ? { label: "Trial", tone: "trial" } : { label: "Active", tone: "on" };

// ── pieces ───────────────────────────────────────────────────────────────

/** One bar per month; the count shows on the latest month and on hover or focus. */
const SignupsChart = ({ months }) => {
  const max = Math.max(...months.map((m) => m.count), 1);
  return (
    <ol className="dash-chart" aria-label="New companies per month">
      {months.map((m, i) => (
        <li
          key={m.id}
          tabIndex={0}
          aria-label={`${m.long}: ${plural(m.count, "new company", "new companies")}`}
          className={i === months.length - 1 ? "is-current" : ""}
        >
          <span className="dash-chart-plot">
            <span className="dash-chart-value">{num(m.count)}</span>
            <span className="dash-chart-bar" style={{ height: m.count ? `${Math.max(4, (m.count / max) * 100)}%` : 0 }} />
          </span>
          <span className="dash-chart-month">{m.short}</span>
        </li>
      ))}
    </ol>
  );
};

const PlanList = ({ rows, total }) => (
  <ul className="dash-plans">
    {rows.map((p) => (
      <li key={p.name}>
        <div className="dash-plan-row">
          <span className="dash-plan-name">{p.name}</span>
          <span className="dash-plan-count">{plural(p.count, "company", "companies")}</span>
        </div>
        <span className="dash-track" aria-hidden="true">
          <span style={{ width: `${total ? (p.count / total) * 100 : 0}%` }} />
        </span>
        {p.price != null && <span className="dash-plan-price">₹{num(p.price)}</span>}
      </li>
    ))}
  </ul>
);

const CompanyTable = ({ tenants }) => (
  <div className="dash-table-wrap">
    <table className="dash-table">
      <thead>
        <tr><th>Company</th><th>Plan</th><th className="is-num">User limit</th><th>Status</th><th>Joined</th></tr>
      </thead>
      <tbody>
        {tenants.map((t) => {
          const s = companyStatus(t);
          return (
            <tr key={t.tenantId}>
              <td>
                <span className="dash-company">{t.companyName}</span>
                <span className="dash-company-mail">{t.companyEmail}</span>
              </td>
              <td>{t.planType || "—"}</td>
              <td className="is-num">{t.maxUsers ? num(t.maxUsers) : "—"}</td>
              <td><span className={`dash-status dash-status--${s.tone}`}>{s.label}</span></td>
              <td className="dash-nowrap">{shortDate(t.createdOn)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const ACTIVITY_TEXT = { "new tenant created": "New company added" };

const ActivityList = ({ items }) => (
  <ul className="dash-activity">
    {items.map((a, i) => {
      const text = a.description || "";
      const Icon = /tenant/i.test(text) ? Building2 : /permission|admin/i.test(text) ? ShieldCheck : Activity;
      return (
        <li key={`${a.title}-${a.createdOn}-${i}`}>
          <span className="sa-tone sa-tone--jade"><Icon size={16} aria-hidden="true" /></span>
          <div>
            <p>{a.title || text}</p>
            <span>{a.title && text ? `${ACTIVITY_TEXT[text.toLowerCase()] || text}, ` : ""}{timeAgo(a.createdOn).toLowerCase()}</span>
          </div>
        </li>
      );
    })}
  </ul>
);

// ── page ─────────────────────────────────────────────────────────────────

export default function SuperAdminDashboard() {
  const { user, getDashboard, getTenants, getPlans } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [d, t, p] = await Promise.all([getDashboard(), getTenants(), getPlans()]);
    if (d.success) setDashboard(d.data);
    if (t.success) setTenants((t.data || []).filter((x) => !x.isDeleted));
    if (p.success) setPlans(p.data || []);
    const failed = [d, t, p].find((r) => !r.success);
    if (failed) setError(failed.message || "Some dashboard data didn't load.");
    setLoading(false);
    // The context functions are recreated on every render; loading once is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);

  const months = useMemo(() => signupsByMonth(tenants), [tenants]);
  const newest = useMemo(
    () => [...tenants].sort((a, b) => (toDate(b.createdOn) || 0) - (toDate(a.createdOn) || 0)).slice(0, COMPANIES_SHOWN),
    [tenants]
  );
  const planRows = useMemo(() => planUsage(plans, dashboard?.planBreakdown), [plans, dashboard]);

  const firstName = firstNameOf(user?.name || user?.username);
  const total = dashboard?.totalTenants ?? 0;
  const trials = tenants.filter((t) => t.isActive && t.isTrial).length;
  const thisMonth = months[months.length - 1].count;
  const lastMonth = months[months.length - 2].count;
  const shown = (v) => (dashboard ? num(v) : "—");

  return (
    <div className="sa-page dash">
      <DashHero
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        subtitle="Here is how your platform is doing today."
        actions={(
          <>
            <Link to={PLANS_PATH} className="dash-btn dash-btn--quiet">Manage plans</Link>
            <Link to={COMPANIES_PATH} className="dash-btn"><Plus size={16} aria-hidden="true" /> Add company</Link>
          </>
        )}
      >
        <Figure loading={loading} label="Companies" value={shown(total)} hint={`${shown(dashboard?.activeTenants)} active`} />
        <Figure loading={loading} label="Users" value={shown(dashboard?.totalUsers)} hint={`${shown(dashboard?.activeUsers)} active`} />
        <Figure loading={loading} label="On trial" value={num(trials)} hint={`of ${plural(tenants.length, "company", "companies")}`} />
        <Figure loading={loading} label="New this month" value={num(thisMonth)} hint={`${num(lastMonth)} last month`} />
      </DashHero>

      {error && (
        <div className="sa-banner-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span className="flex-1 min-w-0 text-sm font-medium">{error}</span>
          <button type="button" onClick={load} className="sa-btn sa-btn--danger sa-btn--sm"><RefreshCw size={13} /> Retry</button>
        </div>
      )}

      <div className="dash-grid">
            <Panel title="New companies by month">
              {loading ? <div className="sa-skel dash-chart-skel" /> : <SignupsChart months={months} />}
            </Panel>

            <Panel title="Plans in use" action={<Link to={PLANS_PATH} className="dash-link">Manage</Link>}>
              {loading ? <Lines /> : planRows.length
                ? <PlanList rows={planRows} total={total} />
                : <p className="dash-empty">No plans yet. <Link to={PLANS_PATH}>Create a plan</Link> so companies can be assigned to it.</p>}
              <p className="dash-note"><Link to="/app/superadmin/subscriptions">See payments and end dates</Link></p>
            </Panel>

            <Panel title="Newest companies" action={<Link to={COMPANIES_PATH} className="dash-link">View all</Link>}>
              {loading ? <Lines rows={4} /> : newest.length
                ? <CompanyTable tenants={newest} />
                : <p className="dash-empty">No companies yet. <Link to={COMPANIES_PATH}>Add your first company</Link> to get started.</p>}
            </Panel>

        <Panel title="Latest activity">
          {loading ? <Lines /> : dashboard?.activities?.length
            ? <ActivityList items={dashboard.activities.slice(0, COMPANIES_SHOWN)} />
            : <p className="dash-empty">Nothing has happened yet. New companies will show up here.</p>}
        </Panel>
      </div>
    </div>
  );
}

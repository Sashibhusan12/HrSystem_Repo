import React, { useState, useEffect } from "react";
import {
  Building2,
  Users,
  DollarSign,
  CreditCard,
  Activity,
  Server,
  ShieldCheck,
  UserPlus,
  TrendingUp,
  Crown,
  Database,
  ArrowUpRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "../../styles/superadmin.css";

// ─────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────

function formatCompact(n) {
  const num = Number(n) || 0;
  if (num >= 1_000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

// FIX: the backend returns CreatedOn as a plain string with no timezone
// designator (e.g. "2026-07-21T07:23:40.503"), but the underlying value
// is UTC. Per the JS Date spec, a date-time string with no "Z"/offset is
// parsed as LOCAL time — so a record created seconds ago in UTC was being
// read as if it happened at that same clock time in IST, landing 5.5
// hours in the "past" and showing "5 hours ago" immediately. Appending
// "Z" when no offset is present forces correct UTC parsing.
function toUtcDate(dateString) {
  const hasTimezone = /Z$|[+-]\d{2}:?\d{2}$/.test(dateString);
  return new Date(hasTimezone ? dateString : `${dateString}Z`);
}

function timeAgo(dateString) {
  if (!dateString) return "";
  const then = toUtcDate(dateString).getTime();
  if (Number.isNaN(then)) return "";
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return toUtcDate(dateString).toLocaleDateString();
}

// Icon/color assigned by keyword match against the activity's Description,
// since the API only returns freeform text, not a type/category field.
function activityVisual(description = "") {
  const d = description.toLowerCase();
  if (d.includes("tenant")) return { icon: UserPlus, bg: "sa-tone--jade", fg: "" };
  if (d.includes("permission") || d.includes("admin")) return { icon: ShieldCheck, bg: "sa-tone--green", fg: "" };
  if (d.includes("backup") || d.includes("server")) return { icon: Server, bg: "sa-tone--sky", fg: "" };
  return { icon: Activity, bg: "sa-tone--neutral", fg: "" };
}

// ─────────────────────────────────────────────────────────────────────────
// Presentational pieces
// ─────────────────────────────────────────────────────────────────────────

const StatCard = ({ title, value, icon: Icon, color, growth }) => (
  <div className={`sa-card sa-stat ${color || ""}`}>
    <div className="sa-stat-top">
      <span className="sa-stat-label">{title}</span>
      <Icon size={16} className="sa-stat-icon" aria-hidden="true" />
    </div>

    <h2 className="sa-stat-value">{value}</h2>

    {growth != null && (
      <span className="sa-stat-hint sa-stat-hint--up">
        <TrendingUp size={13} />
        {growth}
      </span>
    )}
  </div>
);

const StatCardSkeleton = () => (
  <div className="sa-card sa-stat">
    <div className="sa-stat-top">
      <div className="sa-skel h-3 w-24" />
      <div className="sa-skel h-4 w-4" />
    </div>
    <div className="sa-skel mt-2 h-8 w-20" />
    <div className="sa-skel mt-1 h-3 w-14" />
  </div>
);

const ActivityCard = ({ activities, loading }) => (
  <div className="sa-card p-5 sm:p-6">
    <h2 className="sa-card-title mb-4">Latest activity</h2>

    {loading && (
      <div className="space-y-5">
        {[1, 2, 3].map((i) => (
          <div className="flex gap-3" key={i}>
            <div className="sa-skel w-9 h-9 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="sa-skel h-4 w-40 max-w-full" />
              <div className="sa-skel h-3 w-20" />
            </div>
          </div>
        ))}
      </div>
    )}

    {!loading && (!activities || activities.length === 0) && (
      <p className="text-sm sa-muted">No recent activity.</p>
    )}

    {!loading && activities && activities.length > 0 && (
      <div className="sa-activity-list">
        {activities.map((a, i) => {
          const { icon: Icon, bg, fg } = activityVisual(a.description);
          return (
            <div className="flex gap-3 py-3 first:pt-0 last:pb-0" key={i}>
              <div className={`sa-tone ${bg}`}>
                <Icon size={16} className={fg} />
              </div>
              <div className="min-w-0">
                <p className="m-0 text-sm font-medium sa-ink break-words">{a.title || a.description}</p>
                <span className="text-xs sa-faint">{timeAgo(a.createdOn)}</span>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────

export default function SuperAdminDashboard() {
  const { getDashboard } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getDashboard();
      if (result.success) {
        setDashboard(result.data);
      } else {
        setError(result.message || "Failed to load dashboard.");
      }
    } catch (err) {
      setError(err?.message || "Failed to load dashboard.");
    }
    setLoading(false);
  };

  useEffect(() => { loadDashboard(); }, []);

  const growthLabel = dashboard ? `+${dashboard.growthRate}%` : null;

  const cards = dashboard ? [
    {
      title: "Total Tenants",
      value: dashboard.totalTenants?.toLocaleString() ?? "0",
      growth: growthLabel,
      icon: Building2,
      color: "",
    },
    {
      title: "Active Users",
      value: formatCompact(dashboard.activeUsers),
      growth: growthLabel,
      icon: Users,
      color: "",
    },
    {
      title: "Monthly Revenue",
      // FIX: backend returns a hardcoded 0 for monthlyRevenue until the
      // SubscriptionPayments table exists (no payment gateway wired up
      // yet). Showing "₹0" would read as "revenue is actually zero"
      // rather than "not tracked yet" — surface that distinction instead.
      value: "Coming soon",
      growth: null,
      icon: DollarSign,
      color: "",
    },
    {
      title: "Subscriptions",
      value: dashboard.totalSubscriptions?.toLocaleString() ?? "0",
      growth: growthLabel,
      icon: CreditCard,
      color: "",
    },
  ] : [];

  // FIX: dashboard.enterprisePlan/professionalPlan/basicPlan no longer
  // exist — the backend DTO now returns planBreakdown, a list of
  // { planType, count } covering whatever plan values actually exist
  // (Monthly, Quarterly, Yearly, or anything added later), since the
  // Tenants.PlanType column stores billing cadence, not a fixed tier set.
  const topPlan = (() => {
    if (!dashboard?.planBreakdown?.length) return null;
    return dashboard.planBreakdown.reduce(
      (max, p) => (p.count > max.count ? p : max),
      dashboard.planBreakdown[0]
    );
  })();

  return (
    <div className="sa-page space-y-6">

      {/* HEADER */}
      <div className="sa-head">
        <div>
          <h1 className="sa-title">Super admin dashboard</h1>
          <p className="sa-sub">
            Complete control center for your SaaS platform
          </p>
        </div>

        <span className="sa-chip">
          <Crown size={15} />
          Premium Admin
        </span>
      </div>

      {/* ERROR BANNER */}
      {error && (
        <div className="sa-banner-error" role="alert">
          <AlertCircle size={18} />
          <span className="flex-1 min-w-0 text-sm font-medium">{error}</span>
          <button
            onClick={loadDashboard}
            className="sa-btn sa-btn--danger sa-btn--sm"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading
          ? [1, 2, 3, 4].map((i) => <StatCardSkeleton key={i} />)
          : cards.map((x, i) => <StatCard key={i} {...x} />)
        }
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">

        {/* ANALYTICS */}
        <div className="xl:col-span-2 sa-card p-5 sm:p-6">
          <div className="flex justify-between items-center gap-3">
            <h2 className="sa-card-title">Revenue analytics</h2>
            <Activity size={18} className="sa-faint" />
          </div>

          <div className="sa-well mt-5 h-56 sm:h-72 flex items-center justify-center p-4">
            <div className="text-center">
              <TrendingUp size={32} className="mx-auto sa-faint" />
              <p className="mt-3 mb-0 text-sm sa-muted max-w-xs mx-auto">
                {loading
                  ? "Loading revenue data…"
                  : "Revenue tracking coming soon — no payment gateway connected yet"}
              </p>
            </div>
          </div>
        </div>

        <ActivityCard activities={dashboard?.activities} loading={loading} />
      </div>

      {/* BOTTOM CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        <div className="sa-card sa-stat">
          <div className="sa-stat-top">
            <span className="sa-stat-label">Database status</span>
            <Database size={16} className="sa-stat-icon" />
          </div>
          <p className="sa-stat-value">99.99%</p>
          <span className="sa-stat-hint">Healthy performance</span>
        </div>

        <div className="sa-card sa-stat">
          <div className="sa-stat-top">
            <span className="sa-stat-label">Top plan</span>
            <Building2 size={16} className="sa-stat-icon" />
          </div>
          <p className="sa-stat-value">
            {loading ? "…" : topPlan?.planType ?? "—"}
          </p>
          <span className="sa-stat-hint">
            {loading ? "" : `${topPlan?.count ?? 0} Companies`}
          </span>
        </div>

        <div className="sa-card sa-stat">
          <div className="sa-stat-top">
            <span className="sa-stat-label">Growth rate</span>
            <ArrowUpRight size={16} className="sa-stat-icon" />
          </div>
          <p className="sa-stat-value">
            {loading ? "…" : `+${dashboard?.growthRate ?? 0}%`}
          </p>
          <span className="sa-stat-hint">Compared last month</span>
        </div>

      </div>
    </div>
  );
}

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
  if (d.includes("tenant")) return { icon: UserPlus, bg: "bg-indigo-100", fg: "text-indigo-600" };
  if (d.includes("permission") || d.includes("admin")) return { icon: ShieldCheck, bg: "bg-green-100", fg: "text-green-600" };
  if (d.includes("backup") || d.includes("server")) return { icon: Server, bg: "bg-purple-100", fg: "text-purple-600" };
  return { icon: Activity, bg: "bg-slate-100", fg: "text-slate-600" };
}

// ─────────────────────────────────────────────────────────────────────────
// Presentational pieces
// ─────────────────────────────────────────────────────────────────────────

const StatCard = ({ title, value, icon: Icon, color, growth }) => (
  <div className="relative overflow-hidden bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition">
    <div className={`absolute right-0 top-0 w-32 h-32 rounded-full blur-3xl opacity-30 ${color}`}></div>

    <div className="flex justify-between items-start">
      <div className={`p-4 rounded-2xl ${color}`}>
        <Icon size={28} className="text-white" />
      </div>

      {growth != null && (
        <div className="flex items-center gap-1 text-green-600 font-semibold text-sm">
          <TrendingUp size={15} />
          {growth}
        </div>
      )}
    </div>

    <p className="mt-6 text-sm text-slate-500 font-medium">{title}</p>
    <h2 className="text-4xl font-extrabold text-slate-900 mt-2">{value}</h2>
  </div>
);

const StatCardSkeleton = () => (
  <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm animate-pulse">
    <div className="flex justify-between items-start">
      <div className="p-4 rounded-2xl bg-slate-200 w-14 h-14" />
      <div className="w-10 h-4 bg-slate-200 rounded" />
    </div>
    <div className="mt-6 h-3 w-24 bg-slate-200 rounded" />
    <div className="mt-3 h-8 w-20 bg-slate-200 rounded" />
  </div>
);

const ActivityCard = ({ activities, loading }) => (
  <div className="bg-white rounded-3xl border p-6 shadow-sm">
    <h2 className="text-xl font-bold mb-6">Latest Activity</h2>

    {loading && (
      <div className="space-y-6 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div className="flex gap-4" key={i}>
            <div className="p-3 rounded-full bg-slate-100 w-11 h-11" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 bg-slate-100 rounded" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>
    )}

    {!loading && (!activities || activities.length === 0) && (
      <p className="text-sm text-slate-500">No recent activity.</p>
    )}

    {!loading && activities && activities.length > 0 && (
      <div className="space-y-6">
        {activities.map((a, i) => {
          const { icon: Icon, bg, fg } = activityVisual(a.description);
          return (
            <div className="flex gap-4" key={i}>
              <div className={`p-3 rounded-full ${bg}`}>
                <Icon className={fg} />
              </div>
              <div>
                <p className="font-semibold">{a.title || a.description}</p>
                <span className="text-sm text-slate-500">{timeAgo(a.createdOn)}</span>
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
      color: "bg-gradient-to-br from-indigo-500 to-blue-600",
    },
    {
      title: "Active Users",
      value: formatCompact(dashboard.activeUsers),
      growth: growthLabel,
      icon: Users,
      color: "bg-gradient-to-br from-green-500 to-emerald-600",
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
      color: "bg-gradient-to-br from-yellow-500 to-orange-600",
    },
    {
      title: "Subscriptions",
      value: dashboard.totalSubscriptions?.toLocaleString() ?? "0",
      growth: growthLabel,
      icon: CreditCard,
      color: "bg-gradient-to-br from-purple-500 to-pink-600",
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
    <div className="space-y-8">

      {/* HEADER */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-black text-slate-900">
            Super Admin Dashboard 🚀
          </h1>
          <p className="text-slate-500 mt-2">
            Complete control center for your SaaS platform
          </p>
        </div>

        <button className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold flex gap-2 items-center">
          <Crown size={18} />
          Premium Admin
        </button>
      </div>

      {/* ERROR BANNER */}
      {error && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 rounded-2xl px-5 py-4">
          <AlertCircle size={18} />
          <span className="flex-1 text-sm font-medium">{error}</span>
          <button
            onClick={loadDashboard}
            className="flex items-center gap-1 text-sm font-semibold px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 transition"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* STAT CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {loading
          ? [1, 2, 3, 4].map((i) => <StatCardSkeleton key={i} />)
          : cards.map((x, i) => <StatCard key={i} {...x} />)
        }
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* ANALYTICS */}
        <div className="xl:col-span-2 bg-white rounded-3xl border shadow-sm p-7">
          <div className="flex justify-between">
            <h2 className="text-xl font-bold">Revenue Analytics</h2>
            <Activity className="text-indigo-600" />
          </div>

          <div className="mt-8 h-72 rounded-2xl bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex items-center justify-center">
            <div className="text-center">
              <TrendingUp size={50} className="mx-auto text-indigo-500" />
              <p className="mt-3 text-slate-500">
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
      <div className="grid md:grid-cols-3 gap-6">

        <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-6 text-white">
          <Database />
          <h3 className="mt-5 text-xl font-bold">Database Status</h3>
          <p className="text-4xl font-black mt-3">99.99%</p>
          <p>Healthy performance</p>
        </div>

        <div className="bg-white rounded-3xl border p-6">
          <Building2 className="text-indigo-600" />
          <h3 className="font-bold mt-4">Top Plan</h3>
          <p className="text-3xl font-black mt-2">
            {loading ? "…" : topPlan?.planType ?? "—"}
          </p>
          <span className="text-slate-500">
            {loading ? "" : `${topPlan?.count ?? 0} Companies`}
          </span>
        </div>

        <div className="bg-white rounded-3xl border p-6">
          <ArrowUpRight className="text-green-600" />
          <h3 className="font-bold mt-4">Growth Rate</h3>
          <p className="text-3xl font-black mt-2">
            {loading ? "…" : `+${dashboard?.growthRate ?? 0}%`}
          </p>
          <span className="text-slate-500">Compared last month</span>
        </div>

      </div>
    </div>
  );
}
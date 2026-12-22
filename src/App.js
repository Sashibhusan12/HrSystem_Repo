import React, { useState, useEffect, useRef } from "react";
import "./styles/theme.css";
import "./styles/shell.css";
import { ToastContainer } from "react-toastify";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
  Link,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth, useMenus } from "./context/AuthContext"; // ✅ FIXED: useMenus from AuthContext

import {
  Bell, Moon, Sun, BarChart2,
  Settings, User,
  LogOut, Search, ChevronDown,
  Calendar, DollarSign,
  Shield, Activity,
  Home, Users, TrendingUp, FileText, Briefcase,
  Clock, Award, Database, Globe,
  Layers, PieChart, Clipboard, BookOpen, CreditCard,
  ChevronRight, Menu, X, PanelLeftClose, PanelLeftOpen,
  MessageCircle, Video, Mail, Server, Send,
  Building2, KeyRound, MessageSquare, Bot, Sparkles,
} from "lucide-react";

import NavDropdown from "react-bootstrap/NavDropdown";
import NotificationBell from "./components/hrms/NotificationBell";
import { groupMenus, HOME_PATH, SUPER_ADMIN_HOME } from "./components/menuLayout";
import AdminDashboard from "./pages/dashboards/AdminDashboard";
import ManagerDashboard from "./pages/dashboards/ManagerDashboard";
import Announcements from "./pages/announcements/Announcements";
import Assistant from "./pages/ai/Assistant";
import AiTools from "./pages/ai/AiTools";
import AiSettings from "./pages/superadmin/AiSettings";
import { RealtimeProvider, useRealtime } from "./context/RealtimeContext";
import Chat from "./pages/chat/Chat";
import Meetings from "./pages/meetings/Meetings";
import MailServer from "./pages/settings/communication/MailServer";
import EmailTemplates from "./pages/settings/communication/EmailTemplates";
import EmailLog from "./pages/settings/communication/EmailLog";
import CommunicationGeneral from "./pages/settings/communication/CommunicationGeneral";
import AuditLog from "./pages/logs/AuditLog";
import ErrorLog from "./pages/logs/ErrorLog";
import PlatformEmailSettings from "./pages/settings/communication/PlatformEmailSettings";
import SmsSettings, { PlatformSmsSettings } from "./pages/settings/communication/SmsSettings";
import Subscription from "./pages/subscription/Subscription";
import SubscriptionBanner from "./pages/subscription/SubscriptionBanner";
import Subscriptions from "./pages/superadmin/Subscriptions";
import PaymentSettings from "./pages/superadmin/PaymentSettings";

import Login from "./pages/auth/Login";
import SuperAdminDashboard from "./pages/superadmin/SuperAdminDashboard";
import Profile from "./pages/superadmin/Profile";
import SettingsPage from "./pages/superadmin/SettingsPage";
import ResetPassword from "./pages/auth/ResetPassword";
import CreatePlan from "./pages/superadmin/CreatePlan";
import PlanList from "./pages/superadmin/PlanList";
import CreateTenant from "./pages/superadmin/CreateTenant";
import Roles from "./pages/superadmin/Roles";
import Permissions from "./pages/superadmin/Permissions";
import UserManagementPage from "./pages/superadmin/User";

import CompanyProfilePage from "./pages/hr/CompanyProfile";
import BranchManagement from "./pages/hr/BranchManagement";
import DepartmentManagement from "./pages/hr/DepartmentManagement";
import DesignationManagement from "./pages/hr/DesignationManagement";
import EmployeeCategories from "./pages/hr/EmployeeCategories";
import EmploymentTypes from "./pages/hr/EmploymentTypes";
import ShiftManagement from "./pages/hr/ShiftManagement";
import Holidaycalendar from "./pages/hr/Holidaycalendar";
import Leavetypes from "./pages/hr/Leavetypes";
import AttendanceRules from "./pages/hr/AttendanceRules";
import Salarycomponents from "./pages/hr/Salarycomponents";
import EmployeeMaster from "./pages/hr/Employeemaster";

// ── Phase 2 modules ──
import HrDashboard from "./pages/hr/HrDashboard";
import DailyAttendance from "./pages/attendance/DailyAttendance";
import AttendanceRegister from "./pages/attendance/AttendanceRegister";
import AttendanceSecurity from "./pages/attendance/AttendanceSecurity";
import AttendanceReview from "./pages/attendance/AttendanceReview";
import LeaveRequests from "./pages/leave/LeaveRequests";
import LeaveBalances from "./pages/leave/LeaveBalances";
import LeaveEncashment from "./pages/leave/LeaveEncashment";
import SalaryStructures from "./pages/payroll/SalaryStructures";
import PayrollRuns from "./pages/payroll/PayrollRuns";
import PayslipPage from "./pages/payroll/PayslipPage";
import ExitPage from "./pages/letters/ExitPage";
import LetterPage from "./pages/letters/LetterPage";
import EmployeeReport from "./pages/reports/EmployeeReport";
import AttendanceReport from "./pages/reports/AttendanceReport";
import LeaveReport from "./pages/reports/LeaveReport";
import PayrollReport from "./pages/reports/PayrollReport";
import EssDashboard from "./pages/ess/EssDashboard";
import MyAttendance from "./pages/ess/MyAttendance";
import MyLeave from "./pages/ess/MyLeave";
import MyPayslips from "./pages/ess/MyPayslips";
import MyProfile from "./pages/ess/MyProfile";
import MyHolidays from "./pages/ess/holidays/MyHolidays";
import TeamApprovals from "./pages/ess/TeamApprovals";
import BrandMark, { BRAND_NAME } from "./components/BrandMark";

// ═══════════════════════════════════════════════════
// ICON MAP
// ═══════════════════════════════════════════════════
const ICON_MAP = {
  Home, Users, Calendar, DollarSign, TrendingUp,
  BarChart2, Settings, User, FileText, Briefcase,
  Clock, Award, Bell, Shield, Database, Globe,
  Layers, PieChart, Clipboard, BookOpen, CreditCard,
  Activity, Search, MessageCircle, Video, Mail, Server, Send,
  Building2, KeyRound, MessageSquare, Bot, Sparkles,
  home: Home, users: Users, calendar: Calendar,
  dollar: DollarSign, trending: TrendingUp,
  chart: BarChart2, settings: Settings, profile: User,
  file: FileText, briefcase: Briefcase, clock: Clock,
  award: Award, bell: Bell, shield: Shield,
  database: Database, globe: Globe, layers: Layers,
  piechart: PieChart, clipboard: Clipboard,
  book: BookOpen, credit: CreditCard,
};

// Topbar shortcut to Chat with the live unread count.
const ChatShortcut = () => {
  const { chatUnread } = useRealtime();
  const { user } = useAuth();
  if (String(user?.role) === "1") return null; // SuperAdmin has no company chat
  const badge = chatUnread > 99 ? "99+" : chatUnread;
  return (
    <Link
      to="/app/chat"
      className="topbar-icon-btn"
      title="Chat"
      aria-label={chatUnread > 0 ? `Chat, ${chatUnread} unread` : "Chat"}
      style={{ position: "relative" }}
    >
      <MessageCircle size={17} strokeWidth={2} />
      {chatUnread > 0 && <span className="topbar-badge">{badge}</span>}
    </Link>
  );
};

const MenuIcon = ({ name, size = 18, ...props }) => {
  const Icon = (name && ICON_MAP[name]) || ChevronRight;
  return <Icon size={size} strokeWidth={1.8} {...props} />;
};

// ═══════════════════════════════════════════════════
// PRIVATE ROUTE
// ═══════════════════════════════════════════════════
const PrivateRoute = ({ children }) => {
  const { user } = useAuth();
  return user ? children : <Navigate to="/" />;
};

const useRole = () => {
  const { user } = useAuth();
  return String(user?.role ?? localStorage.getItem("role") ?? "");
};

const RoleBasedRedirect = () => <Navigate to={useRole() === "1" ? SUPER_ADMIN_HOME : HOME_PATH} replace />;

/** /app/dashboard — each role gets its own page. Unknown roles get self service. */
const RoleDashboard = () => {
  switch (useRole()) {
    case "1": return <Navigate to={SUPER_ADMIN_HOME} replace />;
    case "2": return <AdminDashboard />;
    case "3": return <HrDashboard />;
    case "5": return <ManagerDashboard />;
    default: return <EssDashboard />;
  }
};

/** Platform-wide figures: SuperAdmin only, everyone else goes to their own dashboard. */
const PlatformDashboard = () => (useRole() === "1" ? <SuperAdminDashboard /> : <Navigate to={HOME_PATH} replace />);

/** Pages of one role only. Others go to the matching page of their own, or to their dashboard. */
const OnlyRole = ({ role, to = HOME_PATH, children }) => (useRole() === role ? children : <Navigate to={to} replace />);

/** Pages of a company. The SuperAdmin has no company, so they go to their own page instead. */
const CompanyOnly = ({ to, children }) => (useRole() === "1" ? <Navigate to={to} replace /> : children);

/** Pages that open only when the menu was granted under Menu Permissions. The server checks it too. */
const GrantedMenu = ({ path, children }) => {
  const { menus, loading, error } = useMenus();
  const [ready, setReady] = useState(false);
  useEffect(() => { if (!loading) setReady(true); }, [loading]);
  if (!ready) return null;
  const granted = menus.some((m) => m.path === path || (m.children || []).some((c) => c.path === path));
  return granted || error ? children : <Navigate to={HOME_PATH} replace />;
};

// ═══════════════════════════════════════════════════
// SIDEBAR NAV ITEM
// ═══════════════════════════════════════════════════
const SidebarNavItem = ({ menu, isActive, collapsed, onNavigate }) => {
  const childActive = (menu.children || []).some((c) => isActive(c.path));
  const [open, setOpen] = useState(childActive);
  // Reveal the current page when it sits inside a closed group.
  useEffect(() => { if (childActive) setOpen(true); }, [childActive]);
  const [flyout, setFlyout] = useState(false);
  const [flyoutY, setFlyoutY] = useState(0);
  const itemRef = useRef(null);
  const flyoutRef = useRef(null);
  const hasChildren = menu.children && menu.children.length > 0;
  const active = isActive(menu.path);

  useEffect(() => {
    if (!flyout) return;
    const handler = (e) => {
      if (
        flyoutRef.current && !flyoutRef.current.contains(e.target) &&
        itemRef.current && !itemRef.current.contains(e.target)
      ) setFlyout(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [flyout]);

  useEffect(() => { if (!collapsed) setFlyout(false); }, [collapsed]);

  const handleCollapsedClick = (e) => {
    e.preventDefault();
    const rect = itemRef.current?.getBoundingClientRect();
    if (rect) setFlyoutY(rect.top);
    setFlyout((f) => !f);
  };

  if (hasChildren) {
    return (
      <div className="sidebar-group" style={{ position: "relative" }}>
        <button
          ref={itemRef}
          className={`sidebar-item sidebar-group-toggle ${!collapsed && open ? "open" : ""}`}
          onClick={collapsed ? handleCollapsedClick : () => setOpen((o) => !o)}
          aria-expanded={collapsed ? flyout : open}
          title={collapsed ? menu.menuName : undefined}
          style={{ display: "flex", alignItems: "center", flexWrap: "nowrap", width: "100%" }}
        >
          <span className="sidebar-item-icon" style={{ flexShrink: 0 }}>
            <MenuIcon name={menu.icon} size={18} />
          </span>
          {!collapsed && (
            <>
              <span
                className="sidebar-item-label"
                style={{
                  flex: "1 1 auto",
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  textAlign: "left",
                }}
              >
                {menu.menuName}
              </span>
              <ChevronDown size={13} className="sidebar-chevron" style={{ flexShrink: 0, marginLeft: 6 }} />
            </>
          )}
          {collapsed && <ChevronRight size={10} className="collapsed-hint" />}
        </button>
        {!collapsed && open && (
          <div className="sidebar-sub">
            {menu.children.map((child) => (
              <Link
                key={child.menuId}
                to={child.path}
                className={`sidebar-sub-item ${isActive(child.path) ? "active" : ""}`}
                onClick={onNavigate}
              >
                <span className="sidebar-sub-dot" />
                <MenuIcon name={child.icon} size={14} />
                <span>{child.menuName}</span>
              </Link>
            ))}
          </div>
        )}

        {collapsed && flyout && (
          <div ref={flyoutRef} className="sidebar-flyout" style={{ top: flyoutY }}>
            <div className="sidebar-flyout-title">{menu.menuName}</div>
            {menu.children.map((child) => (
              <Link
                key={child.menuId}
                to={child.path}
                className={`sidebar-flyout-item ${isActive(child.path) ? "active" : ""}`}
                onClick={() => { setFlyout(false); onNavigate && onNavigate(); }}
              >
                <MenuIcon name={child.icon} size={14} />
                <span>{child.menuName}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      to={menu.path}
      className={`sidebar-item ${active ? "active" : ""}`}
      title={collapsed ? menu.menuName : undefined}
      onClick={onNavigate}
    >
      <span className="sidebar-item-icon">
        <MenuIcon name={menu.icon} size={18} />
      </span>
      {!collapsed && <span className="sidebar-item-label">{menu.menuName}</span>}
      {active && <span className="sidebar-active-bar" />}
    </Link>
  );
};

// ═══════════════════════════════════════════════════
// SIDEBAR
// ═══════════════════════════════════════════════════
const Sidebar = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const location = useLocation();
  const { menus, loading } = useMenus();
  const { user, logout } = useAuth();

  const isActive = (path) => location.pathname === path;

  // ✅ Close the mobile drawer automatically whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // ✅ Lock body scroll while the mobile drawer is open
  useEffect(() => {
    document.body.classList.toggle("sidebar-mobile-locked", mobileOpen);
    return () => document.body.classList.remove("sidebar-mobile-locked");
  }, [mobileOpen]);


  return (
    <>
      <div
        className={`sidebar-overlay ${mobileOpen ? "visible" : ""}`}
        onClick={() => setMobileOpen(false)}
      />
      <aside className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-header">
          <Link to="/app" className="sidebar-brand" onClick={() => setMobileOpen(false)}>
            <div className="sidebar-brand-icon">
              <BrandMark size={22} />
            </div>
            {!collapsed && (
              <div className="sidebar-brand-text">
                <span className="sidebar-brand-title">{BRAND_NAME}</span>
                <span className="sidebar-brand-sub">Enterprise Suite</span>
              </div>
            )}
          </Link>
          {/* Desktop collapse toggle */}
          <button
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          {/* Mobile close button, only visible on small screens via CSS */}
          <button
            className="sidebar-mobile-close-btn"
            onClick={() => setMobileOpen(false)}
            title="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-rule" />

        <nav className="sidebar-nav">
          {loading ? (
            <div className="sidebar-skeleton">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="sidebar-skeleton-item" style={{ animationDelay: `${i * 0.1}s` }} />
              ))}
            </div>
          ) : (
            groupMenus(menus, user?.role).map((section) => (
              <div className="sidebar-section" key={section.label} role="group" aria-label={section.label}>
                {!collapsed && <span className="sidebar-section-label">{section.label}</span>}
                {section.items.map((menu) => (
                  <SidebarNavItem
                    key={menu.menuId}
                    menu={menu}
                    isActive={isActive}
                    collapsed={collapsed}
                    onNavigate={() => setMobileOpen(false)}
                  />
                ))}
              </div>
            ))
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-rule" />
          <Link
            to="/app/settings"
            className="sidebar-item"
            title={collapsed ? "Settings" : undefined}
            onClick={() => setMobileOpen(false)}
          >
            <span className="sidebar-item-icon"><Settings size={18} strokeWidth={1.8} /></span>
            {!collapsed && <span className="sidebar-item-label">Settings</span>}
          </Link>
          <div className={`sidebar-user ${collapsed ? "collapsed" : ""}`}>
            <UserAvatar className="sidebar-user-avatar" />
            {!collapsed && (
              <div className="sidebar-user-info">
                <span className="sidebar-user-name">
                  {user?.name || user?.username || "Administrator"}
                </span>
                <span className="sidebar-user-role">
                  {roleName(user?.role)}
                </span>
              </div>
            )}
            {!collapsed && (
              <button
                className="sidebar-logout-btn"
                onClick={() => { logout(); window.location.href = "/"; }}
                title="Sign out"
              >
                <LogOut size={15} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};

// ═══════════════════════════════════════════════════
// TOP NAVBAR
// ═══════════════════════════════════════════════════
/** Round avatar: the user's profile photo when they have one, initials otherwise. */
const UserAvatar = ({ className }) => {
  const { user, avatarUrl } = useAuth();
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [avatarUrl]);
  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : "HR";
  return (
    <div className={className}>
      {avatarUrl && !broken
        ? <img src={avatarUrl} alt="" onError={() => setBroken(true)} />
        : initials}
    </div>
  );
};

const ROLE_NAMES = { "1": "Super Admin", "2": "Admin", "3": "HR", "4": "Employee", "5": "Manager" };
const roleName = (role) => ROLE_NAMES[String(role ?? "")] || "User";

/** Find the menu entry (and its parent group) for the current path. */
const findCrumbs = (menus, path) => {
  if (path === HOME_PATH) return ["Dashboard"];
  for (const m of menus || []) {
    if (m.path === path) return [m.menuName];
    const child = (m.children || []).find((c) => c.path === path);
    if (child) return [m.menuName, child.menuName];
  }
  return null;
};

const applyTheme = (dark) => {
  document.body.classList.toggle("theme-dark", dark);
  document.body.classList.remove("light-mode");
};

const TopNavbar = ({ onMobileMenuToggle }) => {
  const { user, logout } = useAuth();
  const { menus } = useMenus();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    localStorage.setItem("theme", dark ? "dark" : "light");
    applyTheme(dark);
  }, [dark]);

  const crumbs = findCrumbs(menus, location.pathname);
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <header className={`top-navbar ${scrolled ? "scrolled" : ""}`}>
      <button className="mobile-menu-btn" onClick={onMobileMenuToggle} aria-label="Open menu">
        <Menu size={20} strokeWidth={2} />
      </button>

      {crumbs ? (
        <nav className="topbar-crumbs" aria-label="Breadcrumb">
          {crumbs.length > 1 && (
            <>
              <span>{crumbs[0]}</span>
              <ChevronRight size={14} />
            </>
          )}
          <strong>{crumbs[crumbs.length - 1]}</strong>
        </nav>
      ) : (
        <span className="topbar-date">{today}</span>
      )}

      <div className="topbar-spacer" />

      <div className="topbar-actions">
        {crumbs && <span className="topbar-date">{today}</span>}
        <button
          className="topbar-icon-btn"
          onClick={() => setDark((d) => !d)}
          title={dark ? "Switch to light theme" : "Switch to dark theme"}
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {dark ? <Sun size={17} strokeWidth={2} /> : <Moon size={17} strokeWidth={2} />}
        </button>

        <ChatShortcut />

        <NotificationBell />

        <span className="topbar-sep" />

        <NavDropdown
          align="end"
          title={<UserAvatar className="topbar-avatar" />}
          id="user-dropdown"
          className="topbar-dropdown"
        >
          <NavDropdown.Header>
            <div>{user?.name || user?.username || "Administrator"}</div>
            <small style={{ fontWeight: "normal" }}>{roleName(user?.role)}</small>
          </NavDropdown.Header>
          <NavDropdown.Divider />
          <NavDropdown.Item as={Link} to="/app/profile"><User size={14} /> Profile</NavDropdown.Item>
          <NavDropdown.Item as={Link} to="/app/settings"><Settings size={14} /> Settings</NavDropdown.Item>
          <NavDropdown.Divider />
          <NavDropdown.Item className="text-danger" onClick={() => { logout(); window.location.href = "/"; }}>
            <LogOut size={14} /> Sign out
          </NavDropdown.Item>
        </NavDropdown>
      </div>
    </header>
  );
};

// ═══════════════════════════════════════════════════
// LAYOUT
// ═══════════════════════════════════════════════════
const Layout = () => {
  const role = useRole();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // ✅ Auto-collapse the sidebar on tablet widths, auto-expand back on desktop.
  // Only acts on actual breakpoint *crossings* so it never fights a manual toggle.
  useEffect(() => {
    const TABLET_BREAKPOINT = 1024;
    const MOBILE_BREAKPOINT = 768;
    let wasTablet = window.innerWidth <= TABLET_BREAKPOINT && window.innerWidth > MOBILE_BREAKPOINT;

    const handleResize = () => {
      const width = window.innerWidth;
      const isTablet = width <= TABLET_BREAKPOINT && width > MOBILE_BREAKPOINT;
      const isMobile = width <= MOBILE_BREAKPOINT;

      if (isMobile) {
        // On mobile the sidebar becomes a full drawer; collapsed state is irrelevant there.
        setMobileOpen((open) => (width > TABLET_BREAKPOINT ? false : open));
      }
      if (isTablet && !wasTablet) {
        setCollapsed(true);
      }
      wasTablet = isTablet;
    };

    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="app-body">
        <TopNavbar onMobileMenuToggle={() => setMobileOpen((o) => !o)} />
        <main className="app-main">
          {role === "2" && <SubscriptionBanner />}
          <div className="content-card">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════
// APP — ✅ AuthProvider wraps everything
// ═══════════════════════════════════════════════════
// Apply the saved theme before first paint of any route (login included).
applyTheme(localStorage.getItem("theme") === "dark");

export default function App() {
  return (
    <AuthProvider>
      <ToastContainer position="top-right" autoClose={3000} />
      <Router>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/app" element={<PrivateRoute><RealtimeProvider><Layout /></RealtimeProvider></PrivateRoute>}>
            <Route index element={<RoleBasedRedirect />} />
            <Route path="dashboard" element={<RoleDashboard />} />
            <Route path="superadmin/dashboard" element={<PlatformDashboard />} />
            <Route path="superadmin/plans/create" element={<CreatePlan />} />
            <Route path="superadmin/tenants/create" element={<CreateTenant />} />
            <Route path="plans" element={<PlanList />} />
            <Route path="superadmin/roles" element={<Roles />} />
            <Route path="superadmin/menu-permissions" element={<Permissions />} />
            <Route path="superadmin/User" element={<UserManagementPage />} />

            <Route path="CompanyProfile" element={<CompanyProfilePage />} />
            <Route path="BranchManagement" element={<BranchManagement />} />
            <Route path="DepartmentManagement" element={<DepartmentManagement />} />
            <Route path="DesignationManagement" element={<DesignationManagement />} />
            <Route path="EmployeeCategories" element={<EmployeeCategories />} />
            <Route path="EmploymentTypes" element={<EmploymentTypes />} />
            <Route path="ShiftManagement" element={<ShiftManagement />} />
            <Route path="Holidaycalendar" element={<Holidaycalendar />} />
            <Route path="Leavetypes" element={<Leavetypes />} />
            <Route path="AttendanceRules" element={<AttendanceRules />} />
            <Route path="Salarycomponents" element={<Salarycomponents />} />
            <Route path="EmployeeMaster" element={<EmployeeMaster />} />

            {/* Phase 2 */}
            <Route path="hr/dashboard" element={<HrDashboard />} />
            <Route path="attendance/daily" element={<DailyAttendance />} />
            <Route path="attendance/register" element={<AttendanceRegister />} />
            <Route path="attendance/security" element={<AttendanceSecurity />} />
            <Route path="attendance/review" element={<AttendanceReview />} />
            <Route path="leave/requests" element={<LeaveRequests />} />
            <Route path="leave/balances" element={<LeaveBalances />} />
            <Route path="leave/encashment" element={<LeaveEncashment />} />
            <Route path="payroll/structures" element={<SalaryStructures />} />
            <Route path="payroll/runs" element={<PayrollRuns />} />
            <Route path="payroll/payslips/:payslipId" element={<PayslipPage />} />
            <Route path="employees/:employeeId/exit" element={<ExitPage />} />
            <Route path="letters/:letterId" element={<LetterPage />} />
            <Route path="reports/employees" element={<EmployeeReport />} />
            <Route path="reports/attendance" element={<AttendanceReport />} />
            <Route path="reports/leave" element={<LeaveReport />} />
            <Route path="reports/payroll" element={<PayrollReport />} />
            <Route path="ess/dashboard" element={<EssDashboard />} />
            <Route path="ess/attendance" element={<MyAttendance />} />
            <Route path="ess/leave" element={<MyLeave />} />
            <Route path="ess/payslips" element={<MyPayslips />} />
            <Route path="ess/profile" element={<MyProfile />} />
            <Route path="ess/holidays" element={<MyHolidays />} />
            <Route path="ess/approvals" element={<TeamApprovals />} />
            <Route path="announcements" element={<Announcements />} />
            <Route path="chat" element={<Chat />} />
            <Route path="meetings" element={<Meetings />} />
            <Route path="settings/mail-server" element={<MailServer />} />
            <Route path="settings/email-templates" element={<EmailTemplates />} />
            <Route path="settings/email-log" element={<EmailLog />} />
            <Route path="settings/communication" element={<CommunicationGeneral />} />
            <Route path="settings/sms" element={<SmsSettings />} />
            <Route path="subscription" element={<OnlyRole role="2"><GrantedMenu path="/app/subscription"><Subscription /></GrantedMenu></OnlyRole>} />
            <Route path="assistant" element={<CompanyOnly to="/app/superadmin/ai-settings"><GrantedMenu path="/app/assistant"><Assistant /></GrantedMenu></CompanyOnly>} />
            <Route path="ai-tools" element={<CompanyOnly to="/app/superadmin/ai-settings"><GrantedMenu path="/app/ai-tools"><AiTools /></GrantedMenu></CompanyOnly>} />
            <Route path="superadmin/ai-settings" element={<OnlyRole role="1"><AiSettings /></OnlyRole>} />
            <Route path="superadmin/subscriptions" element={<OnlyRole role="1"><Subscriptions /></OnlyRole>} />
            <Route path="superadmin/payment-settings" element={<OnlyRole role="1"><PaymentSettings /></OnlyRole>} />
            <Route path="superadmin/sms-settings" element={<OnlyRole role="1" to="/app/settings/sms"><PlatformSmsSettings /></OnlyRole>} />
            <Route path="superadmin/audit-logs" element={<AuditLog />} />
            <Route path="superadmin/error-logs" element={<ErrorLog />} />
            <Route path="superadmin/email-settings" element={<OnlyRole role="1" to="/app/settings/mail-server"><PlatformEmailSettings /></OnlyRole>} />
            
 
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}
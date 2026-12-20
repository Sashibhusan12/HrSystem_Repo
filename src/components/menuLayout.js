/**
 * Sidebar order and sections.
 *
 * The API returns menus in no guaranteed order, so the sidebar is arranged here:
 * Dashboard first, then the day-to-day areas, then setup and administration.
 * This only arranges what a role is already allowed to see. The exceptions:
 * - Dashboard: everyone has one, and it opens the page made for their role.
 * - Subscription: the company's Admin always has it, so a plan can always be renewed.
 * - Platform settings show only for SuperAdmin, and company settings only for companies.
 *   Each has its own mail and SMS account, and the server refuses the other one anyway.
 * A menu that is not listed still shows, under "More".
 */
const SECTIONS = [
  { label: "Overview", menus: ["Dashboard", "HR Dashboard"] },
  { label: "Platform", menus: ["Tenants", "Subscriptions", "Plans"] },
  { label: "People", menus: ["Employee Management", "Attendance", "Leave Management", "Payroll", "Reports"] },
  { label: "Workspace", menus: ["My Workspace", "Announcements", "Chat", "Meetings"] },
  {
    label: "Administration",
    menus: ["Subscription", "Organization Setup", "Masters", "Role Management", "Communication Settings", "System Settings", "Audit Logs", "Error Logs"],
  },
];

/** Clearer icons for entries whose stored icon doesn't match what they are. */
const ICONS = { tenants: "Building2", masters: "Database", "menu permissions": "KeyRound" };

export const SUPER_ADMIN_HOME = "/app/superadmin/dashboard";
export const HOME_PATH = "/app/dashboard";
const HOME_MENU = { menuId: "home", menuName: "Dashboard", path: HOME_PATH, icon: "Home", isActive: true, children: [] };

const SUBSCRIPTION_MENU = { menuId: "subscription", menuName: "Subscription", path: "/app/subscription", icon: "CreditCard", isActive: true, children: [] };

const PLATFORM_ONLY = ["/app/superadmin/email-settings", "/app/superadmin/sms-settings", "/app/superadmin/payment-settings", "/app/superadmin/subscriptions"];
const COMPANY_ONLY = ["/app/settings/mail-server", "/app/settings/email-templates", "/app/settings/email-log", "/app/settings/communication", "/app/settings/sms"];

/** Drop the settings pages that belong to the other side, and groups left empty by that. */
function forSide(roots, role) {
  const hidden = role === "1" ? COMPANY_ONLY : PLATFORM_ONLY;
  const keep = (m) => !hidden.includes(m.path);
  return roots.filter(keep).flatMap((m) => {
    const children = (m.children || []).filter(keep);
    return m.children?.length && !children.length ? [] : [{ ...m, children }];
  });
}

/** The menu entry, if any, that would open the same page as this role's Dashboard. */
const SAME_AS_HOME = { 2: null, 3: "/app/hr/dashboard", 5: null };

/** Swap the SuperAdmin dashboard link for the role's own one, without duplicates. */
function withHome(roots, role) {
  if (role === "1") return roots;
  const same = role in SAME_AS_HOME ? SAME_AS_HOME[role] : "/app/ess/dashboard";
  const keep = (m) => ![SUPER_ADMIN_HOME, HOME_PATH, same].includes(m.path);
  const rest = roots.filter(keep).flatMap((m) => {
    const children = (m.children || []).filter(keep);
    return m.children?.length && !children.length ? [] : [{ ...m, children }];
  });
  return role === "2" ? [HOME_MENU, SUBSCRIPTION_MENU, ...rest] : [HOME_MENU, ...rest];
}

const key = (name) => (name || "").trim().toLowerCase();
const byId = (a, b) => a.menuId - b.menuId;
const withIcon = (m) => (ICONS[key(m.menuName)] ? { ...m, icon: ICONS[key(m.menuName)] } : m);

/** roots → [{ label, items }], empty sections dropped. */
export function groupMenus(roots, role) {
  const left = new Map(
    withHome(forSide(roots || [], String(role ?? "")), String(role ?? ""))
      .filter((m) => m.isActive && m.menuName?.trim())
      .sort(byId)
      .map((m) => [m.menuId, { ...withIcon(m), children: [...(m.children || [])].sort(byId).map(withIcon) }])
  );

  const groups = SECTIONS.map(({ label, menus }) => {
    const items = menus.flatMap((name) => [...left.values()].filter((m) => key(m.menuName) === key(name)));
    items.forEach((m) => left.delete(m.menuId));
    return { label, items };
  });
  groups.push({ label: "More", items: [...left.values()] });
  return groups.filter((g) => g.items.length > 0);
}

import React, { useState, useEffect, useMemo } from "react";
import {
    Sparkles, Check, AlertCircle, Loader2, RefreshCw, X,
    ShieldCheck, LayoutGrid,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "../../styles/createplan.css";
import "../../styles/plan.css";

// ─────────────────────────────────────────────────────────────────────────────
// Toast
// ─────────────────────────────────────────────────────────────────────────────
function Toast({ type, message, onClose }) {
    if (!message) return null;
    return (
        <div className={`cp-toast cp-toast--${type}`}>
            {type === "success" ? <Check size={14} /> : <AlertCircle size={14} />}
            <span>{message}</span>
            <button className="cp-toast-close" onClick={onClose} aria-label="Dismiss">
                <X size={12} />
            </button>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Build a parent -> children tree from a flat menu list
// ─────────────────────────────────────────────────────────────────────────────
function buildMenuTree(flatMenus) {
    const map = {};
    flatMenus.forEach((m) => { map[m.menuId] = { ...m, children: [] }; });
    const roots = [];
    flatMenus.forEach((m) => {
        if (m.parentId && map[m.parentId]) {
            map[m.parentId].children.push(map[m.menuId]);
        } else {
            roots.push(map[m.menuId]);
        }
    });
    return roots;
}

function allDescendantIds(menu) {
    let ids = [menu.menuId];
    (menu.children || []).forEach((c) => { ids = ids.concat(allDescendantIds(c)); });
    return ids;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export default function Permissions() {
    const {
        getRoles,
        getAllMenus,
        getRolePermissions,
        addPermission,
        removePermission,
    } = useAuth();

    // ── Roles dropdown ───────────────────────────────────────────────────────
    const [roles, setRoles] = useState([]);
    const [rolesLoading, setRolesLoading] = useState(true);
    const [rolesError, setRolesError] = useState("");
    const [selectedRoleId, setSelectedRoleId] = useState("");

    // ── Menu tree ─────────────────────────────────────────────────────────────
    const [menus, setMenus] = useState([]);
    const [menusLoading, setMenusLoading] = useState(true);
    const [menusError, setMenusError] = useState("");

    // ── Checked menu ids for the selected role ──────────────────────────────
    const [checkedIds, setCheckedIds] = useState(new Set());
    const [permsLoading, setPermsLoading] = useState(false);
    const [permsError, setPermsError] = useState("");

    // ── Ids currently mid-flight (POST/DELETE in progress) ──────────────────
    const [pendingIds, setPendingIds] = useState(new Set());

    const [toast, setToast] = useState(null);
    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 4000);
    };

    // ── Load roles once ──────────────────────────────────────────────────────
    const loadRoles = async () => {
        setRolesLoading(true);
        setRolesError("");
        const result = await getRoles();
        if (result.success) {
            setRoles(result.data);
            if (result.data.length > 0 && !selectedRoleId) {
                setSelectedRoleId(String(result.data[0].roleId ?? result.data[0].id));
            }
        } else {
            setRolesError(result.message);
        }
        setRolesLoading(false);
    };

    // ── Load full menu list once ─────────────────────────────────────────────
    const loadMenus = async () => {
        setMenusLoading(true);
        setMenusError("");
        const result = await getAllMenus();
        if (result.success) {
            setMenus(result.data);
        } else {
            setMenusError(result.message);
        }
        setMenusLoading(false);
    };

    useEffect(() => { loadRoles(); loadMenus(); }, []);

    // ── Load permissions whenever the selected role changes ────────────────
    const loadPermissionsForRole = async (roleId) => {
        if (!roleId) return;
        setPermsLoading(true);
        setPermsError("");
        const result = await getRolePermissions(Number(roleId));
        if (result.success) {
            const ids = (result.data || [])
                .filter((p) => p.isActive !== false)
                .map((p) => p.menuId);
            setCheckedIds(new Set(ids));
        } else {
            setPermsError(result.message);
            setCheckedIds(new Set());
        }
        setPermsLoading(false);
    };

    useEffect(() => {
        if (selectedRoleId) loadPermissionsForRole(selectedRoleId);
    }, [selectedRoleId]);

    const menuTree = useMemo(() => buildMenuTree(menus), [menus]);

    const isFullyChecked = (menu) => allDescendantIds(menu).every((id) => checkedIds.has(id));
    const isPartiallyChecked = (menu) => {
        const ids = allDescendantIds(menu);
        const checkedCount = ids.filter((id) => checkedIds.has(id)).length;
        return checkedCount > 0 && checkedCount < ids.length;
    };

    // ── Toggle a menu (and cascade to its children); saves immediately ─────
    const toggleMenu = async (menu) => {
        const roleId = Number(selectedRoleId);
        if (!roleId) return;

        const targetChecked = !isFullyChecked(menu);
        const idsToChange = allDescendantIds(menu).filter(
            (id) => checkedIds.has(id) !== targetChecked
        );
        if (idsToChange.length === 0) return;

        // optimistic update
        setPendingIds((prev) => new Set([...prev, ...idsToChange]));
        setCheckedIds((prev) => {
            const next = new Set(prev);
            idsToChange.forEach((id) => (targetChecked ? next.add(id) : next.delete(id)));
            return next;
        });

        const results = await Promise.all(
            idsToChange.map((id) =>
                targetChecked ? addPermission(roleId, id) : removePermission(roleId, id)
            )
        );

        const failedIds = idsToChange.filter((_, i) => !results[i].success);

        if (failedIds.length > 0) {
            // roll back only the failed ones
            setCheckedIds((prev) => {
                const next = new Set(prev);
                failedIds.forEach((id) => (targetChecked ? next.delete(id) : next.add(id)));
                return next;
            });
            const firstError = results.find((r) => !r.success)?.message;
            showToast("error", firstError || "Some permissions failed to save.");
        } else {
            showToast(
                "success",
                targetChecked
                    ? `"${menu.menuName}" access granted.`
                    : `"${menu.menuName}" access removed.`
            );
        }

        setPendingIds((prev) => {
            const next = new Set(prev);
            idsToChange.forEach((id) => next.delete(id));
            return next;
        });
    };

    const selectedRole = roles.find(
        (r) => String(r.roleId ?? r.id) === String(selectedRoleId)
    );

    const totalMenus = menus.length;
    const checkedCount = checkedIds.size;
    const isRowBusy = (menu) => allDescendantIds(menu).some((id) => pendingIds.has(id));
    const anyPending = pendingIds.size > 0;

    // ─────────────────────────────────────────────────────────────────────────
    return (
        <div>
            <Toast type={toast?.type} message={toast?.message} onClose={() => setToast(null)} />

            {/* ── Header ────────────────────────────────────────────────────────── */}
            <div className="cp-header">
                <div className="cp-title-block">
                    <div className="cp-eyebrow"><Sparkles size={12} /> Access Control</div>
                    <h1 className="cp-title">Menu <span>Permissions</span></h1>
                    <p className="cp-subtitle">Choose a role, then toggle the menus it's allowed to see</p>
                </div>
                <div className="cp-badge">
                    <span className="cp-badge-dot" />
                    {anyPending ? "Saving…" : "System Active"}
                </div>
            </div>

            {/* ── Main 2-column layout ──────────────────────────────────────────── */}
            <div className="cp-main">

                {/* ── Left: Role picker + checklist ────────────────────────────── */}
                <div className="cp-form-card" style={{ flex: 2 }}>

                    <div className="cp-form-top">
                        <div>
                            <h2 className="cp-form-title">Select a Role</h2>
                            <p className="cp-form-desc">
                                Every toggle saves instantly — no separate save step needed.
                            </p>
                        </div>
                    </div>

                    {rolesError && (
                        <div className="cp-error-banner">
                            <AlertCircle size={15} />
                            <span className="cp-error-text">{rolesError}</span>
                            <button className="cp-retry-btn" onClick={loadRoles}>
                                <RefreshCw size={12} /> Retry
                            </button>
                        </div>
                    )}

                    <div className="cp-fields">
                        <div className="cp-field">
                            <label className="cp-label" htmlFor="perm-role">
                                Role <span className="cp-label-req">*</span>
                            </label>
                            <select
                                id="perm-role"
                                className="cp-input"
                                value={selectedRoleId}
                                onChange={(e) => setSelectedRoleId(e.target.value)}
                                disabled={rolesLoading || anyPending}
                            >
                                {rolesLoading && <option>Loading roles…</option>}
                                {!rolesLoading && roles.length === 0 && <option>No roles found</option>}
                                {roles.map((r) => {
                                    const id = r.roleId ?? r.id;
                                    return (
                                        <option key={id} value={id}>
                                            {r.roleName}{r.isActive === false ? " (Inactive)" : ""}
                                        </option>
                                    );
                                })}
                            </select>
                            <span className="cp-input-hint">
                                {checkedCount} of {totalMenus} menus enabled for this role
                            </span>
                        </div>
                    </div>

                    <div className="cp-divider" />

                    {permsError && (
                        <div className="cp-error-banner">
                            <AlertCircle size={15} />
                            <span className="cp-error-text">{permsError}</span>
                            <button className="cp-retry-btn" onClick={() => loadPermissionsForRole(selectedRoleId)}>
                                <RefreshCw size={12} /> Retry
                            </button>
                        </div>
                    )}

                    {menusError && (
                        <div className="cp-error-banner">
                            <AlertCircle size={15} />
                            <span className="cp-error-text">{menusError}</span>
                            <button className="cp-retry-btn" onClick={loadMenus}>
                                <RefreshCw size={12} /> Retry
                            </button>
                        </div>
                    )}

                    {(menusLoading || permsLoading) && (
                        <div className="cp-table-center">
                            <Loader2 size={26} className="cp-spinner cp-spinner-gold" />
                            <p>Loading menus…</p>
                        </div>
                    )}

                    {!menusLoading && !permsLoading && !menusError && menuTree.length === 0 && (
                        <div className="cp-table-center">
                            <LayoutGrid size={30} style={{ color: "#d4c9b0" }} />
                            <p style={{ color: "#9a9080" }}>No menus found.</p>
                        </div>
                    )}

                    {!menusLoading && !permsLoading && menuTree.length > 0 && (
                        <div className="cp-fields" style={{ gap: "0.25rem" }}>
                            {menuTree.map((menu) => {
                                const rowBusy = isRowBusy(menu);
                                return (
                                    <div key={menu.menuId} style={{ marginBottom: "0.5rem" }}>
                                        <label
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "0.6rem",
                                                padding: "0.55rem 0.75rem",
                                                borderRadius: "8px",
                                                cursor: rowBusy ? "default" : "pointer",
                                                background: isFullyChecked(menu)
                                                    ? "rgba(212, 175, 55, 0.12)"
                                                    : "transparent",
                                                fontWeight: 600,
                                                opacity: rowBusy ? 0.6 : 1,
                                            }}
                                        >
                                            {rowBusy ? (
                                                <Loader2 size={14} className="cp-spinner" />
                                            ) : (
                                                <input
                                                    type="checkbox"
                                                    checked={isFullyChecked(menu)}
                                                    ref={(el) => {
                                                        if (el) el.indeterminate = !isFullyChecked(menu) && isPartiallyChecked(menu);
                                                    }}
                                                    onChange={() => toggleMenu(menu)}
                                                    disabled={rowBusy}
                                                />
                                            )}
                                            <span>{menu.menuName}</span>
                                        </label>

                                        {menu.children.length > 0 && (
                                            <div style={{ marginLeft: "2rem", borderLeft: "2px solid #ecdfc3", paddingLeft: "0.75rem" }}>
                                                {menu.children.map((child) => {
                                                    const childBusy = pendingIds.has(child.menuId);
                                                    return (
                                                        <label
                                                            key={child.menuId}
                                                            style={{
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: "0.6rem",
                                                                padding: "0.4rem 0.75rem",
                                                                borderRadius: "8px",
                                                                cursor: childBusy ? "default" : "pointer",
                                                                background: checkedIds.has(child.menuId)
                                                                    ? "rgba(212, 175, 55, 0.08)"
                                                                    : "transparent",
                                                                fontSize: "0.9rem",
                                                                opacity: childBusy ? 0.6 : 1,
                                                            }}
                                                        >
                                                            {childBusy ? (
                                                                <Loader2 size={13} className="cp-spinner" />
                                                            ) : (
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checkedIds.has(child.menuId)}
                                                                    onChange={() => toggleMenu(child)}
                                                                    disabled={childBusy}
                                                                />
                                                            )}
                                                            <span>{child.menuName}</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* ── Right: Summary ───────────────────────────────────────────── */}
                <div className="cp-side">
                    <div className="cp-preview-card">
                        <div className="cp-preview-head">
                            <span className="cp-preview-label">Role Summary</span>
                            <span className="cp-preview-chip">{anyPending ? "Saving" : "Live"}</span>
                        </div>
                        <div className={`cp-preview-name${!selectedRole ? " empty" : ""}`}>
                            {selectedRole?.roleName || "No role selected"}
                        </div>
                        <div className="cp-preview-price-row">
                            <ShieldCheck size={16} style={{ color: selectedRole?.isActive === false ? "#9a9080" : "#22c55e" }} />
                            <span className="cp-preview-amount" style={{ fontSize: "1rem" }}>
                                {selectedRole?.isActive === false ? "Inactive Role" : "Active Role"}
                            </span>
                        </div>
                        <div className="cp-divider-gold" />
                        <div className="cp-preview-meta">
                            <strong>{checkedCount}</strong> of <strong>{totalMenus}</strong> menus accessible
                        </div>
                    </div>

                    <div className="cp-tips-card">
                        <div className="cp-tips-title">✦ How it works</div>
                        <div className="cp-tips-list">
                            {[
                                "Checking a parent menu grants access to all its sub-menus too",
                                "Every toggle saves instantly — no Save button needed",
                                "A dash instead of a checkmark means only some sub-menus are enabled",
                            ].map((tip, i) => (
                                <div className="cp-tip" key={i}>
                                    <span className="cp-tip-arrow">›</span>{tip}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
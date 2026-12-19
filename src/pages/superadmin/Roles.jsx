import React, { useState, useEffect } from "react";
import {
    Sparkles, ChevronRight, Check,
    AlertCircle, Loader2, RefreshCw, X,
    Pencil, Trash2, Users, ShieldCheck, LayoutGrid,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "../../styles/createplan.css";
import "../../styles/plan.css";

// ─────────────────────────────────────────────────────────────────────────────
const ROLE_TIPS = [
    "Full System Access",
    "User & Employee Management",
    "Plan & Billing Control",
    "Reports & Analytics",
];

const INITIAL_FORM = { roleName: "", isActive: "true" };

const ROLE_NAME_MIN = 2;
const ROLE_NAME_MAX = 50;
const ROLE_NAME_PATTERN = /^[A-Za-z0-9&\-\s]+$/;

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
// Delete Confirm Modal
// ─────────────────────────────────────────────────────────────────────────────
function DeleteModal({ role, onConfirm, onCancel, loading }) {
    if (!role) return null;
    return (
        <div className="cp-overlay">
            <div className="cp-modal">
                <div className="cp-modal-icon"><Trash2 size={20} /></div>
                <h3 className="cp-modal-title">Delete Role</h3>
                <p className="cp-modal-desc">
                    Are you sure you want to delete <strong>"{role.roleName}"</strong>?
                    This cannot be undone.
                </p>
                <div className="cp-modal-actions">
                    <button className="cp-modal-cancel" onClick={onCancel} disabled={loading}>
                        Cancel
                    </button>
                    <button className="cp-modal-confirm" onClick={onConfirm} disabled={loading}>
                        {loading ? <><Loader2 size={13} className="cp-spinner" /> Deleting…</> : "Delete"}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export default function Roles() {
    const { createRole, getRoles, updateRole, deleteRole } = useAuth();

    // ── Form state ──────────────────────────────────────────────────────────────
    const [form, setForm] = useState(INITIAL_FORM);
    const [status, setStatus] = useState("idle"); // idle | loading | success | error
    const [errorMsg, setErrorMsg] = useState("");
    const [toast, setToast] = useState(null);

    // ── Field-level validation ──────────────────────────────────────────────────
    const [fieldErrors, setFieldErrors] = useState({}); // { roleName: "message" }
    const [touched, setTouched] = useState({}); // { roleName: true }

    // ── Edit mode ───────────────────────────────────────────────────────────────
    const [editingId, setEditingId] = useState(null); // null = create mode

    // ── Roles list ──────────────────────────────────────────────────────────────
    const [roles, setRoles] = useState([]);
    const [listLoading, setListLoading] = useState(true);
    const [listError, setListError] = useState("");

    // ── Delete modal ────────────────────────────────────────────────────────────
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    // ── Load roles ──────────────────────────────────────────────────────────────
    const loadRoles = async () => {
        setListLoading(true);
        setListError("");
        const result = await getRoles();
        if (result.success) {
            setRoles(result.data);
        } else {
            setListError(result.message);
        }
        setListLoading(false);
    };

    useEffect(() => { loadRoles(); }, []);
    useEffect(() => {
        if (deleteTarget) {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }
    }, [deleteTarget]);

    // ── Toast helper ────────────────────────────────────────────────────────────
    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 4000);
    };

    // ── Validation ──────────────────────────────────────────────────────────────
    const validateRoleName = (rawValue) => {
        const value = rawValue.trim();

        if (!value) {
            return "Role name is required.";
        }
        if (value.length < ROLE_NAME_MIN) {
            return `Role name must be at least ${ROLE_NAME_MIN} characters.`;
        }
        if (value.length > ROLE_NAME_MAX) {
            return `Role name must be under ${ROLE_NAME_MAX} characters.`;
        }
        if (!ROLE_NAME_PATTERN.test(value)) {
            return "Only letters, numbers, spaces, & and - are allowed.";
        }

        const duplicate = roles.some((r) => {
            const id = r.roleId ?? r.id;
            const isSameRow = editingId != null && id === editingId;
            return !isSameRow && r.roleName?.trim().toLowerCase() === value.toLowerCase();
        });
        if (duplicate) {
            return "A role with this name already exists.";
        }

        return "";
    };

    const validateIsActive = (value) => {
        if (value !== "true" && value !== "false") {
            return "Please select a status.";
        }
        return "";
    };

    // Validate the whole form; returns { valid, errors }
    const validateForm = (values) => {
        const errors = {
            roleName: validateRoleName(values.roleName),
            isActive: validateIsActive(values.isActive),
        };
        const valid = Object.values(errors).every((msg) => !msg);
        return { valid, errors };
    };

    // ── Field change ────────────────────────────────────────────────────────────
    const handleChange = (field) => (e) => {
        const value = e.target.value;
        const nextForm = { ...form, [field]: value };
        setForm(nextForm);

        if (status === "error") setStatus("idle");

        // Live-validate only fields the user has already interacted with
        if (touched[field]) {
            const validator = field === "roleName" ? validateRoleName : validateIsActive;
            setFieldErrors((prev) => ({ ...prev, [field]: validator(value) }));
        }
    };

    const handleBlur = (field) => () => {
        setTouched((prev) => ({ ...prev, [field]: true }));
        const validator = field === "roleName" ? validateRoleName : validateIsActive;
        setFieldErrors((prev) => ({ ...prev, [field]: validator(form[field]) }));
    };

    // ── Reset form to CREATE mode ───────────────────────────────────────────────
    const resetForm = () => {
        setForm(INITIAL_FORM);
        setEditingId(null);
        setStatus("idle");
        setErrorMsg("");
        setFieldErrors({});
        setTouched({});
    };

    // ── Click Edit on a row ─────────────────────────────────────────────────────
    const handleEditClick = (role) => {
        setEditingId(role.roleId ?? role.id);
        setForm({
            roleName: role.roleName,
            isActive: role.isActive ? "true" : "false",
        });
        setStatus("idle");
        setErrorMsg("");
        setFieldErrors({});
        setTouched({});
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // ── Submit (create or update) ───────────────────────────────────────────────
    const handleSubmit = async (e) => {
        e?.preventDefault();

        const { valid, errors } = validateForm(form);
        setFieldErrors(errors);
        setTouched({ roleName: true, isActive: true });

        if (!valid) {
            setStatus("error");
            setErrorMsg("Please fix the highlighted fields before continuing.");
            return;
        }

        setStatus("loading");
        setErrorMsg("");

        let result;
        const isActiveBool = form.isActive === "true";
        const trimmedName = form.roleName.trim();

        if (editingId) {
            // UPDATE
            result = await updateRole(editingId, trimmedName, isActiveBool);
        } else {
            // CREATE
            result = await createRole(trimmedName, isActiveBool);
        }

        if (result.success) {
            setStatus("success");
            showToast(
                "success",
                editingId
                    ? `"${trimmedName}" updated successfully!`
                    : `"${trimmedName}" role created successfully!`
            );
            setTimeout(() => {
                resetForm();
                loadRoles(); // refresh list
            }, 1500);
        } else {
            setErrorMsg(result.message);
            setStatus("error");
            showToast("error", result.message);
        }
    };

    const handleRetry = () => {
        setStatus("idle");
        setErrorMsg("");
        handleSubmit();
    };

    // ── Delete confirm ──────────────────────────────────────────────────────────
    const handleDeleteConfirm = async () => {
        setDeleteLoading(true);
        const id = deleteTarget.roleId ?? deleteTarget.id;
        const result = await deleteRole(id);
        if (result.success) {
            showToast("success", `"${deleteTarget.roleName}" deleted.`);
            // If we were editing this role, reset the form
            if (editingId === id) resetForm();
            setDeleteTarget(null);
            loadRoles();
        } else {
            showToast("error", result.message);
            setDeleteTarget(null);
        }
        setDeleteLoading(false);
    };

    // ── Derived ─────────────────────────────────────────────────────────────────
    const isLoading = status === "loading";
    const isSuccess = status === "success";
    const isError = status === "error";
    const isEditing = !!editingId;
    const hasRoleNameError = touched.roleName && !!fieldErrors.roleName;
    const hasIsActiveError = touched.isActive && !!fieldErrors.isActive;

    // ─────────────────────────────────────────────────────────────────────────
    return (
        <div>
            <Toast type={toast?.type} message={toast?.message} onClose={() => setToast(null)} />

            <DeleteModal
                role={deleteTarget}
                onConfirm={handleDeleteConfirm}
                onCancel={() => setDeleteTarget(null)}
                loading={deleteLoading}
            />

            {/* ── Header ────────────────────────────────────────────────────────── */}
            <div className="cp-header">
                <div className="cp-title-block">
                    <div className="cp-eyebrow"><Sparkles size={12} /> Role Management</div>
                    <h1 className="cp-title">
                        {isEditing ? <>Edit <span>Role</span></> : <>Create <span>Role</span></>}
                    </h1>
                    <p className="cp-subtitle">Configure access roles for your tenants</p>
                </div>
                <div className="cp-badge">
                    <span className="cp-badge-dot" />
                    System Active
                </div>
            </div>

            {/* ── Main 2-column layout ──────────────────────────────────────────── */}
            <div className="cp-main">

                {/* ── Left: Form ────────────────────────────────────────────────── */}
                <div className="cp-form-card">

                    {/* Form header — shows Cancel Edit when in edit mode */}
                    <div className="cp-form-top">
                        <div>
                            <h2 className="cp-form-title">
                                {isEditing ? "Edit Role" : "Role Configuration"}
                            </h2>
                            <p className="cp-form-desc">
                                Fields marked <span style={{ color: "var(--c-rose)" }}>*</span> are required.
                            </p>
                        </div>
                        {isEditing && (
                            <button className="cp-cancel-edit" onClick={resetForm} disabled={isLoading}>
                                <X size={13} /> Cancel Edit
                            </button>
                        )}
                    </div>

                    {isError && errorMsg && (
                        <div className="cp-error-banner">
                            <AlertCircle size={15} />
                            <span className="cp-error-text">{errorMsg}</span>
                            <button className="cp-retry-btn" onClick={handleRetry}>
                                <RefreshCw size={12} /> Retry
                            </button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>
                        <div className="cp-fields">
                            <div className="cp-field">
                                <label className="cp-label" htmlFor="cp-roleName">
                                    Role Name <span className="cp-label-req">*</span>
                                </label>
                                <input
                                    id="cp-roleName"
                                    className={`cp-input${hasRoleNameError ? " cp-input--error" : ""}`}
                                    type="text"
                                    placeholder="e.g. Manager"
                                    value={form.roleName}
                                    onChange={handleChange("roleName")}
                                    onBlur={handleBlur("roleName")}
                                    disabled={isLoading}
                                    required
                                    maxLength={ROLE_NAME_MAX}
                                    aria-invalid={hasRoleNameError}
                                    aria-describedby="cp-roleName-hint"
                                    autoComplete="off"
                                />
                                <span
                                    id="cp-roleName-hint"
                                    className="cp-input-hint"
                                    style={hasRoleNameError ? { color: "var(--c-rose)" } : undefined}
                                >
                                    {hasRoleNameError
                                        ? fieldErrors.roleName
                                        : "Letters, numbers, spaces, & and - only (2–50 chars)"}
                                </span>
                            </div>

                            <div className="cp-row">
                                <div className="cp-field">
                                    <label className="cp-label" htmlFor="cp-isActive">
                                        Status <span className="cp-label-req">*</span>
                                    </label>
                                    <select
                                        id="cp-isActive"
                                        className={`cp-input${hasIsActiveError ? " cp-input--error" : ""}`}
                                        value={form.isActive}
                                        onChange={handleChange("isActive")}
                                        onBlur={handleBlur("isActive")}
                                        disabled={isLoading}
                                        required
                                        aria-invalid={hasIsActiveError}
                                        aria-describedby="cp-isActive-hint"
                                    >
                                        <option value="true">Active</option>
                                        <option value="false">Inactive</option>
                                    </select>
                                    <span
                                        id="cp-isActive-hint"
                                        className="cp-input-hint"
                                        style={hasIsActiveError ? { color: "var(--c-rose)" } : undefined}
                                    >
                                        {hasIsActiveError ? fieldErrors.isActive : "Inactive roles can't be assigned"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="cp-divider" />

                        <div className="cp-submit-wrap">
                            <button
                                type="submit"
                                className={`cp-btn${isSuccess ? " success" : ""}${isLoading ? " loading" : ""}${isEditing ? " editing" : ""}`}
                                disabled={isLoading || isSuccess}
                            >
                                {isLoading ? (
                                    <><Loader2 size={15} className="cp-spinner" /> {isEditing ? "Saving…" : "Creating…"}</>
                                ) : isSuccess ? (
                                    <><div className="cp-check-icon"><Check size={13} /></div> {isEditing ? "Role Updated!" : "Role Created!"}</>
                                ) : isEditing ? (
                                    <><Check size={15} /> Save Changes <ChevronRight size={15} /></>
                                ) : (
                                    <><Sparkles size={15} /> Create Role <ChevronRight size={15} /></>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* ── Right: Preview + Tips ──────────────────────────────────────── */}
                <div className="cp-side">
                    <div className="cp-preview-card">
                        <div className="cp-preview-head">
                            <span className="cp-preview-label">Live Preview</span>
                            <span className="cp-preview-chip">{isEditing ? "Editing" : "Preview"}</span>
                        </div>
                        <div className={`cp-preview-name${!form.roleName ? " empty" : ""}`}>
                            {form.roleName || "Role Name"}
                        </div>
                        <div className="cp-preview-price-row">
                            <ShieldCheck size={16} style={{ color: form.isActive === "true" ? "var(--c-green)" : "var(--c-ink-3)" }} />
                            <span className="cp-preview-amount" style={{ fontSize: "1rem" }}>
                                {form.isActive === "true" ? "Active" : "Inactive"}
                            </span>
                        </div>
                        <div className="cp-divider-gold" />
                        <div className="cp-preview-meta">
                            Typical permissions for this tier
                        </div>
                        <div className="cp-features">
                            {ROLE_TIPS.map((f) => (
                                <div className="cp-feature" key={f}>
                                    <div className="cp-feature-check"><Check size={10} /></div>
                                    {f}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="cp-tips-card">
                        <div className="cp-tips-title">✦ Best Practices</div>
                        <div className="cp-tips-list">
                            {[
                                "Use clear names like Admin, HR, or Manager for clarity",
                                "Deactivate a role instead of deleting it when possible",
                                "Review role permissions periodically for security",
                            ].map((tip, i) => (
                                <div className="cp-tip" key={i}>
                                    <span className="cp-tip-arrow">›</span>{tip}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Roles List Table ───────────────────────────────────────────────── */}
            <div className="cp-list-section">

                {/* List header */}
                <div className="cp-list-header">
                    <div>
                        <div className="cp-eyebrow"><LayoutGrid size={12} /> All Roles</div>
                        <h2 className="cp-list-title">Existing Roles</h2>
                    </div>
                    <div className="cp-list-meta">
                        <span className="cp-list-count">{roles.length} role{roles.length !== 1 ? "s" : ""}</span>
                        <button className="cp-refresh-btn" onClick={loadRoles} disabled={listLoading}>
                            <RefreshCw size={13} className={listLoading ? "cp-spinner" : ""} />
                        </button>
                    </div>
                </div>

                {/* Stats strip */}
                {roles.length > 0 && (
                    <div className="cp-stats-strip">
                        <div className="cp-stat">
                            <div className="cp-stat-icon"><LayoutGrid size={14} /></div>
                            <span className="cp-stat-val">{roles.length}</span>
                            <span className="cp-stat-label">Total</span>
                        </div>
                        <div className="cp-stat">
                            <div className="cp-stat-icon"><ShieldCheck size={14} /></div>
                            <span className="cp-stat-val">{roles.filter(r => r.isActive).length}</span>
                            <span className="cp-stat-label">Active</span>
                        </div>
                        <div className="cp-stat">
                            <div className="cp-stat-icon"><ShieldCheck size={14} /></div>
                            <span className="cp-stat-val">{roles.filter(r => !r.isActive).length}</span>
                            <span className="cp-stat-label">Inactive</span>
                        </div>
                        <div className="cp-stat">
                            <div className="cp-stat-icon"><Users size={14} /></div>
                            <span className="cp-stat-val">{roles.filter(r => r.isDeleted).length}</span>
                            <span className="cp-stat-label">Deleted</span>
                        </div>
                    </div>
                )}

                {/* Table card */}
                <div className="cp-table-card">

                    {/* Loading */}
                    {listLoading && (
                        <div className="cp-table-center">
                            <Loader2 size={26} className="cp-spinner cp-spinner-gold" />
                            <p>Loading roles…</p>
                        </div>
                    )}

                    {/* Error */}
                    {!listLoading && listError && (
                        <div className="cp-table-center">
                            <AlertCircle size={26} color="var(--c-rose)" />
                            <p style={{ color: "var(--c-rose)" }}>{listError}</p>
                            <button className="cp-retry-btn cp-mt" onClick={loadRoles}>
                                <RefreshCw size={12} /> Retry
                            </button>
                        </div>
                    )}

                    {/* Empty */}
                    {!listLoading && !listError && roles.length === 0 && (
                        <div className="cp-table-center">
                            <LayoutGrid size={30} style={{ color: "var(--c-ink-3)" }} />
                            <p style={{ color: "var(--c-ink-2)" }}>No roles yet. Create your first role above.</p>
                        </div>
                    )}

                    {/* Table */}
                    {!listLoading && !listError && roles.length > 0 && (
                        <table className="cp-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Role Name</th>
                                    <th>Status</th>
                                    <th>Created On</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {roles.map((role, idx) => {
                                    const id = role.roleId ?? role.id;
                                    const isRowEditing = editingId === id;
                                    return (
                                        <tr key={id ?? idx} className={`cp-tr${isRowEditing ? " cp-tr--active" : ""}`}>
                                            <td className="cp-td-num">{idx + 1}</td>
                                            <td>
                                                <div className="cp-td-name">
                                                    {role.roleName}
                                                    {isRowEditing && <span className="cp-editing-badge">Editing</span>}
                                                </div>
                                            </td>
                                            <td>
                                                {role.isActive
                                                    ? <span className="cp-chip cp-chip--unlimited"><ShieldCheck size={11} /> Active</span>
                                                    : <span className="cp-chip cp-chip--limit"><ShieldCheck size={11} /> Inactive</span>
                                                }
                                            </td>
                                            <td>
                                                <span className="cp-td-price" style={{ fontSize: "0.85rem" }}>
                                                    {role.createdOn
                                                        ? new Date(role.createdOn).toLocaleDateString()
                                                        : "—"}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="cp-td-actions">
                                                    <button
                                                        className="cp-action-btn cp-action-btn--edit"
                                                        onClick={() => handleEditClick(role)}
                                                        title="Edit"
                                                        disabled={isLoading}
                                                    >
                                                        <Pencil size={13} />
                                                    </button>
                                                    <button
                                                        className="cp-action-btn cp-action-btn--delete"
                                                        onClick={() => setDeleteTarget(role)}
                                                        title="Delete"
                                                        disabled={isLoading}
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
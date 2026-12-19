import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, X, Inbox, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "react-toastify";
import { errorMessage } from "../../services/http";
import "./hrms.css";

export * from "./format";

/* ── Layout ─────────────────────────────────────────────────────────── */

export const Page = ({ eyebrow, title, subtitle, actions, children }) => (
  <div className="hx-page">
    <div className="hx-header">
      <div>
        {eyebrow && <div className="hx-eyebrow">{eyebrow}</div>}
        <h1 className="hx-title">{title}</h1>
        {subtitle && <p className="hx-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="hx-actions hx-no-print">{actions}</div>}
    </div>
    {children}
  </div>
);

export const Card = ({ title, actions, children, className = "", style }) => (
  <section className={`hx-card ${className}`} style={style}>
    {(title || actions) && (
      <h2 className="hx-card-title">
        <span>{title}</span>
        {actions && <span className="hx-row">{actions}</span>}
      </h2>
    )}
    {children}
  </section>
);

export const Grid = ({ cols = 4, children, style }) => (
  <div className={`hx-grid hx-grid-${cols}`} style={style}>{children}</div>
);

export const StatCard = ({ icon: Icon, label, value, hint, color }) => (
  <div className="hx-stat">
    {Icon && (
      <div className="hx-stat-icon" style={color ? { color, background: `color-mix(in srgb, ${color} 13%, transparent)` } : undefined}>
        <Icon size={19} />
      </div>
    )}
    <div style={{ minWidth: 0 }}>
      <div className="hx-stat-label">{label}</div>
      <div className="hx-stat-value">{value ?? "—"}</div>
      {hint && <div className="hx-stat-hint">{hint}</div>}
    </div>
  </div>
);

export const Toolbar = ({ children }) => <div className="hx-toolbar hx-no-print">{children}</div>;

/* ── Form controls ──────────────────────────────────────────────────── */

export const Field = ({ label, required, error, children, style }) => (
  <label className="hx-field" style={style}>
    {label && (
      <span className="hx-label">
        {label}
        {required && <span className="hx-req">*</span>}
      </span>
    )}
    {children}
    {error && <span className="hx-error">{error}</span>}
  </label>
);

export const Input = (props) => <input className="hx-input" {...props} />;
export const TextArea = (props) => <textarea className="hx-textarea" {...props} />;

/** options: [{ value, label }] or primitives. */
export const Select = ({ options = [], placeholder, ...props }) => (
  <select className="hx-select" {...props}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options.map((o) => {
      const opt = typeof o === "object" ? o : { value: o, label: o };
      return (
        <option key={String(opt.value)} value={opt.value}>
          {opt.label}
        </option>
      );
    })}
  </select>
);

export const Checkbox = ({ label, ...props }) => (
  <label className="hx-check">
    <input type="checkbox" {...props} />
    {label}
  </label>
);

export const Button = ({ variant = "primary", size, icon: Icon, loading, disabled, children, ...props }) => (
  <button
    type="button"
    className={`hx-btn hx-btn-${variant} ${size === "sm" ? "hx-btn-sm" : ""}`}
    disabled={loading || disabled}
    {...props}
  >
    {loading ? <Loader2 size={15} className="hx-spin" /> : Icon ? <Icon size={15} /> : null}
    {children}
  </button>
);

export const IconButton = ({ icon: Icon, title, ...props }) => (
  <button type="button" className="hx-icon-btn" title={title} aria-label={title} {...props}>
    <Icon size={15} />
  </button>
);

/* ── Feedback ───────────────────────────────────────────────────────── */

export const Spinner = ({ label = "Loading…" }) => (
  <div className="hx-loading">
    <Loader2 size={18} className="hx-spin" /> {label}
  </div>
);

export const Empty = ({ children = "Nothing to show yet." }) => (
  <div className="hx-empty">
    <Inbox size={26} style={{ opacity: 0.5, marginBottom: 6 }} />
    <div>{children}</div>
  </div>
);

const BADGE_COLORS = {
  approved: "green", present: "green", active: "green", locked: "green", paid: "green", p: "green",
  pending: "amber", late: "amber", draft: "amber", l: "amber", halfday: "amber", hd: "amber",
  rejected: "red", absent: "red", inactive: "red", a: "red", resigned: "red", terminated: "red",
  cancelled: "gray", notmarked: "gray", "": "gray",
  leave: "blue", lv: "blue", "on leave": "blue",
  holiday: "violet", h: "violet", weeklyoff: "gray", wo: "gray",
};

const STATUS_LABELS = { HalfDay: "Half day", WeeklyOff: "Weekly off", NotMarked: "Not marked" };

export const Badge = ({ status, color, children }) => {
  const key = String(status ?? "").toLowerCase();
  const tone = color || BADGE_COLORS[key] || "gray";
  return <span className={`hx-badge hx-badge-${tone}`}>{children ?? STATUS_LABELS[status] ?? status ?? "—"}</span>;
};

export const notifySuccess = (msg) => toast.success(msg);
export const notifyError = (errOrMsg, fallback) =>
  toast.error(typeof errOrMsg === "string" ? errOrMsg : errorMessage(errOrMsg, fallback));

/* ── Table ──────────────────────────────────────────────────────────── */

/**
 * columns: [{ key, header, render?: (row, index) => node, align?: "right", width? }]
 * footer: optional array of cells (same length as columns) for a totals row.
 */
export const DataTable = ({ columns, rows, rowKey, loading, empty, footer, onRowClick }) => {
  if (loading) return <div className="hx-table-wrap"><Spinner /></div>;
  if (!rows || rows.length === 0) return <div className="hx-table-wrap"><Empty>{empty}</Empty></div>;
  return (
    <div className="hx-table-wrap">
      <table className="hx-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.align === "right" ? "hx-num" : ""} style={c.width ? { width: c.width } : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={rowKey ? (typeof rowKey === "function" ? rowKey(row) : row[rowKey]) : i}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={onRowClick ? { cursor: "pointer" } : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.align === "right" ? "hx-num" : ""}>
                  {c.render ? c.render(row, i) : row[c.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr>
              {footer.map((cell, i) => (
                <td key={i} className={columns[i]?.align === "right" ? "hx-num" : ""}>{cell}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export const Pager = ({ page, totalPages, totalCount, onChange }) => {
  if (!totalPages || totalPages <= 1) return totalCount ? <div className="hx-pager">{totalCount} records</div> : null;
  return (
    <div className="hx-pager hx-no-print">
      <span>{totalCount} records · page {page} of {totalPages}</span>
      <span className="hx-row">
        <IconButton icon={ChevronLeft} title="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)} />
        <IconButton icon={ChevronRight} title="Next page" disabled={page >= totalPages} onClick={() => onChange(page + 1)} />
      </span>
    </div>
  );
};

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="hx-tabs hx-no-print" role="tablist">
    {tabs.map((t) => {
      const tab = typeof t === "object" ? t : { value: t, label: t };
      return (
        <button
          key={tab.value}
          role="tab"
          aria-selected={value === tab.value}
          className={`hx-tab ${value === tab.value ? "active" : ""}`}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);

/* ── Modal ──────────────────────────────────────────────────────────── */

export const Modal = ({ open, title, onClose, footer, size, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="hx-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`hx-modal ${size === "lg" ? "hx-modal-lg" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="hx-modal-head">
          <h3 className="hx-modal-title">{title}</h3>
          <IconButton icon={X} title="Close" onClick={onClose} />
        </div>
        <div className="hx-modal-body">{children}</div>
        {footer && <div className="hx-modal-foot">{footer}</div>}
      </div>
    </div>
  );
};

/** Prompt for optional remarks, then confirm. onConfirm(remarks) may return a promise. */
export const ConfirmModal = ({ open, title, message, confirmLabel = "Confirm", variant = "primary", withRemarks, onConfirm, onClose }) => {
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setRemarks(""); }, [open]);
  const go = async () => {
    setBusy(true);
    try { await onConfirm(remarks); } finally { setBusy(false); }
  };
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={variant} loading={busy} onClick={go}>{confirmLabel}</Button>
        </>
      }
    >
      {message && <div style={{ fontSize: ".9rem", color: "var(--text-secondary)" }}>{message}</div>}
      {withRemarks && (
        <Field label="Remarks">
          <TextArea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional" />
        </Field>
      )}
    </Modal>
  );
};

/* ── Data hook ──────────────────────────────────────────────────────── */

/**
 * useApi(fetcher, deps) → { data, loading, error, reload, setData }
 * Errors are toasted unless opts.silent. Stale responses are ignored.
 */
export const useApi = (fetcher, deps = [], opts = {}) => {
  const [data, setData] = useState(opts.initial ?? null);
  const [loading, setLoading] = useState(!opts.skip);
  const [error, setError] = useState(null);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (opts.skip) { setLoading(false); return; }
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetcher();
      if (id === seq.current) setData(res);
    } catch (err) {
      if (id === seq.current) {
        setError(err);
        if (!opts.silent) notifyError(err);
      }
    } finally {
      if (id === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload, setData };
};

/** Lookups loaded once per page mount. */
export const toOptions = (list = [], valueKey = "id", labelKey = "name") =>
  list.map((x) => ({ value: x[valueKey], label: x[labelKey] }));

import React from "react";
import "../../styles/superadmin.css";
import "./dashboard.css";

/* Shared pieces for the role dashboards (SuperAdmin, Admin, Manager, Employee). */

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export const firstNameOf = (name) => (name || "").trim().split(/\s+/)[0];

/** The pine panel on top. children: <Figure> elements. */
export const DashHero = ({ title, subtitle, actions, children }) => (
  <section className="dash-hero">
    <div className="dash-hero-top">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="dash-hero-actions">{actions}</div>}
    </div>
    <dl className="dash-figures">{children}</dl>
  </section>
);

export const Figure = ({ label, value, hint, loading }) => (
  <div className="dash-figure">
    <dt>{label}</dt>
    <dd>
      {loading ? <span className="dash-skel dash-skel--figure" /> : <strong>{value}</strong>}
      <span className="dash-figure-hint">{loading ? "\u00a0" : hint}</span>
    </dd>
  </div>
);

export const Panel = ({ title, action, className = "", children }) => (
  <section className={`sa-card dash-panel ${className}`}>
    <header className="dash-panel-head">
      <h2 className="sa-card-title">{title}</h2>
      {action}
    </header>
    {children}
  </section>
);

export const Lines = ({ rows = 3 }) => (
  <div className="dash-lines" aria-hidden="true">
    {Array.from({ length: rows }, (_, i) => <span key={i} className="sa-skel" />)}
  </div>
);

/** The figures a day's attendance is shown with, in a fixed order and colour. */
export const attendanceSegments = (t = {}) => [
  { key: "present", label: "Present", value: t.present || 0, color: "var(--c-green)" },
  { key: "late", label: "Late", value: t.late || 0, color: "var(--c-saffron)" },
  { key: "halfDay", label: "Half day", value: t.halfDay || 0, color: "var(--c-orange)" },
  { key: "onLeave", label: "On leave", value: t.onLeave || 0, color: "var(--c-sky)" },
  { key: "absent", label: "Absent", value: t.absent || 0, color: "var(--c-rose)" },
  { key: "notMarked", label: "Not marked", value: t.notMarked || 0, color: "var(--c-ink-3)" },
];

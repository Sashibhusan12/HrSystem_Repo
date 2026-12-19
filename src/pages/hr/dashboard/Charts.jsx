import React, { useState } from "react";
import { Empty, formatMoney, monthShort, monthName } from "../../../components/hrms";

/* Single-series charts drawn with CSS/SVG. One hue (theme gold) for magnitude;
   text always uses theme text inks; every value is also available as text. */

const GOLD = "var(--gold-primary)";

/** Horizontal bars: items [{ label, value }]. */
export function HBarList({ items, formatValue = (v) => v, empty = "No data yet." }) {
  if (!items?.length) return <Empty>{empty}</Empty>;
  const max = Math.max(...items.map((i) => Number(i.value) || 0), 1);
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: ".6rem" }}>
      {items.map((i) => (
        <li key={i.label} title={`${i.label}: ${formatValue(i.value)}`}>
          <div className="hx-row" style={{ justifyContent: "space-between", fontSize: ".8rem", marginBottom: 4 }}>
            <span style={{ color: "var(--text-primary)" }}>{i.label}</span>
            <span style={{ color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{formatValue(i.value)}</span>
          </div>
          <div className="hx-bar">
            <span style={{ width: `${Math.max(2, ((Number(i.value) || 0) / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * One stacked bar for today's attendance. segments: [{ key, label, value, color }].
 * Status colours are paired with a text legend (label + count), never colour alone.
 */
export function StackedStatusBar({ segments }) {
  const total = segments.reduce((s, x) => s + (Number(x.value) || 0), 0);
  if (!total) return <Empty>No employees to report on today.</Empty>;
  const visible = segments.filter((s) => Number(s.value) > 0);
  return (
    <div>
      <div
        role="img"
        aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}
        style={{ display: "flex", gap: 2, height: 14, borderRadius: 4, overflow: "hidden", background: "var(--navy-border)" }}
      >
        {visible.map((s) => (
          <span key={s.key} title={`${s.label}: ${s.value}`} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />
        ))}
      </div>
      <ul style={{ listStyle: "none", padding: 0, margin: ".8rem 0 0", display: "flex", flexWrap: "wrap", gap: ".5rem 1.1rem", fontSize: ".8rem" }}>
        {segments.map((s) => (
          <li key={s.key} className="hx-row" style={{ gap: 6 }}>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, background: s.color, display: "inline-block" }} />
            <span style={{ color: "var(--text-secondary)" }}>{s.label}</span>
            <strong style={{ color: "var(--text-primary)" }}>{s.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Columns for the payroll trend: points [{ year, month, totalNet, status }], oldest first. */
export function PayrollTrend({ points }) {
  const [hover, setHover] = useState(null);
  if (!points?.length) return <Empty>No payroll runs yet.</Empty>;

  const W = 560, H = 200, padL = 8, padR = 8, padT = 24, padB = 28;
  const max = Math.max(...points.map((p) => Number(p.totalNet) || 0), 1);
  const slot = (W - padL - padR) / points.length;
  const barW = Math.min(44, slot * 0.55);
  const plotH = H - padT - padB;
  const last = points.length - 1;

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Net payroll for the last runs" style={{ display: "block", overflow: "visible" }}>
        <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="var(--navy-border)" strokeWidth="1" />
        {points.map((p, i) => {
          const v = Number(p.totalNet) || 0;
          const h = Math.max(2, (v / max) * plotH);
          const x = padL + slot * i + (slot - barW) / 2;
          const y = H - padB - h;
          const r = Math.min(4, barW / 2, h);
          // Rounded top only, square at the baseline.
          const d = `M${x},${H - padB} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${H - padB} Z`;
          const active = hover === i;
          return (
            <g key={`${p.year}-${p.month}`}>
              <path d={d} fill={GOLD} opacity={hover === null || active ? (p.status === "Locked" ? 1 : 0.55) : 0.35} />
              <text x={x + barW / 2} y={H - padB + 17} textAnchor="middle" fontSize="11" fill="var(--text-secondary)">
                {monthShort(p.month)}
              </text>
              {(i === last || active) && (
                <text x={x + barW / 2} y={y - 7} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--text-primary)">
                  {formatMoney(v).replace(/\.00$/, "")}
                </text>
              )}
              {/* Hit target larger than the mark. */}
              <rect
                x={padL + slot * i} y={padT - 10} width={slot} height={plotH + 10}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          style={{
            position: "absolute", top: 0, right: 0, background: "var(--navy-card)", border: "1px solid var(--navy-border)",
            borderRadius: 8, padding: ".4rem .6rem", fontSize: ".78rem", color: "var(--text-primary)", pointerEvents: "none",
          }}
        >
          <div style={{ color: "var(--text-secondary)" }}>{monthName(points[hover].month)} {points[hover].year} · {points[hover].status}</div>
          <strong>{formatMoney(points[hover].totalNet)}</strong>
        </div>
      )}
      <div className="hx-muted" style={{ fontSize: ".72rem", marginTop: ".4rem" }}>Faded columns are draft runs.</div>
    </div>
  );
}

import React, { useMemo } from "react";
import { Empty } from "../../../components/hrms";
import { hhmm, hoursText, isoDay, wallDate } from "../../../services/attendanceSessionsApi";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_CODES = [
  ["P", "Present"], ["L", "Late"], ["HD", "Half day"], ["A", "Absent"],
  ["LV", "Leave"], ["H", "Holiday"], ["WO", "Weekly off"],
];
const LABEL = Object.fromEntries(DAY_CODES);

/** Month grid coloured by day code. Past days and today open the day drawer. */
export default function MonthCalendar({ month, todayIso, selected, onPick }) {
  const cells = useMemo(() => {
    const days = month?.days || [];
    if (days.length === 0) return [];
    const byDay = Object.fromEntries((month.cells || []).map((c) => [c.day, c]));
    const first = wallDate(days[0].date);
    const blanks = Array.from({ length: first ? first.getDay() : 0 }, (_, i) => ({ blank: true, key: `b${i}` }));
    return [...blanks, ...days.map((d) => ({ ...d, iso: isoDay(d.date), cell: byDay[d.day] || {}, key: d.day }))];
  }, [month]);

  if (cells.length === 0) return <Empty>No attendance data for this month.</Empty>;

  return (
    <>
      <div className="att-cal">
        {WEEKDAYS.map((w) => <div key={w} className="att-cal-head">{w}</div>)}
        {cells.map((c) => {
          if (c.blank) return <div key={c.key} className="att-cal-cell blank" aria-hidden="true" />;
          const code = c.cell.code || "";
          const future = c.iso > todayIso;
          const label = `${c.day}${code ? `, ${LABEL[code] || code}` : ""}${c.holidayName ? `, ${c.holidayName}` : ""}`;
          return (
            <button
              key={c.key}
              type="button"
              className={`att-cal-cell ${code ? `c-${code}` : ""} ${c.iso === todayIso ? "today" : ""} ${selected === c.iso ? "selected" : ""}`}
              disabled={future}
              aria-label={label}
              title={c.holidayName || undefined}
              onClick={() => onPick(c.iso)}
            >
              <span className="att-cal-day">
                <span>{c.day}</span>
                {code && <span className={`ess-code ess-code-${code}`}>{code}</span>}
              </span>
              {c.cell.checkIn && (
                <span className="att-cal-time">{hhmm(c.cell.checkIn)}{c.cell.checkOut ? ` – ${hhmm(c.cell.checkOut)}` : ""}</span>
              )}
              {c.cell.workMinutes > 0 && <span className="att-cal-time strong">{hoursText(c.cell.workMinutes)}</span>}
              {c.isHoliday && c.holidayName && <span className="att-cal-time">{c.holidayName}</span>}
            </button>
          );
        })}
      </div>
      <div className="ess-legend" style={{ marginTop: ".9rem" }}>
        {DAY_CODES.map(([code, label]) => (
          <span key={code}><span className={`ess-code ess-code-${code}`}>{code}</span>{label}</span>
        ))}
        <span><span className="att-missed">Missed</span>Missed check-out</span>
      </div>
    </>
  );
}

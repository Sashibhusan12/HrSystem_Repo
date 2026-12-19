import React, { useMemo, useState } from "react";
import {
  Page, Card, Grid, StatCard, Toolbar, Field, Select, Spinner, Empty,
  MONTHS, yearOptions, parseDate, formatTime, minutesToHm, toISODate, formatNumber,
} from "../../components/hrms";
import { CheckCircle2, AlarmClock, CircleSlash, Plane, MinusCircle, TrendingDown } from "lucide-react";
import { attendanceApi } from "../../services/hrmsApi";
import { useEssApi, NotLinked, PunchCard } from "./essShared";
import "./ess.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LEGEND = [
  ["P", "Present"], ["L", "Late"], ["HD", "Half day"], ["A", "Absent"],
  ["LV", "Leave"], ["H", "Holiday"], ["WO", "Weekly off"],
];

const MonthCalendar = ({ month }) => {
  const todayIso = toISODate(new Date());
  const cells = useMemo(() => {
    const days = month?.days || [];
    if (days.length === 0) return [];
    const byDay = Object.fromEntries((month.cells || []).map((c) => [c.day, c]));
    const first = parseDate(days[0].date);
    const blanks = Array.from({ length: first ? first.getDay() : 0 }, (_, i) => ({ blank: true, key: `b${i}` }));
    return [
      ...blanks,
      ...days.map((d) => ({ ...d, cell: byDay[d.day] || {}, key: d.day })),
    ];
  }, [month]);

  if (cells.length === 0) return <Empty>No attendance data for this month.</Empty>;

  return (
    <>
      <div className="ess-cal">
        {WEEKDAYS.map((w) => <div key={w} className="ess-cal-head">{w}</div>)}
        {cells.map((c) => {
          if (c.blank) return <div key={c.key} className="ess-cal-cell blank" aria-hidden="true" />;
          const code = c.cell.code || "";
          const isToday = toISODate(parseDate(c.date)) === todayIso;
          return (
            <div
              key={c.key}
              className={`ess-cal-cell ${code ? `c-${code}` : ""} ${isToday ? "today" : ""}`}
              title={c.holidayName || undefined}
            >
              <div className="ess-cal-day">
                <span>{c.day}</span>
                {code && <span className={`ess-code ess-code-${code}`}>{code}</span>}
              </div>
              {c.cell.checkIn && (
                <div className="ess-cal-time">
                  {formatTime(c.cell.checkIn)}{c.cell.checkOut ? ` – ${formatTime(c.cell.checkOut)}` : ""}
                </div>
              )}
              {c.cell.workMinutes > 0 && <div className="ess-cal-time">{minutesToHm(c.cell.workMinutes)}</div>}
              {c.isHoliday && c.holidayName && <div className="ess-cal-time">{c.holidayName}</div>}
            </div>
          );
        })}
      </div>
      <div className="ess-legend" style={{ marginTop: ".9rem" }}>
        {LEGEND.map(([code, label]) => (
          <span key={code}><span className={`ess-code ess-code-${code}`}>{code}</span>{label}</span>
        ))}
      </div>
    </>
  );
};

export default function MyAttendance() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const today = useEssApi(() => attendanceApi.myToday(), []);
  const monthData = useEssApi(() => attendanceApi.myMonth(year, month), [year, month]);

  if (today.notLinked || monthData.notLinked) return <NotLinked />;

  const reloadAll = async () => {
    await today.reload();
    if (year === now.getFullYear() && month === now.getMonth() + 1) await monthData.reload();
  };

  const s = monthData.data?.summary || {};

  return (
    <Page eyebrow="My Workspace" title="My Attendance" subtitle="Check in and out, and review your monthly attendance.">
      <div className="hx-grid ess-split">
        <PunchCard today={today.data} loading={today.loading} onChanged={reloadAll} />

        <Card title="Month summary">
          <Toolbar>
            <Field label="Month">
              <Select value={month} onChange={(e) => setMonth(Number(e.target.value))}
                options={MONTHS.map((m, i) => ({ value: i + 1, label: m }))} />
            </Field>
            <Field label="Year">
              <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={yearOptions(3, 0)} />
            </Field>
          </Toolbar>
          <Grid cols={3} style={{ marginTop: "1rem" }}>
            <StatCard icon={CheckCircle2} label="Present" value={s.present ?? 0} color="var(--c-green)" />
            <StatCard icon={AlarmClock} label="Late" value={s.late ?? 0} color="var(--c-saffron)" />
            <StatCard icon={MinusCircle} label="Half day" value={s.halfDay ?? 0} color="var(--c-orange)" />
            <StatCard icon={CircleSlash} label="Absent" value={s.absent ?? 0} color="var(--c-rose)" />
            <StatCard icon={Plane} label="Leave" value={formatNumber(s.leave ?? 0, 1)} color="var(--c-sky)" />
            <StatCard icon={TrendingDown} label="Loss of pay" value={formatNumber(s.lopDays ?? 0, 1)} hint="days" color="var(--c-rose)" />
          </Grid>
        </Card>
      </div>

      <Card title="Calendar">
        {monthData.loading && !monthData.data ? <Spinner /> : <MonthCalendar month={monthData.data} />}
      </Card>
    </Page>
  );
}

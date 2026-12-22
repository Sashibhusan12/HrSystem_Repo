import React, { useCallback, useMemo, useState } from "react";
import { CheckCircle2, AlarmClock, CircleSlash, Plane, MinusCircle, Timer, Download, PencilLine } from "lucide-react";
import {
  Page, Card, Grid, StatCard, Toolbar, Field, Select, Spinner, Button, Tabs, useApi,
  MONTHS, yearOptions, formatNumber, toISODate,
} from "../../components/hrms";
import { attendanceApi } from "../../services/hrmsApi";
import { errorMessage } from "../../services/http";
import { attendanceSessionsApi, wallDate, isoDay, addDays, hoursText } from "../../services/attendanceSessionsApi";
import { useEssApi, NotLinked } from "./essShared";
import TodayPanel from "./attendance/TodayPanel";
import MonthCalendar from "./attendance/MonthCalendar";
import DayDrawer from "./attendance/DayDrawer";
import HistoryList from "./attendance/HistoryList";
import MyCorrections from "./attendance/MyCorrections";
import CorrectionModal from "./attendance/CorrectionModal";
import ExportModal from "./attendance/ExportModal";
import "./ess.css";
import "./attendance/attendance.css";

const pad = (n) => String(n).padStart(2, "0");
const monthRange = (year, month, todayIso) => {
  const from = `${year}-${pad(month)}-01`;
  const end = `${year}-${pad(month)}-${pad(new Date(year, month, 0).getDate())}`;
  return { from, to: end > todayIso ? todayIso : end };
};

export default function MyAttendance() {
  const local = new Date();
  const [year, setYear] = useState(local.getFullYear());
  const [month, setMonth] = useState(local.getMonth() + 1);
  const [tab, setTab] = useState("calendar");
  const [openDay, setOpenDay] = useState(null);
  const [ask, setAsk] = useState(null);         // { date, sessionId } while the correction form is open
  const [exporting, setExporting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [range, setRange] = useState(() => monthRange(local.getFullYear(), local.getMonth() + 1, toISODate(local)));

  const today = useEssApi(() => attendanceApi.myToday(), []);
  const monthData = useEssApi(() => attendanceApi.myMonth(year, month), [year, month]);
  const settings = useApi(() => attendanceSessionsApi.settings(), [], { silent: true });

  // Company time from the server (falls back to the browser clock).
  const serverNow = today.data?.serverNow;
  const offsetMs = useMemo(() => {
    const s = wallDate(serverNow);
    return s ? s.getTime() - Date.now() : 0;
  }, [serverNow]);
  const getNow = useCallback(() => new Date(Date.now() + offsetMs), [offsetMs]);
  const todayIso = isoDay(serverNow) || toISODate(local);
  const exportRange = useMemo(() => monthRange(year, month, todayIso), [year, month, todayIso]);

  const backDays = settings.data?.correctionBackDays ?? null;
  const minAskDate = backDays !== null ? addDays(todayIso, -Number(backDays)) : null;
  const canAskFor = (d) => !!d && d <= todayIso && (!minAskDate || d >= minAskDate);

  const closeDay = useCallback(() => setOpenDay(null), []);

  if (today.notLinked || monthData.notLinked) return <NotLinked />;

  const reloadAll = async () => {
    await today.reload();
    if (`${year}-${pad(month)}` === todayIso.slice(0, 7)) await monthData.reload();
    setReloadKey((k) => k + 1);
  };

  const m = monthData.data;
  const s = m?.summary || {};

  return (
    <Page
      eyebrow="My Workspace"
      title="My Attendance"
      subtitle="Check in and out, see every session, and ask for a correction."
      actions={
        <>
          <Button variant="ghost" icon={Download} onClick={() => setExporting(true)}>Export</Button>
          <Button variant="ghost" icon={PencilLine} onClick={() => setAsk({ date: todayIso })}>Ask for correction</Button>
        </>
      }
    >
      <div className="hx-grid ess-split">
        <TodayPanel today={today.data} loading={today.loading} error={today.error} onChanged={reloadAll} />

        <Card title="Month summary">
          <Toolbar>
            <Field label="Month">
              <Select value={month} onChange={(e) => setMonth(Number(e.target.value))}
                options={MONTHS.map((name, i) => ({ value: i + 1, label: name }))} />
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
            <StatCard
              icon={Timer}
              label="Total hours"
              value={hoursText(m?.totalWorkedMinutes ?? 0)}
              hint={Number(s.lopDays) > 0 ? `Loss of pay: ${formatNumber(s.lopDays, 1)} days` : undefined}
              color="var(--c-jade)"
            />
          </Grid>
        </Card>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "calendar", label: "Calendar" },
          { value: "list", label: "List" },
          { value: "corrections", label: "My corrections" },
        ]}
      />

      {tab === "calendar" && (
        <Card
          title={`${MONTHS[month - 1]} ${year}`}
          actions={<span className="hx-muted" style={{ textTransform: "none", letterSpacing: 0, fontSize: ".78rem" }}>Click a day to see its sessions</span>}
        >
          {monthData.loading && !m ? (
            <Spinner />
          ) : monthData.error && !m ? (
            <div className="att-alert" role="alert">{errorMessage(monthData.error, "Could not load this month.")}</div>
          ) : (
            <MonthCalendar month={m} todayIso={todayIso} selected={openDay} onPick={setOpenDay} />
          )}
        </Card>
      )}

      {tab === "list" && (
        <Card>
          <HistoryList range={range} onRangeChange={setRange} todayIso={todayIso} onOpenDay={setOpenDay} reloadKey={reloadKey} />
        </Card>
      )}

      {tab === "corrections" && (
        <Card>
          <MyCorrections onAsk={() => setAsk({ date: todayIso })} reloadKey={reloadKey} onChanged={() => setReloadKey((k) => k + 1)} />
        </Card>
      )}

      {openDay && (
        <DayDrawer
          date={openDay}
          reloadKey={reloadKey}
          canAsk={canAskFor(openDay)}
          askHint={backDays !== null ? `You can ask for corrections only for the last ${backDays} day(s).` : "You cannot ask for this day."}
          onAsk={(sessionId) => setAsk({ date: openDay, sessionId })}
          onClose={closeDay}
        />
      )}

      <CorrectionModal
        open={!!ask}
        date={ask?.date}
        sessionId={ask?.sessionId}
        todayIso={todayIso}
        getNow={getNow}
        backDays={backDays}
        onClose={() => setAsk(null)}
        onSaved={() => { setAsk(null); setReloadKey((k) => k + 1); }}
      />

      <ExportModal
        open={exporting}
        initialRange={exportRange}
        todayIso={todayIso}
        employee={m}
        onClose={() => setExporting(false)}
      />
    </Page>
  );
}

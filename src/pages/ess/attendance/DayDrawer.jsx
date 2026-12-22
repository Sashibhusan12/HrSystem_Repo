import React, { useEffect, useRef } from "react";
import { X, PencilLine } from "lucide-react";
import { Button, Badge, Spinner, useApi } from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { attendanceSessionsApi, hhmm, hoursText, dayLabelYear, isoDay } from "../../../services/attendanceSessionsApi";
import { CorrectionTimes } from "./MyCorrections";

/** Side drawer with one day: sessions, totals, holiday / leave and correction requests. */
export default function DayDrawer({ date, canAsk, askHint, onAsk, onClose, reloadKey }) {
  const closeRef = useRef(null);
  const { data, loading, error } = useApi(() => attendanceSessionsApi.myDay(date), [date, reloadKey], { silent: true });

  useEffect(() => {
    // A modal above the drawer (the correction form) handles Escape itself.
    const onKey = (e) => e.key === "Escape" && !document.querySelector(".hx-modal-backdrop") && onClose();
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const d = data;
  const sessions = d?.sessions || [];
  const pending = (d?.corrections || []).some((c) => c.status === "Pending");

  return (
    <div className="att-drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="att-drawer" role="dialog" aria-modal="true" aria-label={`Attendance on ${dayLabelYear(date)}`}>
        <div className="att-drawer-head">
          <div>
            <div className="att-drawer-title">{dayLabelYear(date)}</div>
            {d && (
              <div className="hx-row" style={{ marginTop: ".35rem" }}>
                <Badge status={d.status} />
                {d.hasMissed && <span className="att-missed">Missed check-out</span>}
              </div>
            )}
          </div>
          <button ref={closeRef} type="button" className="hx-icon-btn" aria-label="Close" title="Close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="att-drawer-body">
          {loading && !d ? (
            <Spinner />
          ) : error ? (
            <div className="att-alert" role="alert">{errorMessage(error, "Could not load this day.")}</div>
          ) : d ? (
            <>
              {d.holidayName && <div className="att-note att-note-h">Holiday: {d.holidayName}</div>}
              {d.leaveTypeName && <div className="att-note att-note-lv">On leave: {d.leaveTypeName}</div>}

              <div className="att-drawer-total">{hoursText(d.workedMinutes)}</div>
              <dl className="att-kv">
                <dt>First in</dt><dd>{hhmm(d.firstIn)}</dd>
                <dt>Last out</dt><dd>{hhmm(d.lastOut)}</dd>
                <dt>Late</dt><dd>{d.lateMinutes ? `${d.lateMinutes} min` : "—"}</dd>
                <dt>Overtime</dt><dd>{d.overtimeMinutes ? hoursText(d.overtimeMinutes) : "—"}</dd>
              </dl>
              {d.remarks && <div className="hx-muted" style={{ fontSize: ".82rem" }}>Note: {d.remarks}</div>}

              <div>
                <div className="att-section-title">Sessions</div>
                {sessions.length === 0 ? (
                  <div className="hx-muted" style={{ fontSize: ".85rem" }}>No sessions on this day.</div>
                ) : (
                  <table className="att-mini-table">
                    <thead><tr><th>In</th><th>Out</th><th className="hx-num">Time</th>{canAsk && !pending && <th aria-label="Actions" />}</tr></thead>
                    <tbody>
                      {sessions.map((s, i) => (
                        <tr key={s.sessionId && !s.legacy ? s.sessionId : `l${i}`}>
                          <td>{hhmm(s.checkIn)}</td>
                          <td>
                            {s.checkOut ? hhmm(s.checkOut) : <span className="hx-muted">Open</span>}
                            {s.checkOut && isoDay(s.checkOut) !== isoDay(date) && <span className="hx-sub">next day</span>}
                            {s.isMissed && <span className="att-missed" style={{ marginLeft: 6 }}>Missed</span>}
                            {s.closeReason === "HR" && <span className="hx-sub">Fixed by HR</span>}
                          </td>
                          <td className="hx-num"><b>{hoursText(s.minutes)}</b></td>
                          {canAsk && !pending && (
                            <td className="hx-num">
                              {s.sessionId && !s.legacy && (
                                <button type="button" className="att-link" onClick={() => onAsk(s.sessionId)}>Fix</button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {(d.corrections || []).length > 0 && (
                <div>
                  <div className="att-section-title">Correction requests</div>
                  <ul className="att-corr-list">
                    {d.corrections.map((c) => (
                      <li key={c.correctionId}>
                        <div className="hx-row" style={{ justifyContent: "space-between" }}>
                          <CorrectionTimes c={c} />
                          <Badge status={c.status} />
                        </div>
                        <div className="hx-muted" style={{ fontSize: ".8rem" }}>{c.reason}</div>
                        {c.approverRemarks && <div style={{ fontSize: ".8rem" }}>{c.approverName ? `${c.approverName}: ` : ""}{c.approverRemarks}</div>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : null}
        </div>

        <div className="att-drawer-foot">
          <Button icon={PencilLine} variant="ghost" disabled={!canAsk || pending || !!error} onClick={() => onAsk()} style={{ width: "100%" }}>
            Ask for correction
          </Button>
          {(pending || !canAsk) && (
            <div className="hx-muted" style={{ fontSize: ".78rem", marginTop: ".4rem", textAlign: "center" }}>
              {pending ? "You already have a pending request for this day." : askHint}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FileSpreadsheet, Printer } from "lucide-react";
import { Modal, Button, Field, Input, notifyError, notifySuccess } from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { fetchAllPages } from "../../../services/paging";
import {
  attendanceSessionsApi, downloadBlob, blobErrorMessage, hhmm, hoursText, dayLabel, dayLabelYear, isoDay,
} from "../../../services/attendanceSessionsApi";

const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

/** Clean printable table of the chosen range. Hidden on screen; only it prints while body has .att-printing. */
const PrintView = ({ from, to, rows, employee }) => {
  const total = rows.reduce((s, r) => s + (Number(r.workedMinutes) || 0), 0);
  const count = (codes) => rows.filter((r) => codes.includes(r.code)).length;
  return (
    <div className="att-print-root">
      <h1>Attendance report</h1>
      <div className="att-print-meta">
        {employee?.fullName && <span><b>{employee.fullName}</b>{employee.employeeCode ? ` (${employee.employeeCode})` : ""}</span>}
        {employee?.departmentName && <span>{employee.departmentName}</span>}
        <span>{dayLabelYear(from)} to {dayLabelYear(to)}</span>
      </div>
      <div className="att-print-sum">
        <span>Present: <b>{count(["P"])}</b></span>
        <span>Late: <b>{count(["L"])}</b></span>
        <span>Half day: <b>{count(["HD"])}</b></span>
        <span>Absent: <b>{count(["A"])}</b></span>
        <span>Leave: <b>{count(["LV"])}</b></span>
        <span>Total hours: <b>{hoursText(total)}</b></span>
      </div>
      <table>
        <thead>
          <tr><th>Day</th><th>Status</th><th>First in</th><th>Last out</th><th>Sessions</th><th>Worked</th><th>Late</th><th>Note</th></tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={isoDay(r.date)}>
              <td>{dayLabel(r.date)}</td>
              <td>{r.status}{r.hasMissed ? " · Missed check-out" : ""}</td>
              <td>{hhmm(r.firstIn)}</td>
              <td>{hhmm(r.lastOut)}</td>
              <td>{r.sessionsCount || ""}</td>
              <td>{r.workedMinutes ? hoursText(r.workedMinutes) : ""}</td>
              <td>{r.lateMinutes ? `${r.lateMinutes}m` : ""}</td>
              <td>{r.holidayName || r.leaveTypeName || r.remarks || ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/** Choose a range, then download Excel (from the API) or print / save as PDF. */
export default function ExportModal({ open, initialRange, todayIso, employee, onClose }) {
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [print, setPrint] = useState(null); // rows to print

  useEffect(() => {
    if (open) { setFrom(initialRange.from); setTo(initialRange.to); setErr(""); }
  }, [open, initialRange.from, initialRange.to]);

  // Print once the print view is in the page, then clean up.
  useEffect(() => {
    if (!print) return undefined;
    const done = () => { document.body.classList.remove("att-printing"); setPrint(null); };
    document.body.classList.add("att-printing");
    window.addEventListener("afterprint", done);
    const t = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(t); window.removeEventListener("afterprint", done); document.body.classList.remove("att-printing"); };
  }, [print]);

  const check = () => {
    if (!from || !to) return "Choose both dates.";
    if (from > to) return "The start date must be before the end date.";
    if (daysBetween(from, to) > 365) return "Choose at most 366 days.";
    return "";
  };

  const excel = async () => {
    const problem = check();
    setErr(problem);
    if (problem) return;
    setBusy("excel");
    try {
      const { blob, fileName } = await attendanceSessionsApi.myExport(from, to);
      downloadBlob(blob, fileName);
      notifySuccess("Excel file downloaded.");
      onClose();
    } catch (e) {
      setErr(await blobErrorMessage(e));
    } finally {
      setBusy("");
    }
  };

  const pdf = async () => {
    const problem = check();
    setErr(problem);
    if (problem) return;
    setBusy("pdf");
    try {
      const { data } = await fetchAllPages(
        (p) => attendanceSessionsApi.myHistory({ from, to, page: p.pageNumber, pageSize: p.pageSize }),
        {},
        { pageSize: 100, maxRecords: 400 }
      );
      onClose();
      setPrint({ rows: data, from, to });
    } catch (e) {
      const msg = errorMessage(e, "Could not load the days to print.");
      setErr(msg);
      notifyError(msg);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <Modal
        open={open}
        title="Export my attendance"
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button variant="ghost" icon={Printer} loading={busy === "pdf"} disabled={!!busy} onClick={pdf}>PDF / print</Button>
            <Button icon={FileSpreadsheet} loading={busy === "excel"} disabled={!!busy} onClick={excel}>Excel</Button>
          </>
        }
      >
        {err && <div className="att-alert" role="alert">{err}</div>}
        <div className="att-two">
          <Field label="From" required><Input type="date" value={from} max={to || todayIso} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To" required><Input type="date" value={to} min={from} max={todayIso} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <div className="hx-muted" style={{ fontSize: ".8rem" }}>
          Excel has two sheets: days and sessions. For PDF, choose "Save as PDF" in the print window.
        </div>
      </Modal>
      {print && createPortal(<PrintView from={print.from} to={print.to} rows={print.rows} employee={employee} />, document.body)}
    </>
  );
}

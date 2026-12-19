import React, { useMemo, useState } from "react";
import {
  ChevronLeft, ChevronRight, UserCheck, Clock, AlertTriangle, UserX, Plane, HelpCircle,
  Pencil, Trash2, CheckCheck, XCircle, ScanFace,
} from "lucide-react";
import { attendanceApi } from "../../services/hrmsApi";
import {
  Page, Card, Grid, StatCard, Toolbar, Field, Input, Select, Button, IconButton, Badge,
  DataTable, ConfirmModal, useApi, notifyError, notifySuccess, toOptions,
  todayISO, toISODate, parseDate, formatTime, minutesToHm,
} from "../../components/hrms";
import useLookups from "../leave/useLookups";
import MarkAttendanceModal from "./MarkAttendanceModal";
import EvidenceModal from "./EvidenceModal";

const EDITABLE = ["Present", "Late", "HalfDay", "Absent", "NotMarked"];

const shiftDate = (iso, days) => {
  const d = parseDate(iso) || new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export default function DailyAttendance() {
  const [date, setDate] = useState(todayISO());
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(new Set());
  const [editRow, setEditRow] = useState(null);
  const [deleteRow, setDeleteRow] = useState(null);
  const [evidenceRow, setEvidenceRow] = useState(null);
  const [bulkBusy, setBulkBusy] = useState("");
  const { masters } = useLookups();

  const { data, loading, reload } = useApi(
    () => attendanceApi.daily({ date, departmentId }),
    [date, departmentId],
    { initial: [] }
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data || [];
    if (!q) return list;
    return list.filter(
      (r) => r.fullName?.toLowerCase().includes(q) || r.employeeCode?.toLowerCase().includes(q)
    );
  }, [data, search]);

  const stats = useMemo(() => {
    const s = { Present: 0, Late: 0, HalfDay: 0, Absent: 0, Leave: 0, NotMarked: 0 };
    (data || []).forEach((r) => { if (s[r.status] !== undefined) s[r.status] += 1; });
    return s;
  }, [data]);

  const selectable = rows.filter((r) => r.status === "NotMarked");
  const allSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.employeeId));

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(selectable.map((r) => r.employeeId)));

  const refresh = () => { setSelected(new Set()); reload(); };

  const changeDate = (d) => { setSelected(new Set()); setDate(d); };

  const bulkMark = async (status) => {
    if (selected.size === 0) return;
    setBulkBusy(status);
    try {
      const res = await attendanceApi.bulkMark({ date, status, employeeIds: [...selected] });
      notifySuccess(`Marked ${res?.updated ?? selected.size} employee(s) as ${status}.`);
      refresh();
    } catch (err) {
      notifyError(err, "Bulk mark failed.");
    } finally {
      setBulkBusy("");
    }
  };

  const confirmDelete = async () => {
    try {
      await attendanceApi.remove(deleteRow.attendanceId);
      notifySuccess("Attendance record deleted.");
      setDeleteRow(null);
      refresh();
    } catch (err) {
      notifyError(err, "Failed to delete record.");
    }
  };

  const isFuture = date > todayISO();

  const columns = [
    {
      key: "sel",
      header: (
        <input
          type="checkbox"
          aria-label="Select all not-marked"
          checked={allSelected}
          disabled={selectable.length === 0 || isFuture}
          onChange={toggleAll}
        />
      ),
      width: 36,
      render: (r) =>
        r.status === "NotMarked" ? (
          <input
            type="checkbox"
            aria-label={`Select ${r.fullName}`}
            checked={selected.has(r.employeeId)}
            disabled={isFuture}
            onChange={() => toggle(r.employeeId)}
          />
        ) : null,
    },
    {
      key: "employee",
      header: "Employee",
      render: (r) => (
        <>
          {r.fullName}
          <span className="hx-sub">{r.employeeCode}{r.departmentName ? ` · ${r.departmentName}` : ""}</span>
        </>
      ),
    },
    {
      key: "shift",
      header: "Shift",
      render: (r) =>
        r.shiftName ? (
          <>
            {r.shiftName}
            <span className="hx-sub">{formatTime(r.shiftStart)}–{formatTime(r.shiftEnd)}</span>
          </>
        ) : <span className="hx-muted">—</span>,
    },
    { key: "checkIn", header: "Check-in", render: (r) => formatTime(r.checkIn) },
    { key: "checkOut", header: "Check-out", render: (r) => formatTime(r.checkOut) },
    { key: "work", header: "Worked", align: "right", render: (r) => minutesToHm(r.workMinutes) },
    { key: "late", header: "Late", align: "right", render: (r) => (r.lateMinutes ? `${r.lateMinutes}m` : "—") },
    {
      key: "verify",
      header: "Verification",
      render: (r) =>
        r.hasEvidence ? (
          <button type="button" className="hx-btn hx-btn-ghost hx-btn-sm" onClick={() => setEvidenceRow(r)} title="View selfies and location">
            <ScanFace size={13} />
            {r.checkInDistanceMeters !== null && r.checkInDistanceMeters !== undefined ? `${r.checkInDistanceMeters} m` : "Face"}
            {r.checkOutDistanceMeters !== null && r.checkOutDistanceMeters !== undefined ? ` / ${r.checkOutDistanceMeters} m` : ""}
          </button>
        ) : r.checkIn ? (
          <span className="hx-muted" style={{ fontSize: ".78rem" }}>{r.source === "Web" ? "Self (no evidence)" : "Entered by HR"}</span>
        ) : (
          <span className="hx-muted">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <>
          <Badge status={r.status} />
          {r.leaveTypeName && <span className="hx-sub">{r.leaveTypeName}</span>}
          {r.remarks && <span className="hx-sub" title={r.remarks}>{r.remarks.length > 30 ? `${r.remarks.slice(0, 30)}…` : r.remarks}</span>}
        </>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) =>
        EDITABLE.includes(r.status) && !isFuture ? (
          <span className="hx-row" style={{ justifyContent: "flex-end" }}>
            <IconButton icon={Pencil} title={r.attendanceId ? "Edit" : "Mark"} onClick={() => setEditRow(r)} />
            {r.attendanceId && <IconButton icon={Trash2} title="Delete" onClick={() => setDeleteRow(r)} />}
          </span>
        ) : null,
    },
  ];

  return (
    <Page
      eyebrow="Attendance"
      title="Daily Attendance"
      subtitle="Mark, correct and review attendance for a single day. Holiday, weekly-off and leave days are read-only."
    >
      <Toolbar>
        <Field label="Date">
          <div className="hx-row" style={{ flexWrap: "nowrap" }}>
            <IconButton icon={ChevronLeft} title="Previous day" onClick={() => changeDate(shiftDate(date, -1))} />
            <Input type="date" value={date} onChange={(e) => e.target.value && changeDate(e.target.value)} />
            <IconButton icon={ChevronRight} title="Next day" onClick={() => changeDate(shiftDate(date, 1))} />
          </div>
        </Field>
        <Field label="Department">
          <Select
            value={departmentId}
            onChange={(e) => { setSelected(new Set()); setDepartmentId(e.target.value); }}
            options={toOptions(masters.departments)}
            placeholder="All departments"
          />
        </Field>
        <Field label="Search">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or code" />
        </Field>
        {date !== todayISO() && <Button variant="ghost" onClick={() => changeDate(todayISO())}>Today</Button>}
      </Toolbar>

      <Grid cols={3}>
        <StatCard icon={UserCheck} label="Present" value={stats.Present} color="var(--c-green)" />
        <StatCard icon={Clock} label="Late" value={stats.Late} color="var(--c-saffron)" />
        <StatCard icon={AlertTriangle} label="Half day" value={stats.HalfDay} color="var(--c-saffron)" />
        <StatCard icon={UserX} label="Absent" value={stats.Absent} color="var(--c-rose)" />
        <StatCard icon={Plane} label="On leave" value={stats.Leave} color="var(--c-sky)" />
        <StatCard icon={HelpCircle} label="Not marked" value={stats.NotMarked} color="var(--c-ink-3)" />
      </Grid>

      <Card
        title={`Employees (${rows.length})`}
        actions={
          selected.size > 0 && (
            <>
              <span className="hx-muted" style={{ textTransform: "none", letterSpacing: 0 }}>{selected.size} selected</span>
              <Button size="sm" variant="success" icon={CheckCheck} loading={bulkBusy === "Present"} disabled={!!bulkBusy} onClick={() => bulkMark("Present")}>
                Mark present
              </Button>
              <Button size="sm" variant="danger" icon={XCircle} loading={bulkBusy === "Absent"} disabled={!!bulkBusy} onClick={() => bulkMark("Absent")}>
                Mark absent
              </Button>
            </>
          )
        }
      >
        <DataTable
          columns={columns}
          rows={rows}
          rowKey="employeeId"
          loading={loading}
          empty="No employees found for this day."
        />
      </Card>

      <MarkAttendanceModal
        row={editRow}
        date={date}
        onClose={() => setEditRow(null)}
        onSaved={() => { setEditRow(null); refresh(); }}
      />

      {evidenceRow && <EvidenceModal row={evidenceRow} onClose={() => setEvidenceRow(null)} />}

      <ConfirmModal
        open={!!deleteRow}
        title="Delete attendance record"
        message={deleteRow ? `Remove the attendance record of ${deleteRow.fullName} for this day? The day will show as not marked.` : ""}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleteRow(null)}
      />
    </Page>
  );
}

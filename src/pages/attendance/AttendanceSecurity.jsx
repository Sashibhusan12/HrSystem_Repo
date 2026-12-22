import React, { useMemo, useState } from "react";
import { MapPin, ScanFace, Crosshair, Trash2, Eye, Camera, ShieldCheck, Users } from "lucide-react";
import {
  Page, Card, Grid, StatCard, Toolbar, Field, Input, Button, Badge, DataTable, Tabs, Modal, ConfirmModal,
  useApi, notifySuccess, notifyError, formatDate,
} from "../../components/hrms";
import CameraCapture from "../../components/hrms/face/CameraCapture";
import { getLocation, mapsLink } from "../../components/hrms/face/geo";
import { attendanceApi } from "../../services/hrmsApi";
import AttendanceSettingsCard from "./AttendanceSettingsCard";

/* ── Office locations ──────────────────────────────────────────────── */

function LocationModal({ branch, onClose, onSaved }) {
  const [form, setForm] = useState({
    latitude: branch.latitude ?? "",
    longitude: branch.longitude ?? "",
    radiusMeters: branch.radiusMeters ?? 100,
  });
  const [locating, setLocating] = useState(false);
  const [accuracy, setAccuracy] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const useMine = async () => {
    setLocating(true);
    try {
      const p = await getLocation();
      setForm((f) => ({ ...f, latitude: p.latitude.toFixed(6), longitude: p.longitude.toFixed(6) }));
      setAccuracy(Math.round(p.accuracy));
    } catch (err) {
      notifyError(err.message);
    } finally {
      setLocating(false);
    }
  };

  const save = async (clear = false) => {
    const body = clear
      ? { latitude: null, longitude: null, radiusMeters: null }
      : { latitude: Number(form.latitude), longitude: Number(form.longitude), radiusMeters: Number(form.radiusMeters) || 100 };
    if (!clear && (form.latitude === "" || form.longitude === "" || isNaN(body.latitude) || isNaN(body.longitude))) {
      notifyError("Enter both latitude and longitude, or use your current location.");
      return;
    }
    setSaving(true);
    try {
      await attendanceApi.updateGeoFence(branch.branchId, body);
      notifySuccess(clear ? "Location check turned off for this branch." : "Office location saved.");
      onSaved();
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  };

  const hasPoint = form.latitude !== "" && form.longitude !== "";
  return (
    <Modal
      open
      title={`Office location — ${branch.branchName}`}
      onClose={onClose}
      footer={
        <>
          {branch.isConfigured && <Button variant="danger" onClick={() => save(true)} disabled={saving}>Turn off</Button>}
          <span className="hx-spacer" />
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={() => save(false)}>Save</Button>
        </>
      }
    >
      <div className="hx-face-hint">
        Employees of this branch can only check in or out within the radius below. Stand at the office and use
        "Use my current location" for the most accurate point.
      </div>
      <Button variant="ghost" icon={Crosshair} loading={locating} onClick={useMine}>Use my current location</Button>
      {accuracy !== null && (
        <div className="hx-face-hint">
          Located to within about {accuracy} m.{accuracy > 50 && " That's not very precise — try again on a phone or near a window."}
        </div>
      )}
      <Grid cols={2}>
        <Field label="Latitude" required><Input type="number" step="0.000001" value={form.latitude} onChange={set("latitude")} placeholder="20.296100" /></Field>
        <Field label="Longitude" required><Input type="number" step="0.000001" value={form.longitude} onChange={set("longitude")} placeholder="85.824500" /></Field>
      </Grid>
      <Field label="Allowed radius (metres)" required>
        <Input type="number" min="10" max="50000" value={form.radiusMeters} onChange={set("radiusMeters")} />
      </Field>
      {hasPoint && (
        <a href={mapsLink(form.latitude, form.longitude)} target="_blank" rel="noreferrer" style={{ fontSize: ".85rem", color: "var(--gold-primary)" }}>
          Check this point on Google Maps ↗
        </a>
      )}
    </Modal>
  );
}

function LocationsTab() {
  const { data, loading, reload } = useApi(() => attendanceApi.geoFences(), [], { initial: [] });
  const [editing, setEditing] = useState(null);
  const rows = data || [];

  const columns = [
    { key: "branchName", header: "Branch", render: (r) => <><b>{r.branchName}</b><span className="hx-sub">{r.city}</span></> },
    { key: "employeeCount", header: "Employees", align: "right" },
    {
      key: "location", header: "Office location",
      render: (r) => r.isConfigured
        ? <a href={mapsLink(r.latitude, r.longitude)} target="_blank" rel="noreferrer" className="hx-mono" style={{ color: "var(--gold-primary)" }}>{Number(r.latitude).toFixed(5)}, {Number(r.longitude).toFixed(5)}</a>
        : <span className="hx-muted">Not set</span>,
    },
    { key: "radiusMeters", header: "Radius", align: "right", render: (r) => (r.isConfigured ? `${r.radiusMeters} m` : "—") },
    { key: "status", header: "Location check", render: (r) => <Badge color={r.isConfigured ? "green" : "gray"}>{r.isConfigured ? "On" : "Off"}</Badge> },
    { key: "act", header: "", render: (r) => <Button size="sm" variant="ghost" icon={MapPin} onClick={() => setEditing(r)}>{r.isConfigured ? "Edit" : "Set location"}</Button> },
  ];

  return (
    <>
      <div className="hx-face-hint">
        When a branch has a location, its employees must be within the radius to check in or out. Branches without a
        location skip the distance check (face verification still applies).
      </div>
      <DataTable columns={columns} rows={rows} rowKey="branchId" loading={loading} empty="No branches yet — add one in Organization Setup → Branch." />
      {editing && <LocationModal branch={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

/* ── Face enrollment ───────────────────────────────────────────────── */

function PhotoModal({ employee, onClose }) {
  const { data, loading } = useApi(() => attendanceApi.face(employee.employeeId), [employee.employeeId]);
  return (
    <Modal open title={`Enrolled face — ${employee.fullName}`} onClose={onClose}>
      {loading ? <div className="hx-face-hint">Loading…</div> : data?.photo ? (
        <img src={data.photo} alt={`Enrolled face of ${employee.fullName}`} style={{ width: "100%", borderRadius: 12, transform: "scaleX(-1)" }} />
      ) : <div className="hx-face-hint">No photo stored.</div>}
      {data?.enrolledOn && <div className="hx-face-hint">Enrolled on {formatDate(data.enrolledOn)}</div>}
    </Modal>
  );
}

function FacesTab() {
  const { data, loading, reload } = useApi(() => attendanceApi.faces(), [], { initial: [] });
  const [search, setSearch] = useState("");
  const [enrolling, setEnrolling] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data || []).filter((r) => !q || `${r.fullName} ${r.employeeCode} ${r.departmentName}`.toLowerCase().includes(q));
  }, [data, search]);
  const enrolledCount = (data || []).filter((r) => r.enrolled).length;

  const enroll = async ({ descriptor, photo }) => {
    await attendanceApi.enrollFace(enrolling.employeeId, { descriptor, photo });
    notifySuccess(`Face enrolled for ${enrolling.fullName}.`);
    setEnrolling(null);
    reload();
  };

  const columns = [
    { key: "employeeCode", header: "Code", render: (r) => <span className="hx-mono">{r.employeeCode}</span> },
    { key: "fullName", header: "Employee", render: (r) => <><b>{r.fullName}</b><span className="hx-sub">{r.departmentName || "—"}</span></> },
    { key: "branchName", header: "Branch" },
    {
      key: "enrolled", header: "Face",
      render: (r) => r.enrolled
        ? (
          <>
            <span className="hx-row" style={{ gap: ".3rem" }}>
              <Badge color="green">Enrolled</Badge>
              <Badge color={r.enrollmentSource === "Self" ? "blue" : "gray"}>{r.enrollmentSource === "Self" ? "Self" : "HR"}</Badge>
            </span>
            <span className="hx-sub">{formatDate(r.enrolledOn)}{r.enrollmentSource === "Self" ? " · check the photo" : ""}</span>
          </>
        )
        : <Badge color="amber">Not enrolled</Badge>,
    },
    {
      key: "act", header: "",
      render: (r) => (
        <div className="hx-row" style={{ justifyContent: "flex-end" }}>
          {r.enrolled && <Button size="sm" variant="ghost" icon={Eye} onClick={() => setViewing(r)}>View</Button>}
          <Button size="sm" variant={r.enrolled ? "ghost" : "primary"} icon={Camera} onClick={() => setEnrolling(r)}>
            {r.enrolled ? "Re-enroll" : "Enroll"}
          </Button>
          {r.enrolled && <Button size="sm" variant="danger" icon={Trash2} onClick={() => setRemoving(r)}>Remove</Button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <Grid cols={3}>
        <StatCard icon={Users} label="Active employees" value={(data || []).length} />
        <StatCard icon={ShieldCheck} label="Faces enrolled" value={enrolledCount} color="var(--c-green)" />
        <StatCard icon={ScanFace} label="Can't check in yet" value={(data || []).length - enrolledCount} hint="Not enrolled" color="var(--c-saffron)" />
      </Grid>
      <Toolbar>
        <Field label="Search"><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, code or department" /></Field>
      </Toolbar>
      <DataTable columns={columns} rows={rows} rowKey="employeeId" loading={loading} empty="No active employees." />

      <CameraCapture
        open={!!enrolling}
        title={`Enroll face — ${enrolling?.fullName || ""}`}
        hint="The employee should be in front of the camera: face straight on, good light, no cap or sunglasses. This photo becomes the reference for every check-in."
        confirmLabel="Enroll this face"
        onCapture={enroll}
        onClose={() => setEnrolling(null)}
      />
      {viewing && <PhotoModal employee={viewing} onClose={() => setViewing(null)} />}
      <ConfirmModal
        open={!!removing}
        title="Remove enrolled face?"
        message={`${removing?.fullName} will not be able to check in or out until their face is enrolled again.`}
        confirmLabel="Remove"
        variant="danger"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          try {
            await attendanceApi.removeFace(removing.employeeId);
            notifySuccess("Enrolled face removed.");
            setRemoving(null);
            reload();
          } catch (err) {
            notifyError(err);
          }
        }}
      />
    </>
  );
}

/* ── Page ──────────────────────────────────────────────────────────── */

export default function AttendanceSecurity() {
  const [tab, setTab] = useState("faces");
  return (
    <Page
      eyebrow="Attendance"
      title="Face & Location"
      subtitle="Face check, office locations and the company attendance settings. Every check is done on the server."
    >
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "faces", label: "Face enrollment" },
          { value: "locations", label: "Office locations" },
          { value: "settings", label: "Settings" },
        ]}
      />
      <Card><div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>{tab === "faces" ? <FacesTab /> : tab === "locations" ? <LocationsTab /> : <AttendanceSettingsCard />}</div></Card>
    </Page>
  );
}

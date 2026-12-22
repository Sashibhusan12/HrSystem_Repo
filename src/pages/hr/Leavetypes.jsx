import React, { useEffect, useState } from "react";
import { Plus, Edit3, Wand2 } from "lucide-react";
import {
  Page, Card, Field, Input, Select, TextArea, Checkbox, Button, Badge, DataTable, Pager, Modal, ConfirmModal,
  useApi, notifySuccess, notifyError, isHrRole,
} from "../../components/hrms";
import { errorMessage } from "../../services/http";
import { toPaged } from "../../services/paging";
import { leaveTypesApi } from "../../services/leaveHolidayApi";
import { Note } from "../ess/leave/leaveShared";
import "../ess/leave/leave.css";

const GENDER_OPTIONS = ["All", "Male", "Female"];
const PAGE_SIZE = 10;

const INITIAL_FORM = {
  leaveTypeId: null,
  leaveCode: "",
  leaveName: "",
  maxDays: "",
  carryForward: false,
  carryForwardMax: "",
  encashment: false,
  isPaid: true,
  genderApplicable: "All",
  description: "",
  isActive: true,
  backDated: false,
  allowBackDatedDays: "",
  needsDocument: false,
  attachmentAfterDays: "",
  isCompOff: false,
};

const str = (v) => (v === null || v === undefined ? "" : String(v));
const numOrNull = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

const toForm = (t) => ({
  leaveTypeId: t.leaveTypeId,
  leaveCode: t.leaveCode || "",
  leaveName: t.leaveName || "",
  maxDays: str(t.maxDays),
  carryForward: !!t.carryForward,
  carryForwardMax: str(t.carryForwardMax),
  encashment: !!t.encashment,
  isPaid: t.isPaid !== false,
  genderApplicable: t.genderApplicable || "All",
  description: t.description || "",
  isActive: t.isActive !== false,
  backDated: t.allowBackDatedDays !== null && t.allowBackDatedDays !== undefined,
  allowBackDatedDays: str(t.allowBackDatedDays),
  needsDocument: t.attachmentAfterDays !== null && t.attachmentAfterDays !== undefined,
  attachmentAfterDays: str(t.attachmentAfterDays),
  isCompOff: !!t.isCompOff,
});

/** Whole number 0–366 check; returns an error text or null. */
const dayError = (v, { half = false } = {}) => {
  if (v === "") return "Enter a number of days.";
  const n = Number(v);
  if (Number.isNaN(n) || n < 0 || n > 366) return "Use a number from 0 to 366.";
  if (half ? (n * 2) % 1 !== 0 : n % 1 !== 0) return half ? "Use whole or half days." : "Use whole days.";
  return null;
};

const yesNo = (v) => (v ? "Yes" : "No");

function LeaveTypeForm({ initial, onClose, onSaved }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => { setForm(initial); setErrors({}); setServerError(null); }, [initial]);

  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setServerError(null);
    setForm((f) => ({ ...f, [k]: v }));
  };

  const validate = () => {
    const e = {};
    if (!form.leaveCode.trim()) e.leaveCode = "Leave code is required.";
    if (!form.leaveName.trim()) e.leaveName = "Leave name is required.";
    const md = dayError(form.maxDays);
    if (md) e.maxDays = md;
    if (form.carryForward && form.carryForwardMax !== "") {
      const c = dayError(form.carryForwardMax, { half: true });
      if (c) e.carryForwardMax = c;
    }
    if (form.backDated) {
      const b = dayError(form.allowBackDatedDays);
      if (b) e.allowBackDatedDays = b;
    }
    if (form.needsDocument) {
      const a = dayError(form.attachmentAfterDays);
      if (a) e.attachmentAfterDays = a;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    const body = {
      leaveTypeId: form.leaveTypeId || undefined,
      leaveCode: form.leaveCode.trim(),
      leaveName: form.leaveName.trim(),
      maxDays: Number(form.maxDays),
      carryForward: form.carryForward,
      encashment: form.encashment,
      isPaid: form.isPaid,
      genderApplicable: form.genderApplicable,
      description: form.description,
      isActive: form.isActive,
      // null clears a rule (see API doc: a left-out field keeps its old value).
      carryForwardMax: form.carryForward ? numOrNull(form.carryForwardMax) : null,
      allowBackDatedDays: form.backDated ? numOrNull(form.allowBackDatedDays) : null,
      attachmentAfterDays: form.needsDocument ? numOrNull(form.attachmentAfterDays) : null,
      isCompOff: form.isCompOff,
    };
    setSaving(true);
    try {
      if (form.leaveTypeId) await leaveTypesApi.update(body);
      else await leaveTypesApi.create(body);
      notifySuccess(form.leaveTypeId ? "Leave type updated." : "Leave type created.");
      onSaved(!form.leaveTypeId);
    } catch (err) {
      setServerError(errorMessage(err, "Could not save the leave type."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={form.leaveTypeId ? "Edit leave type" : "Add leave type"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>{form.leaveTypeId ? "Save changes" : "Create leave type"}</Button>
        </>
      }
    >
      <div className="hx-grid hx-grid-2">
        <Field label="Leave code" required error={errors.leaveCode}>
          <Input value={form.leaveCode} onChange={set("leaveCode")} placeholder="e.g. CL" />
        </Field>
        <Field label="Leave name" required error={errors.leaveName}>
          <Input value={form.leaveName} maxLength={100} onChange={set("leaveName")} placeholder="e.g. Casual Leave" />
        </Field>
        <Field label="Days per year" required error={errors.maxDays}>
          <Input type="number" min={0} max={366} step={1} value={form.maxDays} onChange={set("maxDays")} />
        </Field>
        <Field label="For">
          <Select value={form.genderApplicable} onChange={set("genderApplicable")} options={GENDER_OPTIONS.map((g) => ({ value: g, label: g === "All" ? "Everyone" : g }))} />
        </Field>
      </div>
      <Field label="Description">
        <TextArea value={form.description} maxLength={500} onChange={set("description")} placeholder="Optional" />
      </Field>

      <div className="lv-checks">
        <Checkbox label="Active" checked={form.isActive} onChange={set("isActive")} />
        <Checkbox label="Paid leave" checked={form.isPaid} onChange={set("isPaid")} />
        <Checkbox label="Encashment allowed" checked={form.encashment} onChange={set("encashment")} />
        <Checkbox label="Comp-off type" checked={form.isCompOff} onChange={set("isCompOff")} />
      </div>
      {form.isCompOff && (
        <Note>Comp-off balance comes only from approved comp-off requests. Yearly allocation skips this type.</Note>
      )}

      <div className="lv-form-rule">
        <Checkbox label="Carry forward to next year" checked={form.carryForward} onChange={set("carryForward")} />
        {form.carryForward ? (
          <Field label="Carry forward max" error={errors.carryForwardMax}>
            <Input type="number" min={0} max={366} step={0.5} value={form.carryForwardMax} onChange={set("carryForwardMax")} placeholder="No limit" />
          </Field>
        ) : <span />}
        <span className="hx-help">Leave the max empty for no limit.</span>
      </div>

      <div className="lv-form-rule">
        <Checkbox label="Allow back-dated leave" checked={form.backDated} onChange={set("backDated")} />
        {form.backDated ? (
          <Field label="Up to days in the past" error={errors.allowBackDatedDays}>
            <Input type="number" min={0} max={366} step={1} value={form.allowBackDatedDays} onChange={set("allowBackDatedDays")} />
          </Field>
        ) : <span />}
        <span className="hx-help">Employees can apply for past dates only up to this many days. HR can always apply for past dates.</span>
      </div>

      <div className="lv-form-rule">
        <Checkbox label="Document needed" checked={form.needsDocument} onChange={set("needsDocument")} />
        {form.needsDocument ? (
          <Field label="When leave is longer than (days)" error={errors.attachmentAfterDays}>
            <Input type="number" min={0} max={366} step={1} value={form.attachmentAfterDays} onChange={set("attachmentAfterDays")} />
          </Field>
        ) : <span />}
        <span className="hx-help">For example 2: a sick leave of 3 days or more needs a file before it can be approved.</span>
      </div>

      {serverError && <Note tone="error"><strong>Can't save.</strong> {serverError}</Note>}
    </Modal>
  );
}

export default function LeaveTypes() {
  const hr = isHrRole();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // form values
  const [defaultsOpen, setDefaultsOpen] = useState(false);
  const [defaultsResult, setDefaultsResult] = useState(null);

  const { data, loading, error, reload } = useApi(
    () => leaveTypesApi.list(page, PAGE_SIZE).then((res) => toPaged(res, { pageNumber: page, pageSize: PAGE_SIZE })),
    [page],
    { silent: true }
  );

  const createDefaults = async () => {
    try {
      const res = await leaveTypesApi.createDefaults();
      setDefaultsOpen(false);
      setDefaultsResult(res || { created: [], skipped: [] });
      if (page === 1) reload(); else setPage(1);
    } catch (err) {
      notifyError(err, "Could not create the default leave types.");
    }
  };

  const onSaved = (created) => {
    setEditing(null);
    if (created && page !== 1) setPage(1);
    else reload();
  };

  const columns = [
    { key: "name", header: "Leave type", render: (t) => (
      <>
        <strong>{t.leaveName}</strong>
        <span className="hx-sub">{t.leaveCode}{t.isCompOff && <> · <span className="lv-rule co">Comp-off</span></>}</span>
      </>
    ) },
    { key: "maxDays", header: "Days / year", align: "right", render: (t) => t.maxDays ?? "—" },
    { key: "isPaid", header: "Paid", render: (t) => yesNo(t.isPaid) },
    { key: "carry", header: "Carry forward", render: (t) => (t.carryForward
      ? <span className="lv-rule on">{t.carryForwardMax !== null && t.carryForwardMax !== undefined ? `Yes, max ${t.carryForwardMax}` : "Yes, no limit"}</span>
      : <span className="lv-rule">No</span>) },
    { key: "encashment", header: "Encash", render: (t) => yesNo(t.encashment) },
    { key: "backDated", header: "Back-dated", render: (t) => (t.allowBackDatedDays !== null && t.allowBackDatedDays !== undefined
      ? <span className="lv-rule on">Up to {t.allowBackDatedDays} day(s)</span>
      : <span className="lv-rule">No</span>) },
    { key: "document", header: "Document", render: (t) => (t.attachmentAfterDays !== null && t.attachmentAfterDays !== undefined
      ? <span className="lv-rule on">After {t.attachmentAfterDays} day(s)</span>
      : <span className="lv-rule">Not needed</span>) },
    { key: "gender", header: "For", render: (t) => (!t.genderApplicable || t.genderApplicable === "All" ? "Everyone" : t.genderApplicable) },
    { key: "status", header: "Status", render: (t) => <Badge status={t.isActive ? "Active" : "Inactive"} /> },
    ...(hr ? [{ key: "actions", header: "", render: (t) => (
      <Button size="sm" variant="ghost" icon={Edit3} onClick={() => setEditing(toForm(t))}>Edit</Button>
    ) }] : []),
  ];

  return (
    <Page
      eyebrow="Leave Types"
      title="Manage leave types"
      subtitle="The leave types employees can apply for, and their rules."
      actions={hr && (
        <>
          <Button variant="ghost" icon={Wand2} onClick={() => setDefaultsOpen(true)}>Create default leave types</Button>
          <Button icon={Plus} onClick={() => setEditing({ ...INITIAL_FORM })}>Add leave type</Button>
        </>
      )}
    >
      <Card>
        {error ? (
          <Note tone="error">{errorMessage(error, "Could not load leave types.")}</Note>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data?.data || []}
              rowKey="leaveTypeId"
              loading={loading && !data}
              empty={hr ? "No leave types yet. Use “Create default leave types” to start quickly." : "No leave types yet."}
            />
            <div style={{ marginTop: ".75rem" }}>
              <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
            </div>
          </>
        )}
      </Card>

      {editing && <LeaveTypeForm initial={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}

      <ConfirmModal
        open={defaultsOpen}
        title="Create default leave types?"
        message="This adds Casual Leave (CL), Sick Leave (SL), Earned Leave (EL), Comp-off (CO) and Loss of Pay (LOP). Codes you already have are skipped. Yearly allocation is still done in Leave Balances."
        confirmLabel="Create"
        onConfirm={createDefaults}
        onClose={() => setDefaultsOpen(false)}
      />

      <Modal
        open={!!defaultsResult}
        title="Default leave types"
        onClose={() => setDefaultsResult(null)}
        footer={<Button onClick={() => setDefaultsResult(null)}>OK</Button>}
      >
        {defaultsResult && (
          <>
            <Note tone={defaultsResult.created?.length ? "ok" : undefined}>{defaultsResult.message || "Done."}</Note>
            <div>
              <div className="hx-label">Created</div>
              <div className="lv-codes">
                {defaultsResult.created?.length
                  ? defaultsResult.created.map((c) => <Badge key={c} color="green">{c}</Badge>)
                  : <span className="hx-muted">None</span>}
              </div>
            </div>
            <div>
              <div className="hx-label">Skipped (already there)</div>
              <div className="lv-codes">
                {defaultsResult.skipped?.length
                  ? defaultsResult.skipped.map((c) => <Badge key={c} color="gray">{c}</Badge>)
                  : <span className="hx-muted">None</span>}
              </div>
            </div>
          </>
        )}
      </Modal>
    </Page>
  );
}

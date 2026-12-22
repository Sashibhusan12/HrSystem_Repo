import React, { useEffect, useMemo, useState } from "react";
import { Plus, Edit3, Trash2 } from "lucide-react";
import {
  Page, Card, Field, Input, Select, TextArea, Checkbox, Button, Badge, DataTable, Pager, Modal, ConfirmModal,
  useApi, notifySuccess, notifyError, parseDate, isHrRole,
} from "../../components/hrms";
import { errorMessage } from "../../services/http";
import { toPaged } from "../../services/paging";
import { lookupsApi } from "../../services/hrmsApi";
import { holidayApi } from "../../services/leaveHolidayApi";
import { Note, Group, Segmented } from "../ess/leave/leaveShared";
import { HOLIDAY_TYPES, HolidayTypeChip, knownHolidayType } from "../ess/holidays/holidayShared";
import "../ess/leave/leave.css";

const PAGE_SIZE = 10;
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
const isEmptyGuid = (v) => !v || v === EMPTY_GUID;

/** "Fri, 25 Dec 2026" */
const longDate = (v) => {
  const d = parseDate(v);
  return d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—";
};

const toDateInput = (v) => (String(v || "").match(/^(\d{4}-\d{2}-\d{2})/) || [])[1] || "";

const EMPTY_FORM = {
  holidayId: null,
  holidayName: "",
  holidayDate: "",
  holidayType: "National",
  description: "",
  isOptional: false,
  isActive: true,
  allBranches: true,
  branchIds: [],
};

const toForm = (h) => {
  const chosen = (h.branchIds || []).filter((id) => !isEmptyGuid(id));
  const ids = chosen.length ? chosen : isEmptyGuid(h.branchId) ? [] : [h.branchId];
  return {
    holidayId: h.holidayId,
    holidayName: h.holidayName || "",
    holidayDate: toDateInput(h.holidayDate),
    holidayType: knownHolidayType(h.holidayType) || h.holidayType || "National",
    description: h.description || "",
    isOptional: !!h.isOptional,
    isActive: h.isActive !== false,
    allBranches: ids.length === 0,
    branchIds: ids,
  };
};

const branchText = (h) => {
  if (h.allBranches || ((h.branchIds || []).length === 0 && isEmptyGuid(h.branchId))) return "All branches";
  if (h.branchNames?.length) return h.branchNames.join(", ");
  return h.branchName || "—";
};

function HolidayForm({ initial, branches, onClose, onSaved }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => { setForm(initial); setErrors({}); setServerError(null); }, [initial]);

  // Keep showing an old free-text type (e.g. "Regional") as a choice when editing.
  const typeOptions = useMemo(() => {
    const current = String(initial.holidayType || "").trim();
    const known = HOLIDAY_TYPES.some((t) => t.toLowerCase() === current.toLowerCase());
    const list = HOLIDAY_TYPES.map((t) => ({ value: t, label: t }));
    return current && !known ? [...list, { value: current, label: `${current} (old type)` }] : list;
  }, [initial.holidayType]);

  const set = (k, v) => {
    setServerError(null);
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "holidayType" && v === "Optional") next.isOptional = true;
      return next;
    });
  };

  const toggleBranch = (id) => set("branchIds", form.branchIds.includes(id) ? form.branchIds.filter((x) => x !== id) : [...form.branchIds, id]);

  const save = async () => {
    const e = {};
    if (!form.holidayName.trim()) e.holidayName = "Holiday name is required.";
    else if (form.holidayName.trim().length > 100) e.holidayName = "Keep the name under 100 characters.";
    if (!form.holidayDate) e.holidayDate = "Holiday date is required.";
    if (!form.holidayType) e.holidayType = "Choose a type.";
    if (!form.allBranches && form.branchIds.length === 0) e.branches = "Pick at least one branch, or choose All branches.";
    if (form.branchIds.length > 50) e.branches = "Pick at most 50 branches.";
    setErrors(e);
    if (Object.keys(e).length) return;

    const body = {
      holidayId: form.holidayId || undefined,
      holidayName: form.holidayName.trim(),
      holidayDate: form.holidayDate,
      holidayType: form.holidayType,
      // All branches = no branch (null), never an empty Guid; branchIds [] clears chosen branches.
      branchId: form.allBranches ? null : form.branchIds[0],
      branchIds: form.allBranches ? [] : form.branchIds,
      description: form.description,
      isOptional: form.holidayType === "Optional" ? true : form.isOptional,
      isActive: form.isActive,
    };
    setSaving(true);
    try {
      if (form.holidayId) await holidayApi.update(body);
      else await holidayApi.create(body);
      notifySuccess(form.holidayId ? "Holiday updated." : "Holiday added.");
      onSaved(!form.holidayId);
    } catch (err) {
      setServerError(errorMessage(err, "Could not save the holiday."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={form.holidayId ? "Edit holiday" : "Add holiday"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>{form.holidayId ? "Save changes" : "Add holiday"}</Button>
        </>
      }
    >
      <Field label="Holiday name" required error={errors.holidayName}>
        <Input value={form.holidayName} maxLength={100} onChange={(e) => set("holidayName", e.target.value)} placeholder="e.g. Diwali" />
      </Field>
      <div className="hx-grid hx-grid-2">
        <Field label="Date" required error={errors.holidayDate}>
          <Input type="date" value={form.holidayDate} onChange={(e) => set("holidayDate", e.target.value)} />
        </Field>
        <Field label="Type" required error={errors.holidayType}>
          <Select value={form.holidayType} onChange={(e) => set("holidayType", e.target.value)} options={typeOptions} />
        </Field>
      </div>

      <Group label="Branches" error={errors.branches}>
        <Segmented
          label="Branches"
          options={[{ value: "all", label: "All branches" }, { value: "some", label: "Choose branches" }]}
          value={form.allBranches ? "all" : "some"}
          onChange={(v) => set("allBranches", v === "all")}
        />
        {!form.allBranches && (
          branches.length === 0 ? (
            <Note>No branches found. Add branches first, or choose All branches.</Note>
          ) : (
            <div className="hol-branch-list">
              {branches.map((b) => (
                <Checkbox key={b.id} label={b.name} checked={form.branchIds.includes(b.id)} onChange={() => toggleBranch(b.id)} />
              ))}
            </div>
          )
        )}
        {!form.allBranches && form.branchIds.length > 0 && (
          <span className="hx-muted" style={{ fontSize: ".78rem" }}>{form.branchIds.length} branch(es) chosen</span>
        )}
      </Group>

      <Field label="Description">
        <TextArea value={form.description} maxLength={500} onChange={(e) => set("description", e.target.value)} placeholder="Optional" />
      </Field>
      <div className="lv-checks">
        <Checkbox label="Active" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
        <Checkbox
          label="Optional holiday (not a day off for everyone)"
          checked={form.holidayType === "Optional" || form.isOptional}
          disabled={form.holidayType === "Optional"}
          onChange={(e) => set("isOptional", e.target.checked)}
        />
      </div>
      {serverError && <Note tone="error"><strong>Can't save.</strong> {serverError}</Note>}
    </Modal>
  );
}

export default function HolidayCalendar() {
  const hr = isHrRole();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const { data, loading, error, reload } = useApi(
    () => holidayApi.list(page, PAGE_SIZE).then((res) => toPaged(res, { pageNumber: page, pageSize: PAGE_SIZE })),
    [page],
    { silent: true }
  );
  const masters = useApi(() => lookupsApi.masters(), [], { silent: true });
  const branches = masters.data?.branches || [];

  useEffect(() => {
    if (data && page > data.totalPages) setPage(Math.max(1, data.totalPages));
  }, [data, page]);

  const onSaved = (created) => {
    setEditing(null);
    if (created && page !== 1) setPage(1);
    else reload();
  };

  const remove = async () => {
    try {
      await holidayApi.remove(toDelete.holidayId);
      notifySuccess("Holiday deleted.");
      setToDelete(null);
      reload();
    } catch (err) {
      notifyError(err, "Could not delete the holiday.");
    }
  };

  const columns = [
    { key: "name", header: "Holiday", render: (h) => (
      <>
        <strong>{h.holidayName}</strong>
        {h.description && <span className="hx-sub">{h.description}</span>}
      </>
    ) },
    { key: "date", header: "Date", render: (h) => longDate(h.holidayDate) },
    { key: "type", header: "Type", render: (h) => (
      <>
        <HolidayTypeChip type={h.holidayType} />
        {h.isOptional && String(h.holidayType).toLowerCase() !== "optional" && <span className="hx-sub">Optional</span>}
      </>
    ) },
    { key: "branches", header: "Branches", render: (h) => branchText(h) },
    { key: "status", header: "Status", render: (h) => <Badge status={h.isActive ? "Active" : "Inactive"} /> },
    ...(hr ? [{ key: "actions", header: "", align: "right", render: (h) => (
      <span className="hx-row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
        <Button size="sm" variant="ghost" icon={Edit3} onClick={() => setEditing(toForm(h))}>Edit</Button>
        <Button size="sm" variant="danger" icon={Trash2} onClick={() => setToDelete(h)}>Delete</Button>
      </span>
    ) }] : []),
  ];

  return (
    <Page
      eyebrow="Holiday Calendar"
      title="Manage holidays"
      subtitle="Company holidays for all branches or chosen branches."
      actions={hr && <Button icon={Plus} onClick={() => setEditing({ ...EMPTY_FORM })}>Add holiday</Button>}
    >
      <Card>
        {error ? (
          <Note tone="error">{errorMessage(error, "Could not load holidays.")}</Note>
        ) : (
          <>
            <DataTable columns={columns} rows={data?.data || []} rowKey="holidayId" loading={loading && !data} empty="No holidays yet." />
            <div style={{ marginTop: ".75rem" }}>
              <Pager page={data?.pageNumber || page} totalPages={data?.totalPages} totalCount={data?.totalRecords} onChange={setPage} />
            </div>
          </>
        )}
      </Card>

      {editing && <HolidayForm initial={editing} branches={branches} onClose={() => setEditing(null)} onSaved={onSaved} />}

      <ConfirmModal
        open={!!toDelete}
        title="Delete this holiday?"
        message={toDelete && `${toDelete.holidayName} · ${longDate(toDelete.holidayDate)} · ${branchText(toDelete)}`}
        confirmLabel="Delete holiday"
        variant="danger"
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </Page>
  );
}

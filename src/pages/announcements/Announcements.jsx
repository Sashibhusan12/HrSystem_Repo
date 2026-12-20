import React, { useState } from "react";
import { Megaphone, Pin, Pencil, Trash2, Plus, Users, Sparkles } from "lucide-react";
import { announcementsApi } from "../../services/hrmsApi";
import {
  Page, Button, IconButton, Badge, Tabs, Modal, ConfirmModal, Field, Input, TextArea, Select, Checkbox,
  Spinner, Empty, useApi, notifySuccess, notifyError, toOptions, formatDate, isHrRole, todayISO,
} from "../../components/hrms";
import useLookups from "../leave/useLookups";
import { useAiTools, WriteBox } from "../ai/shared";
import "./announcements.css";

const STATE_TONE = { Live: "green", Scheduled: "blue", Expired: "gray" };
const EMPTY_FORM = { title: "", body: "", departmentId: "", isPinned: false, publishOn: "", expiresOn: "" };
const toInput = (v) => (v ? String(v).slice(0, 10) : "");

function AnnouncementCard({ a, canManage, onEdit, onDelete }) {
  return (
    <article className={`an-card ${a.isPinned ? "pinned" : ""}`}>
      <header className="an-card-head">
        <div className="an-meta">
          {a.isPinned && <span className="an-pin"><Pin size={13} /> Pinned</span>}
          <span className="an-audience"><Users size={13} /> {a.departmentName || "Everyone"}</span>
          {canManage && a.state !== "Live" && <Badge color={STATE_TONE[a.state]}>{a.state}</Badge>}
        </div>
        {canManage && (
          <div className="hx-row">
            <IconButton icon={Pencil} title="Edit announcement" onClick={() => onEdit(a)} />
            <IconButton icon={Trash2} title="Delete announcement" onClick={() => onDelete(a)} />
          </div>
        )}
      </header>
      <h2 className="an-title">{a.title}</h2>
      <p className="an-body">{a.body}</p>
      <footer className="an-foot">
        {formatDate(a.publishOn)}
        {a.authorName ? ` · ${a.authorName}` : ""}
        {a.expiresOn ? ` · until ${formatDate(a.expiresOn)}` : ""}
      </footer>
    </article>
  );
}

export default function Announcements() {
  const isHr = isHrRole();
  const [tab, setTab] = useState("live");
  const manage = isHr && tab === "all";
  const { data, loading, reload } = useApi(() => (manage ? announcementsApi.manage() : announcementsApi.active()), [manage]);
  const { masters } = useLookups();

  const [editing, setEditing] = useState(null); // null = closed, {} = new, item = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const aiTools = useAiTools();
  const [writing, setWriting] = useState(false);

  const openNew = () => { setWriting(false); setForm({ ...EMPTY_FORM, publishOn: todayISO() }); setErrors({}); setEditing({}); };
  const openEdit = (a) => {
    setWriting(false);
    setForm({
      title: a.title, body: a.body, departmentId: a.departmentId || "", isPinned: a.isPinned,
      publishOn: toInput(a.publishOn), expiresOn: toInput(a.expiresOn),
    });
    setErrors({});
    setEditing(a);
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async () => {
    const next = {};
    if (!form.title.trim()) next.title = "Add a title.";
    if (!form.body.trim()) next.body = "Write the announcement text.";
    if (form.expiresOn && form.publishOn && form.expiresOn < form.publishOn) next.expiresOn = "Must be on or after the publish date.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      title: form.title.trim(),
      body: form.body.trim(),
      departmentId: form.departmentId || null,
      isPinned: form.isPinned,
      publishOn: form.publishOn || null,
      expiresOn: form.expiresOn || null,
    };
    setSaving(true);
    try {
      const isNew = !editing?.announcementId;
      const saved = isNew ? await announcementsApi.create(body) : await announcementsApi.update(editing.announcementId, body);
      notifySuccess(
        isNew
          ? saved?.state === "Scheduled"
            ? `Announcement scheduled for ${formatDate(saved.publishOn)}.`
            : "Announcement published. Everyone it's for has been notified."
          : "Announcement updated."
      );
      setEditing(null);
      reload();
    } catch (err) {
      notifyError(err, "Couldn't save the announcement.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      await announcementsApi.remove(deleting.announcementId);
      notifySuccess("Announcement deleted.");
      setDeleting(null);
      reload();
    } catch (err) {
      notifyError(err, "Couldn't delete the announcement.");
    }
  };

  const list = data || [];

  return (
    <Page
      eyebrow="Company"
      title="Announcements"
      subtitle={isHr ? "Share news with everyone or one department. People are notified when it goes live." : "News and updates from your company."}
      actions={isHr && <Button icon={Plus} onClick={openNew}>New announcement</Button>}
    >
      {isHr && (
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[{ value: "live", label: "Live now" }, { value: "all", label: "All, including scheduled" }]}
        />
      )}

      {loading && !data ? (
        <Spinner />
      ) : list.length === 0 ? (
        <div className="hx-card">
          <Empty>
            {isHr ? "No announcements yet. Use New announcement to share your first update." : "No announcements right now."}
          </Empty>
        </div>
      ) : (
        <div className="an-list">
          {list.map((a) => (
            <AnnouncementCard key={a.announcementId} a={a} canManage={isHr} onEdit={openEdit} onDelete={setDeleting} />
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        title={editing?.announcementId ? "Edit announcement" : "New announcement"}
        onClose={() => !saving && setEditing(null)}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button icon={Megaphone} onClick={save} loading={saving}>
              {editing?.announcementId ? "Save changes" : form.publishOn && form.publishOn > todayISO() ? "Schedule" : "Publish"}
            </Button>
          </>
        }
      >
        {aiTools && (writing ? (
          <div className="ai-inline">
            <WriteBox
              kind="Announcement"
              onUse={(title, body) => {
                setForm((f) => ({ ...f, title: title.slice(0, 200), body: body.slice(0, 4000) }));
                setErrors({});
                setWriting(false);
              }}
            />
          </div>
        ) : (
          <div style={{ marginBottom: ".9rem" }}><Button size="sm" variant="ghost" icon={Sparkles} onClick={() => setWriting(true)}>Write with AI</Button></div>
        ))}
        <Field label="Title" required error={errors.title}>
          <Input value={form.title} onChange={set("title")} maxLength={200} placeholder="e.g. Office closed on Friday" />
        </Field>
        <Field label="Message" required error={errors.body}>
          <TextArea value={form.body} onChange={set("body")} maxLength={4000} rows={6} placeholder="What do people need to know?" />
        </Field>
        <div className="hx-grid hx-grid-3">
          <Field label="Who it's for">
            <Select value={form.departmentId} onChange={set("departmentId")} placeholder="Everyone" options={toOptions(masters.departments)} />
          </Field>
          <Field label="Publish on">
            <Input type="date" value={form.publishOn} onChange={set("publishOn")} />
          </Field>
          <Field label="Show until (optional)" error={errors.expiresOn}>
            <Input type="date" value={form.expiresOn} onChange={set("expiresOn")} min={form.publishOn || undefined} />
          </Field>
        </div>
        <Checkbox label="Pin to the top" checked={form.isPinned} onChange={set("isPinned")} />
        <p className="hx-muted" style={{ fontSize: ".83rem", margin: ".75rem 0 0" }}>
          {editing?.announcementId
            ? "If it was already emailed, saving changes doesn't email the same people again."
            : "People get a notification and an email when it goes live, unless your Admin has turned announcement emails off."}
        </p>
      </Modal>

      <ConfirmModal
        open={!!deleting}
        title="Delete announcement"
        message={deleting && `Delete "${deleting.title}"? It's removed for everyone, including from their notifications.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </Page>
  );
}

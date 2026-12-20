import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, RotateCcw, Save, Users } from "lucide-react";
import {
  Page, Card, Field, Input, TextArea, Select, Checkbox, Button, Badge, ConfirmModal, Spinner, Empty,
  notifySuccess, notifyError,
} from "../../../components/hrms";
import { commSettingsApi } from "../../../services/hrmsApi";
import { errorMessage } from "../../../services/http";
import { LoadError, Notice, Switch, EmailFrame, useUnsavedWarning } from "./shared";
import "./communication.css";

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }));

const toDraft = (t) => ({
  subject: t?.subject || "",
  body: t?.body || "",
  isEnabled: !!t?.isEnabled,
  ccAdmin: !!t?.ccAdmin,
  sendHour: t?.sendHour === null || t?.sendHour === undefined ? "" : String(t.sendHour),
});

const sameDraft = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/* ── List of email types ─────────────────────────────────────────── */

function TemplateList({ templates, onOpen }) {
  if (!templates.length) return <div className="hx-card"><Empty>No email types found.</Empty></div>;
  return (
    <ul className="cs-tpl-list">
      {templates.map((t) => (
        <li key={t.eventKey}>
          <button type="button" className="cs-tpl-item" onClick={() => onOpen(t.eventKey)}>
            <span className="cs-tpl-main">
              <span className="cs-tpl-name">
                {t.name}
                {t.isCustomised && <Badge color="blue">Customised</Badge>}
              </span>
              <span className="cs-tpl-desc">{t.description}</span>
              <span className="cs-tpl-who"><Users size={13} aria-hidden="true" /> Who gets it: {t.recipients}</span>
            </span>
            <span className="cs-tpl-side">
              <Badge color={t.isEnabled ? "green" : "gray"}>{t.isEnabled ? "On" : "Off"}</Badge>
              <ChevronRight size={18} aria-hidden="true" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ── Editor ──────────────────────────────────────────────────────── */

function TemplateEditor({ api, template, onBack, onSaved }) {
  const [draft, setDraft] = useState(() => toDraft(template));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [preview, setPreview] = useState({ loading: true, subject: "", html: "", error: "" });

  const subjectRef = useRef(null);
  const bodyRef = useRef(null);
  const lastFocus = useRef("body");
  const previewSeq = useRef(0);

  const saved = useMemo(() => toDraft(template), [template]);
  const dirty = !sameDraft(draft, saved);
  useUnsavedWarning(dirty);

  // Live preview, debounced.
  useEffect(() => {
    const id = ++previewSeq.current;
    setPreview((p) => ({ ...p, loading: true }));
    const timer = setTimeout(async () => {
      try {
        const r = await api.previewTemplate(template.eventKey, { subject: draft.subject, body: draft.body });
        if (id === previewSeq.current) setPreview({ loading: false, subject: r?.subject || "", html: r?.html || "", error: "" });
      } catch (err) {
        if (id === previewSeq.current) setPreview((p) => ({ ...p, loading: false, error: errorMessage(err, "Couldn't build the preview.") }));
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [api, template.eventKey, draft.subject, draft.body]);

  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const insertPlaceholder = (name) => {
    const token = `{{${name}}}`;
    const field = lastFocus.current === "subject" ? "subject" : "body";
    const el = field === "subject" ? subjectRef.current : bodyRef.current;
    const value = draft[field];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    setDraft((d) => ({ ...d, [field]: next }));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const save = async () => {
    const next = {};
    if (!draft.subject.trim()) next.subject = "Add a subject.";
    else if (draft.subject.length > 300) next.subject = "Keep the subject under 300 characters.";
    if (!draft.body.trim()) next.body = "Write the email text.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const body = {
        subject: draft.subject.trim(),
        body: draft.body,
        isEnabled: draft.isEnabled,
        ccAdmin: template.supportsCcAdmin ? draft.ccAdmin : false,
        sendHour: template.supportsSendHour && draft.sendHour !== "" ? Number(draft.sendHour) : null,
      };
      const t = await api.saveTemplate(template.eventKey, body);
      onSaved(t);
      setDraft(toDraft(t));
      notifySuccess(`"${template.name}" saved.`);
    } catch (err) {
      notifyError(err, "Couldn't save the template.");
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    try {
      const t = await api.resetTemplate(template.eventKey);
      onSaved(t);
      setDraft(toDraft(t));
      setResetOpen(false);
      notifySuccess(`"${template.name}" is back to the default wording.`);
    } catch (err) {
      notifyError(err, "Couldn't reset the template.");
    }
  };

  const back = () => (dirty ? setLeaveOpen(true) : onBack());

  return (
    <div className="cs-stack">
      <div className="cs-editor-head">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={back}>All emails</Button>
        <div className="cs-editor-title">
          <h2>{template.name}</h2>
          {template.isCustomised && <Badge color="blue">Customised</Badge>}
        </div>
        <p className="cs-lead">{template.description} <span className="cs-muted">Who gets it: {template.recipients}.</span></p>
      </div>

      <div className="cs-editor">
        <Card title="Email" className="cs-editor-form">
          <div className="cs-form">
            <Switch
              checked={draft.isEnabled}
              onChange={(v) => setDraft((d) => ({ ...d, isEnabled: v }))}
              label="Send this email"
              hint={draft.isEnabled ? "This email goes out automatically." : "This email is switched off and won't be sent."}
            />

            <Field label="Subject" required error={errors.subject}>
              <Input
                ref={subjectRef}
                value={draft.subject}
                onChange={set("subject")}
                onFocus={() => { lastFocus.current = "subject"; }}
                maxLength={300}
              />
            </Field>

            <Field label="Message" required error={errors.body}>
              <TextArea
                ref={bodyRef}
                value={draft.body}
                onChange={set("body")}
                onFocus={() => { lastFocus.current = "body"; }}
                rows={12}
                className="hx-textarea cs-body-input"
              />
              <span className="cs-hint">Plain text. Leave a blank line to start a new paragraph.</span>
            </Field>

            {template.placeholders?.length > 0 && (
              <div className="cs-chips-wrap">
                <span className="cs-presets-label">Insert a detail</span>
                <div className="cs-chips">
                  {template.placeholders.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="cs-chip"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertPlaceholder(p)}
                      title={`Insert {{${p}}} at the cursor`}
                    >
                      {`{{${p}}}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(template.supportsCcAdmin || template.supportsSendHour) && (
              <div className="cs-grid">
                {template.supportsSendHour && (
                  <Field label="Send at (company time)">
                    <Select value={draft.sendHour} onChange={set("sendHour")} options={HOURS} />
                  </Field>
                )}
                {template.supportsCcAdmin && (
                  <div className="cs-check-cell">
                    <Checkbox label="CC Admin" checked={draft.ccAdmin} onChange={set("ccAdmin")} />
                  </div>
                )}
              </div>
            )}

            <div className="cs-actions">
              {dirty && <span className="cs-dirty">Unsaved changes</span>}
              {template.isCustomised && (
                <Button variant="ghost" icon={RotateCcw} onClick={() => setResetOpen(true)}>Reset to default</Button>
              )}
              <Button icon={Save} onClick={save} loading={saving}>Save template</Button>
            </div>
          </div>
        </Card>

        <Card title="Preview" className="cs-editor-preview" actions={preview.loading ? <span className="cs-muted cs-small">Updating…</span> : null}>
          {preview.error ? (
            <Notice tone="error">{preview.error}</Notice>
          ) : (
            <>
              <div className="cs-preview-subject">
                <span className="cs-muted">Subject</span>
                <strong>{preview.subject || "—"}</strong>
              </div>
              {preview.html ? <EmailFrame html={preview.html} title={`Preview of ${template.name}`} /> : <Spinner label="Building preview…" />}
              <p className="cs-hint">Filled with sample details so you can see how it reads.</p>
            </>
          )}
        </Card>
      </div>

      <ConfirmModal
        open={resetOpen}
        title="Reset to default"
        message={`Replace your wording for "${template.name}" with the built-in default? Your on/off and timing choices are reset too.`}
        confirmLabel="Reset to default"
        variant="danger"
        onConfirm={reset}
        onClose={() => setResetOpen(false)}
      />
      <ConfirmModal
        open={leaveOpen}
        title="Discard changes?"
        message="You have unsaved changes to this email. Leave without saving?"
        confirmLabel="Discard changes"
        variant="danger"
        onConfirm={() => { setLeaveOpen(false); onBack(); }}
        onClose={() => setLeaveOpen(false)}
      />
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────── */

/** The list and editor. api: commSettingsApi (company) or platformMailApi (SuperAdmin). */
export function TemplatesPanel({ api }) {
  const [templates, setTemplates] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTemplates(await api.templates());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const selected = templates?.find((t) => t.eventKey === selectedKey) || null;

  const onSaved = (t) => setTemplates((list) => list.map((x) => (x.eventKey === t.eventKey ? t : x)));

  if (loading && !templates) return <Spinner />;
  if (error) return <LoadError error={error} onRetry={load} />;
  return selected
    ? <TemplateEditor key={selected.eventKey} api={api} template={selected} onBack={() => setSelectedKey(null)} onSaved={onSaved} />
    : <TemplateList templates={templates || []} onOpen={setSelectedKey} />;
}

export default function EmailTemplates() {
  return (
    <Page
      eyebrow="Communication"
      title="Email templates"
      subtitle="Choose which automatic emails go out and change what they say."
    >
      <TemplatesPanel api={commSettingsApi} />
    </Page>
  );
}

import React, { useState } from "react";
import { Copy, PenLine, ShieldCheck, Sparkles } from "lucide-react";
import { Button, Checkbox, Field, Input, Select, TextArea, currentRole, notifyError, notifySuccess, useApi } from "../../components/hrms";
import { aiApi } from "../../services/hrmsApi";
import { Notice } from "../settings/communication/shared";
import "../settings/communication/communication.css";
import "./ai.css";

/** Are the AI tools ready for this person? Used to show or hide the "with AI" buttons on other pages. */
export const useAiTools = () => {
  const skip = ![2, 3].includes(currentRole());
  const { data } = useApi(() => aiApi.status(), [], { silent: true, skip });
  return !!data?.tools;
};

/** What a company's Admin agrees to. Keep this in step with what the server really sends. */
const SENT = [
  "What people type to the assistant, and the information needed to answer it: their own leave, attendance, payslips and job details.",
  "Company policies and announcements, when a question is about them.",
  "A resume, when HR uses the resume reader.",
  "Figures without employee names, for the payroll check and the monthly summary. For a report, only the question and your department names.",
];

export function Agreement({ onDone }) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const agree = async () => {
    setBusy(true);
    try { await aiApi.agree(); notifySuccess("AI is ready for your company."); onDone(); }
    catch (err) { notifyError(err); }
    finally { setBusy(false); }
  };
  return (
    <section className="hx-card ai-agree">
      <h2><ShieldCheck size={20} aria-hidden="true" /> Before your company uses AI</h2>
      <p>The answers come from Claude, an AI service made by Anthropic. To answer, this app sends:</p>
      <ul>{SENT.map((s) => <li key={s}>{s}</li>)}</ul>
      <p>In the assistant, each person gets only their own information. AI can make mistakes, so people must check its answers. It never approves leave, changes pay or saves employee details.</p>
      <Checkbox label="I agree for my company" checked={ok} onChange={(e) => setOk(e.target.checked)} />
      <div><Button disabled={!ok} loading={busy} onClick={agree}>Start using AI</Button></div>
    </section>
  );
}

/** Shown instead of a page while AI can't be used yet. */
export function NotReady({ status, onChange }) {
  if (status?.needsAgreement && status.canAgree) return <Agreement onDone={onChange} />;
  return (
    <div className="hx-card cs-blocked">
      <Sparkles size={26} aria-hidden="true" />
      <p>{status?.message || "Only the company's Admin and HR can use this page."}</p>
    </div>
  );
}

export const LANGUAGES = ["English", "Hindi", "Odia"];
const KINDS = [
  { value: "Announcement", label: "Announcement" }, { value: "Email", label: "Email" },
  { value: "Letter", label: "Letter" }, { value: "Message", label: "Short message" },
];

/**
 * A short note in, a finished text out. The person always checks it before using it.
 * kind: fixed kind, or leave out to let the person choose. onUse(title, body): where the text goes.
 */
export function WriteBox({ kind: fixed, onUse }) {
  const [form, setForm] = useState({ kind: fixed || "Announcement", language: "English", brief: "" });
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const write = async () => {
    setBusy(true);
    try { setDraft(await aiApi.write(form)); }
    catch (err) { notifyError(err, "Couldn't write the text."); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${draft.title}\n\n${draft.body}`); notifySuccess("Copied."); }
    catch { notifyError("Couldn't copy. Select the text and copy it yourself."); }
  };

  return (
    <div className="ai-write">
      <div className="cs-grid">
        {!fixed && <Field label="What to write"><Select value={form.kind} onChange={set("kind")} options={KINDS} /></Field>}
        <Field label="Language"><Select value={form.language} onChange={set("language")} options={LANGUAGES} /></Field>
      </div>
      <Field label="What it is about">
        <TextArea rows={3} maxLength={2000} value={form.brief} onChange={set("brief")} placeholder="e.g. Office closed on Friday for maintenance. Work from home. Call the IT team for help." />
      </Field>
      <div><Button variant={draft ? "ghost" : "primary"} icon={PenLine} loading={busy} disabled={form.brief.trim().length < 3} onClick={write}>{draft ? "Write again" : "Write it"}</Button></div>
      {draft && (
        <div className="ai-draft">
          <Field label={form.kind === "Email" || form.kind === "Letter" ? "Subject" : "Title"}><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
          <Field label="Text"><TextArea rows={9} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></Field>
          {/\[[^\]]+\]/.test(draft.title + draft.body) && <Notice tone="warn">Fill in the parts in [square brackets] before you use this text.</Notice>}
          <div className="hx-row">
            {onUse && <Button onClick={() => onUse(draft.title, draft.body)}>Use this text</Button>}
            <Button variant="ghost" icon={Copy} onClick={copy}>Copy</Button>
          </div>
        </div>
      )}
    </div>
  );
}

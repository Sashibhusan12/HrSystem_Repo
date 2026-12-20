import React, { useEffect, useState } from "react";
import { Save, Send, CheckCircle2, XCircle, RotateCcw, RefreshCw, Users } from "lucide-react";
import {
  Page, Card, Tabs, Field, Input, TextArea, Select, Button, Badge, DataTable, Pager, Spinner,
  useApi, formatDateTime, notifySuccess, notifyError,
} from "../../../components/hrms";
import { smsApi, platformSmsApi } from "../../../services/hrmsApi";
import { errorMessage } from "../../../services/http";
import { LoadError, Notice, Switch, useUnsavedWarning } from "./shared";
import "./communication.css";
import "../../subscription/subscription.css";

const PROVIDERS = [
  { value: "Demo", label: "Demo (for practice, nothing is sent)" },
  { value: "Fast2Sms", label: "Fast2SMS" },
  { value: "Msg91", label: "MSG91" },
  { value: "Twilio", label: "Twilio" },
  { value: "Custom", label: "Other provider (web address)" },
];
const HELP = {
  Demo: "Messages are written to the log so you can see what would go out. Nobody receives an SMS.",
  Fast2Sms: "Copy the API key from Dev API in your Fast2SMS account. With a DLT template ID on a message, its sender ID is used. Without one, the quick route is used.",
  Msg91: "Copy the auth key from your MSG91 account. Each message also needs its MSG91 template ID, on the Messages tab. Use the same names there, for example ##FirstName##.",
  Twilio: "Copy the account SID and auth token from the Twilio Console. The sender is your Twilio phone number, like +14155550100.",
  Custom: "Use {to}, {message}, {sender}, {templateId} and {secret} where your provider wants them.",
};
const toForm = (d) => ({
  provider: d.provider, senderId: d.senderId || "", accountId: d.accountId || "", apiSecret: "", countryCode: d.countryCode || "91",
  customUrl: d.customUrl || "", customMethod: d.customMethod || "POST", customHeader: d.customHeader || "", customBody: d.customBody || "", isEnabled: d.isEnabled,
});

function Account({ api, data, setData, reload }) {
  const [form, setForm] = useState(() => toForm(data));
  const [busy, setBusy] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState(null);
  useEffect(() => setForm(toForm(data)), [data]);

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data));
  useUnsavedWarning(dirty);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const p = form.provider;
  const keySaved = data.hasSecret && data.provider === p && (p !== "Custom" || form.customUrl.trim() === (data.customUrl || ""));

  const save = async () => {
    setBusy("save");
    try { setData(await api.save(form)); setResult(null); notifySuccess("SMS account saved."); }
    catch (err) { notifyError(err, "Couldn't save the SMS account."); }
    finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test");
    setResult(null);
    try { setResult(await api.test({ to })); reload(); } catch (err) { setResult({ ok: false, message: errorMessage(err) }); } finally { setBusy(""); }
  };

  return (
    <div className="cs-stack">
      <Card title="SMS account">
        <div className="cs-form">
          <div className="cs-grid">
            <Field label="Provider" required><Select value={p} onChange={set("provider")} options={PROVIDERS} /></Field>
            <Field label="Country code" required><Input value={form.countryCode} onChange={set("countryCode")} inputMode="numeric" maxLength={4} /><span className="cs-hint">Added to 10-digit numbers. India is 91.</span></Field>
          </div>
          <p className="cs-hint">{HELP[p]}</p>

          {p === "Custom" && (
            <>
              <div className="cs-grid cs-grid-host">
                <Field label="Web address" required><Input value={form.customUrl} onChange={set("customUrl")} placeholder="https://api.provider.com/send?to={to}&text={message}" spellCheck={false} /></Field>
                <Field label="Method"><Select value={form.customMethod} onChange={set("customMethod")} options={["POST", "GET"]} /></Field>
              </div>
              <Field label="Header"><Input value={form.customHeader} onChange={set("customHeader")} placeholder="Authorization: {secret}" spellCheck={false} /></Field>
              {form.customMethod === "POST" && <Field label="Body"><TextArea rows={4} value={form.customBody} onChange={set("customBody")} placeholder={'{"to":"{to}","text":"{message}","from":"{sender}"}'} spellCheck={false} /></Field>}
            </>
          )}
          {p !== "Demo" && (
            <div className="cs-grid">
              {p === "Twilio" && <Field label="Account SID" required><Input value={form.accountId} onChange={set("accountId")} placeholder="AC..." autoComplete="off" spellCheck={false} /></Field>}
              <Field label={p === "Twilio" ? "Auth token" : "API key"} required={p !== "Custom"}>
                <Input type="password" value={form.apiSecret} onChange={set("apiSecret")} autoComplete="new-password" placeholder={keySaved ? "•••••• saved" : ""} />
                {keySaved && <span className="cs-hint">Leave blank to keep the saved one.</span>}
              </Field>
              <Field label={p === "Twilio" ? "Send from" : "Sender ID"} required={p === "Twilio"}><Input value={form.senderId} onChange={set("senderId")} placeholder={p === "Twilio" ? "+14155550100" : "e.g. ACMEHR"} maxLength={50} /></Field>
            </div>
          )}
          <Switch checked={form.isEnabled} onChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))} label="Send SMS" hint="Turn off to stop all SMS from this account." />
          <div className="cs-actions">
            {dirty && <span className="cs-dirty">Unsaved changes</span>}
            <Button icon={Save} loading={busy === "save"} onClick={save}>Save SMS account</Button>
          </div>
        </div>
      </Card>

      <Card title="Send test SMS">
        <div className="cs-form">
          {!data.isConfigured ? <p className="cs-lead">Save the SMS account first, then send a test.</p> : (
            <>
              {dirty && <Notice tone="warn">The test uses the saved account. Save your changes first.</Notice>}
              <div className="cs-test-row">
                <Field label="Mobile number"><Input type="tel" value={to} onChange={(e) => setTo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && to.trim() && test()} placeholder="98765 43210" /></Field>
                <Button icon={Send} loading={busy === "test"} disabled={!to.trim()} onClick={test}>Send test SMS</Button>
              </div>
            </>
          )}
          {result && (
            <p className={`cs-result ${result.ok ? "ok" : "bad"}`} role="status">
              {result.ok ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}<span>{result.message}</span>
            </p>
          )}
          {data.lastTestOn && !result && (
            <div className="cs-last-test">Last test: {formatDateTime(data.lastTestOn)}, <span className={data.lastTestOk ? "cs-ok" : "cs-bad"}>{data.lastTestOk ? "worked" : `failed. ${data.lastTestError || ""}`}</span></div>
          )}
        </div>
      </Card>
    </div>
  );
}

function Message({ api, item, onSaved }) {
  const [form, setForm] = useState({ body: item.body, providerTemplateId: item.providerTemplateId || "", isEnabled: item.isEnabled });
  const [busy, setBusy] = useState("");
  const dirty = form.body !== item.body || form.providerTemplateId !== (item.providerTemplateId || "") || form.isEnabled !== item.isEnabled;
  const id = `sms-${item.eventKey}`;

  const run = (what, work, done) => async () => {
    setBusy(what);
    try {
      const t = await work();
      setForm({ body: t.body, providerTemplateId: t.providerTemplateId || "", isEnabled: t.isEnabled });
      onSaved(t);
      notifySuccess(done);
    } catch (err) { notifyError(err, "Couldn't save the message."); } finally { setBusy(""); }
  };

  return (
    <Card title={item.name}>
      <div className="cs-form">
        <p className="cs-lead">{item.description} <span className="cs-inline-icon cs-muted"><Users size={13} aria-hidden="true" /> {item.recipients}</span></p>
        <Switch checked={form.isEnabled} onChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))} label="Send this SMS" />
        <Field label="Message">
          <TextArea id={id} rows={3} maxLength={500} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
        </Field>
        <p className="sub-count">{form.body.length} of 500 characters. A long SMS can be charged as two or more.</p>
        <div className="cs-chips">
          {item.placeholders.map((x) => (
            <button key={x} type="button" className="cs-chip" title={`Insert {{${x}}}`} onMouseDown={(e) => e.preventDefault()} onClick={() => {
              const el = document.getElementById(id);
              const [a, b] = [el.selectionStart, el.selectionEnd];
              setForm((f) => ({ ...f, body: `${f.body.slice(0, a)}{{${x}}}${f.body.slice(b)}`.slice(0, 500) }));
            }}>{`{{${x}}}`}</button>
          ))}
        </div>
        <Field label="DLT / provider template ID">
          <Input value={form.providerTemplateId} maxLength={100} onChange={(e) => setForm((f) => ({ ...f, providerTemplateId: e.target.value }))} placeholder="From your SMS provider" />
          <span className="cs-hint">Indian mobile networks only deliver registered (DLT) messages. Use the same text here as in the registered one.</span>
        </Field>
        <div className="cs-actions">
          {dirty && <span className="cs-dirty">Unsaved changes</span>}
          {item.isCustomised && <Button variant="ghost" icon={RotateCcw} loading={busy === "reset"} onClick={run("reset", () => api.resetTemplate(item.eventKey), "Back to the default message.")}>Reset to default</Button>}
          <Button icon={Save} loading={busy === "save"} disabled={!dirty} onClick={run("save", () => api.saveTemplate(item.eventKey, form), "Message saved.")}>Save message</Button>
        </div>
      </div>
    </Card>
  );
}

function Messages({ api }) {
  const { data, error, reload, setData } = useApi(() => api.templates(), [], { silent: true });
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  return <div className="cs-stack">{data.map((t) => <Message key={t.eventKey} api={api} item={t} onSaved={(n) => setData(data.map((x) => (x.eventKey === n.eventKey ? n : x)))} />)}</div>;
}

const TONE = { Sent: "green", Failed: "red", Queued: "amber", Sending: "amber", Demo: "violet" };

function Log({ api }) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi(() => api.log({ status, page, pageSize: 25 }), [status, page], { silent: true });
  if (error && !data) return <LoadError error={error} onRetry={reload} />;
  return (
    <div className="sub-sms">
      <div className="cs-test-row sub-filter">
        <Field label="Status">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={[{ value: "", label: "All" }, "Sent", "Failed", "Queued", { value: "Demo", label: "Demo (not sent)" }]} />
        </Field>
        <Button variant="ghost" icon={RefreshCw} loading={loading && !!data} onClick={reload}>Refresh</Button>
      </div>
      <DataTable
        rowKey="smsId" rows={data?.items} loading={loading && !data} empty="No SMS yet."
        columns={[
          { key: "createdOn", header: "Time", render: (m) => <span className="cs-nowrap">{formatDateTime(m.createdOn)}</span> },
          { key: "eventName", header: "Type" },
          { key: "toNumber", header: "To", render: (m) => `+${m.toNumber}` },
          { key: "body", header: "Message", render: (m) => <span className="sub-reply" style={{ display: "block", maxWidth: "48ch" }}>{m.body}</span> },
          { key: "status", header: "Status", render: (m) => <><Badge color={TONE[m.status]}>{m.status === "Demo" ? "Demo, not sent" : m.status}</Badge>{m.lastError && <div className="cs-small cs-bad sub-reply">{m.lastError}</div>}</> },
        ]}
      />
      <Pager page={page} totalPages={data?.totalPages} totalCount={data?.totalCount} onChange={setPage} />
    </div>
  );
}

const TABS = [{ value: "account", label: "Account" }, { value: "messages", label: "Messages" }, { value: "log", label: "SMS log" }];

/** One page for both: a company's own SMS account, and (platform) the SuperAdmin's. */
export default function SmsSettings({ platform = false }) {
  const api = platform ? platformSmsApi : smsApi;
  const [tab, setTab] = useState("account");
  const { data, error, reload, setData } = useApi(() => api.get(), [], { silent: true });

  return (
    <Page
      eyebrow={platform ? "Platform" : "Communication"}
      title="SMS settings"
      subtitle={platform
        ? "The platform's own SMS account. It only sends subscription messages to company Admins. Companies have their own accounts."
        : "Your company's own SMS account for leave, birthday and announcement messages."}
    >
      {error ? <LoadError error={error} onRetry={reload} /> : !data ? <Spinner /> : (
        <div className="sub-sms">
          {!data.isConfigured && <Notice>No SMS account is saved yet, so no SMS is sent. Emails are not affected.</Notice>}
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
          {tab === "account" ? <Account api={api} data={data} setData={setData} reload={reload} /> : tab === "messages" ? <Messages api={api} /> : <Log api={api} />}
        </div>
      )}
    </Page>
  );
}

export const PlatformSmsSettings = () => <SmsSettings platform />;

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Save, Send, CheckCircle2, XCircle, Server, Radio } from "lucide-react";
import {
  Card, Field, Input, Select, Checkbox, Button, Spinner, notifySuccess, notifyError, formatDateTime,
} from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { Notice, LoadError, Switch, useUnsavedWarning, myEmail, isEmail } from "./shared";
import "./communication.css";

const SECURITY_OPTIONS = [
  { value: "Auto", label: "Auto (pick based on the port)" },
  { value: "StartTls", label: "STARTTLS (port 587)" },
  { value: "SslOnConnect", label: "SSL/TLS (port 465)" },
  { value: "None", label: "None (not recommended)" },
];

const PRESETS = [
  { label: "Gmail", host: "smtp.gmail.com", port: 587, security: "StartTls" },
  { label: "Outlook / Office 365", host: "smtp.office365.com", port: 587, security: "StartTls" },
  { label: "Zoho", host: "smtp.zoho.in", port: 465, security: "SslOnConnect" },
];

const toForm = (d) => ({
  host: d?.host || "",
  port: d?.port ? String(d.port) : "587",
  security: d?.security || "Auto",
  username: d?.username || "",
  password: "",
  clearPassword: false,
  fromEmail: d?.fromEmail || "",
  fromName: d?.fromName || "",
  replyTo: d?.replyTo || "",
  isEnabled: d?.isEnabled ?? true,
});

const sameForm = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/**
 * Mail server settings + test email. Shared by the company page and the
 * SuperAdmin platform default page.
 *
 * api: { get(), save(body), test(to), queueStatus() }
 * showPlatformNotice: show the "using platform default" notice (company only)
 */
export default function MailServerForm({ api, showPlatformNotice = false, testHint }) {
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState(null);

  const [form, setForm] = useState(toForm(null));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [testTo, setTestTo] = useState(myEmail());
  const [testError, setTestError] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const d = await api.get();
      setSettings(d);
      setForm(toForm(d));
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
    try {
      setQueue(await api.queueStatus());
    } catch {
      setQueue(null);
    }
    // api objects are module-level constants
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);

  const saved = useMemo(() => toForm(settings), [settings]);
  const dirty = !!settings && !sameForm(form, saved);
  useUnsavedWarning(dirty);

  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const applyPreset = (p) => {
    setForm((f) => ({ ...f, host: p.host, port: String(p.port), security: p.security }));
    setErrors((x) => ({ ...x, host: undefined, port: undefined }));
  };

  const validate = () => {
    const next = {};
    const port = Number(form.port);
    if (!form.host.trim()) next.host = "Enter the mail server (SMTP host), e.g. smtp.gmail.com.";
    if (!Number.isInteger(port) || port < 1 || port > 65535) next.port = "Port must be between 1 and 65535 (usually 587 or 465).";
    if (!isEmail(form.fromEmail)) next.fromEmail = "Enter a valid sender email address.";
    if (form.replyTo.trim() && !isEmail(form.replyTo)) next.replyTo = "Reply-to must be a valid email address.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const body = {
        host: form.host.trim(),
        port: Number(form.port),
        security: form.security,
        username: form.username.trim() || null,
        password: form.clearPassword ? null : form.password || null,
        clearPassword: form.clearPassword,
        fromEmail: form.fromEmail.trim(),
        fromName: form.fromName.trim() || null,
        replyTo: form.replyTo.trim() || null,
        isEnabled: form.isEnabled,
      };
      const d = await api.save(body);
      setSettings(d);
      setForm(toForm(d));
      notifySuccess("Mail server saved.");
    } catch (err) {
      notifyError(err, "Couldn't save the mail server.");
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    if (!isEmail(testTo)) {
      setTestError("Enter a valid email address to send the test to.");
      return;
    }
    setTestError("");
    setTesting(true);
    setTestResult(null);
    try {
      const r = await api.test(testTo.trim());
      setTestResult(r);
      try { setSettings(await api.get()); } catch { /* keep what we have */ }
    } catch (err) {
      setTestResult({ ok: false, message: errorMessage(err, "Couldn't send the test email.") });
    } finally {
      setTesting(false);
    }
  };

  if (loading && !settings) return <Spinner />;
  if (loadError) return <LoadError error={loadError} onRetry={load} />;

  const hasPassword = settings?.hasPassword;

  return (
    <div className="cs-stack">
      <div className="cs-status">
        {showPlatformNotice && settings?.usingPlatformDefault && (
          <Notice>You haven't set up your own mail server yet, so emails are sent from the platform's default account.</Notice>
        )}
        {queue && (
          <p className={`cs-queue ${queue.connected ? "ok" : "off"}`}>
            <Radio size={14} aria-hidden="true" />
            {!queue.enabled
              ? "Email queue is turned off — emails are sent directly."
              : queue.connected
                ? "Email queue: connected"
                : "Email queue offline — emails are sent directly until it's back"}
          </p>
        )}
      </div>

      <Card title="Server details">
        <div className="cs-form">
          <div className="cs-presets">
            <span className="cs-presets-label">Quick setup</span>
            <div className="hx-row">
              {PRESETS.map((p) => (
                <Button key={p.label} variant="ghost" size="sm" icon={Server} onClick={() => applyPreset(p)}>
                  {p.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="cs-grid cs-grid-host">
            <Field label="Host" required error={errors.host}>
              <Input value={form.host} onChange={set("host")} placeholder="smtp.gmail.com" autoComplete="off" spellCheck={false} />
            </Field>
            <Field label="Port" required error={errors.port}>
              <Input type="number" inputMode="numeric" min={1} max={65535} value={form.port} onChange={set("port")} />
            </Field>
          </div>

          <Field label="Security">
            <Select value={form.security} onChange={set("security")} options={SECURITY_OPTIONS} />
          </Field>

          <div className="cs-grid">
            <Field label="Username">
              <Input value={form.username} onChange={set("username")} placeholder="Usually your full email address" autoComplete="off" spellCheck={false} />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={form.password}
                onChange={set("password")}
                placeholder={hasPassword ? "•••••• saved" : ""}
                autoComplete="new-password"
                disabled={form.clearPassword}
              />
              <span className="cs-hint">
                {hasPassword ? "Leave blank to keep the saved password. " : ""}
                Gmail and Outlook need an app password, not your normal sign-in password.
              </span>
            </Field>
          </div>
          {hasPassword && (
            <Checkbox label="Remove saved password" checked={form.clearPassword} onChange={set("clearPassword")} />
          )}

          <div className="cs-grid">
            <Field label="Sender email" required error={errors.fromEmail}>
              <Input type="email" value={form.fromEmail} onChange={set("fromEmail")} placeholder="hr@yourcompany.com" />
            </Field>
            <Field label="Sender name">
              <Input value={form.fromName} onChange={set("fromName")} placeholder="e.g. Acme HR" />
            </Field>
          </div>

          <Field label="Reply-to" error={errors.replyTo}>
            <Input type="email" value={form.replyTo} onChange={set("replyTo")} placeholder="Optional — where replies should go" />
          </Field>

          <Switch
            checked={form.isEnabled}
            onChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))}
            label="Send emails from this server"
            hint={showPlatformNotice ? "Turn off to fall back to the platform's default account." : "Turn off to stop using this server."}
          />

          <div className="cs-actions">
            {dirty && <span className="cs-dirty">Unsaved changes</span>}
            <Button icon={Save} onClick={save} loading={saving}>Save mail server</Button>
          </div>
        </div>
      </Card>

      <Card title="Send test email">
        <div className="cs-form">
          <p className="cs-lead">{testHint || "Check that the saved settings work by sending a short email."}</p>
          {dirty && <Notice tone="warn">The test uses the saved settings. Save your changes first.</Notice>}
          <div className="cs-test-row">
            <Field label="Send to" error={testError}>
              <Input
                type="email"
                value={testTo}
                onChange={(e) => { setTestTo(e.target.value); setTestError(""); }}
                onKeyDown={(e) => e.key === "Enter" && sendTest()}
                placeholder="you@yourcompany.com"
              />
            </Field>
            <Button icon={Send} onClick={sendTest} loading={testing}>
              Send test email
            </Button>
          </div>

          {testResult && (
            <p className={`cs-result ${testResult.ok ? "ok" : "bad"}`} role="status">
              {testResult.ok ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
              <span>{testResult.message}</span>
            </p>
          )}

          {settings?.lastTestOn && (
            <div className="cs-last-test">
              <span>Last test: {formatDateTime(settings.lastTestOn)} — </span>
              {settings.lastTestOk ? (
                <span className="cs-ok">worked</span>
              ) : (
                <span className="cs-bad">failed{settings.lastTestError ? `: ${settings.lastTestError}` : ""}</span>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import {
  Page, Card, Field, Input, Select, Button, Spinner, notifySuccess, notifyError,
} from "../../../components/hrms";
import { commSettingsApi } from "../../../services/hrmsApi";
import { LoadError, useUnsavedWarning } from "./shared";
import "./communication.css";

const toForm = (s) => ({
  appBaseUrl: s?.appBaseUrl || "",
  timeZoneId: s?.timeZoneId || "",
  meetingBaseUrl: s?.meetingBaseUrl || "https://meet.jit.si",
  chatMaxFileMb: s?.chatMaxFileMb ? String(s.chatMaxFileMb) : "15",
});

const isHttpUrl = (v) => {
  try {
    const u = new URL(String(v).trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

export default function CommunicationGeneral() {
  const [settings, setSettings] = useState(null);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(toForm(null));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [zoneFilter, setZoneFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, tz] = await Promise.all([commSettingsApi.general(), commSettingsApi.timeZones().catch(() => [])]);
      setSettings(s);
      setForm(toForm(s));
      setZones(Array.isArray(tz) ? tz : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saved = useMemo(() => toForm(settings), [settings]);
  const dirty = !!settings && Object.keys(form).some((k) => form[k] !== saved[k]);
  useUnsavedWarning(dirty);

  const zoneOptions = useMemo(() => {
    const q = zoneFilter.trim().toLowerCase();
    const list = q
      ? zones.filter((z) => z.id === form.timeZoneId || `${z.name} ${z.id}`.toLowerCase().includes(q))
      : zones;
    const opts = list.map((z) => ({ value: z.id, label: z.name || z.id }));
    if (form.timeZoneId && !zones.some((z) => z.id === form.timeZoneId)) {
      opts.unshift({ value: form.timeZoneId, label: form.timeZoneId });
    }
    return opts;
  }, [zones, zoneFilter, form.timeZoneId]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const save = async () => {
    const next = {};
    const mb = Number(form.chatMaxFileMb);
    if (!isHttpUrl(form.appBaseUrl)) next.appBaseUrl = "App address must be a full web address, like https://hr.yourcompany.com.";
    if (!isHttpUrl(form.meetingBaseUrl)) next.meetingBaseUrl = "Meeting room address must be a full web address, like https://meet.jit.si.";
    if (!form.timeZoneId) next.timeZoneId = "Pick a time zone from the list.";
    if (!Number.isInteger(mb) || mb < 1 || mb > 100) next.chatMaxFileMb = "Chat file size limit must be between 1 and 100 MB.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const s = await commSettingsApi.saveGeneral({
        appBaseUrl: form.appBaseUrl.trim(),
        timeZoneId: form.timeZoneId,
        meetingBaseUrl: form.meetingBaseUrl.trim(),
        chatMaxFileMb: mb,
      });
      setSettings(s);
      setForm(toForm(s));
      notifySuccess("Settings saved.");
    } catch (err) {
      notifyError(err, "Couldn't save the settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page
      eyebrow="Communication"
      title="Meetings & chat"
      subtitle="Where links in emails point, which time zone they use, and how video meetings and chat behave."
    >
      {loading && !settings ? (
        <Spinner />
      ) : error ? (
        <LoadError error={error} onRetry={load} />
      ) : (
        <div className="cs-stack">
          <Card title="Links and time">
            <div className="cs-form">
              <Field label="App address" required error={errors.appBaseUrl}>
                <Input type="url" value={form.appBaseUrl} onChange={set("appBaseUrl")} placeholder="https://hr.yourcompany.com" spellCheck={false} />
                <span className="cs-hint">Used for the links inside emails, so people land on the right site.</span>
              </Field>
              {form.appBaseUrl.trim().replace(/\/$/, "") !== window.location.origin && (
                <div>
                  <Button
                    variant="ghost"
                    size="sm"
                    title={window.location.origin}
                    onClick={() => { setForm((f) => ({ ...f, appBaseUrl: window.location.origin })); setErrors((x) => ({ ...x, appBaseUrl: undefined })); }}
                  >
                    Use this site's address
                  </Button>
                </div>
              )}

              <div className="cs-tz">
                <Field label="Find a time zone">
                  <Input
                    type="search"
                    value={zoneFilter}
                    onChange={(e) => setZoneFilter(e.target.value)}
                    placeholder="Type a city or region, e.g. Kolkata"
                  />
                </Field>
                <Field label="Time zone" required error={errors.timeZoneId}>
                  <Select value={form.timeZoneId} onChange={set("timeZoneId")} options={zoneOptions} placeholder={form.timeZoneId ? undefined : "Choose a time zone"} />
                  <span className="cs-hint">Times in emails and scheduled emails, like birthday wishes, follow this zone.</span>
                </Field>
              </div>
            </div>
          </Card>

          <Card title="Meetings">
            <div className="cs-form">
              <Field label="Video room address" required error={errors.meetingBaseUrl}>
                <Input type="url" value={form.meetingBaseUrl} onChange={set("meetingBaseUrl")} placeholder="https://meet.jit.si" spellCheck={false} />
                <span className="cs-hint">
                  New meetings get a room on this server. Point it at your own Jitsi server if you have one.
                  On meet.jit.si the first person to join may be asked to sign in to start the room.
                </span>
              </Field>
            </div>
          </Card>

          <Card title="Chat">
            <div className="cs-form">
              <Field label="Largest file people can share in chat (MB)" required error={errors.chatMaxFileMb}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  value={form.chatMaxFileMb}
                  onChange={set("chatMaxFileMb")}
                  className="hx-input cs-num"
                />
                <span className="cs-hint">Between 1 and 100.</span>
              </Field>
            </div>
          </Card>

          <div className="cs-actions cs-actions-page">
            {dirty && <span className="cs-dirty">Unsaved changes</span>}
            <Button icon={Save} onClick={save} loading={saving}>Save settings</Button>
          </div>
        </div>
      )}
    </Page>
  );
}

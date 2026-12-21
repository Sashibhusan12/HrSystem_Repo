import React, { useEffect, useState } from "react";
import { CheckCircle2, PlugZap, Save, XCircle } from "lucide-react";
import {
  Badge, Button, Card, DataTable, Field, Input, Modal, Page, Spinner,
  formatDate, formatDateTime, formatNumber, notifyError, notifySuccess, useApi,
} from "../../components/hrms";
import { platformAiApi as api } from "../../services/hrmsApi";
import { LoadError, Notice, Switch } from "../settings/communication/shared";
import "../settings/communication/communication.css";
import "../subscription/subscription.css";

const companyState = (c) => (!c.isEnabled ? ["gray", "Off"] : c.agreedOn ? ["green", "On"] : ["amber", "Waiting for the Admin to agree"]);

function Companies({ platformLimit }) {
  const { data, loading, error, reload } = useApi(() => api.companies(), [], { silent: true });
  const [edit, setEdit] = useState(null); // { company, isEnabled, monthlyLimit }
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await api.saveCompany(edit.company.tenantId, { isEnabled: edit.isEnabled, monthlyLimit: edit.monthlyLimit === "" ? null : Number(edit.monthlyLimit) });
      notifySuccess(`AI settings saved for ${edit.company.companyName}.`);
      setEdit(null);
      reload();
    } catch (err) { notifyError(err, "Couldn't save."); } finally { setBusy(false); }
  };
  if (error && !data) return <LoadError error={error} onRetry={reload} />;

  return (
    <>
      <DataTable
        columns={[
          { key: "companyName", header: "Company" },
          { key: "state", header: "AI", render: (c) => <><Badge color={companyState(c)[0]}>{companyState(c)[1]}</Badge>{c.agreedOn && <span className="hx-sub">Agreed {formatDate(c.agreedOn)}</span>}</> },
          { key: "used", header: "Uses this month", align: "right", render: (c) => `${formatNumber(c.used)} / ${formatNumber(c.monthlyLimit ?? platformLimit)}` },
          { key: "cost", header: "Cost (estimate)", align: "right", render: (c) => `US$ ${Number(c.cost).toFixed(2)}` },
          { key: "act", header: "", align: "right", render: (c) => <Button size="sm" variant="ghost" onClick={() => setEdit({ company: c, isEnabled: c.isEnabled, monthlyLimit: c.monthlyLimit ?? "" })}>Change</Button> },
        ]}
        rows={data}
        rowKey="tenantId"
        loading={loading && !data}
        empty="No companies yet."
      />
      <Modal
        open={!!edit}
        title={edit?.company.companyName}
        onClose={() => setEdit(null)}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button icon={Save} loading={busy} onClick={save}>Save</Button></>}
      >
        {edit && (
          <div className="cs-form">
            <Switch checked={edit.isEnabled} onChange={(v) => setEdit({ ...edit, isEnabled: v })} label="This company may use AI" hint="It starts after the company's Admin reads what is sent to the AI and agrees." />
            <Field label="Uses per month">
              <Input type="number" min={1} max={1000000} value={edit.monthlyLimit} onChange={(e) => setEdit({ ...edit, monthlyLimit: e.target.value })} placeholder={`${platformLimit} (same as all companies)`} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function AiSettings() {
  const { data, loading, error, reload, setData } = useApi(() => api.settings(), [], { silent: true });
  const [form, setForm] = useState({ apiSecret: "", model: "", isEnabled: false, monthlyLimit: 500 });
  const [busy, setBusy] = useState("");

  useEffect(() => { if (data) setForm({ apiSecret: "", model: data.model, isEnabled: data.isEnabled, monthlyLimit: data.monthlyLimit }); }, [data]);

  const title = { eyebrow: "Platform", title: "AI settings", subtitle: "The AI account for the HR Assistant and AI tools, and which companies may use them." };
  if (loading && !data) return <Page {...title}><Spinner /></Page>;
  if (error && !data) return <Page {...title}><LoadError error={error} onRetry={reload} /></Page>;

  const set = (k) => (e) => { const { value } = e.target; setForm((f) => ({ ...f, [k]: value })); };
  const demo = data.model === "demo";
  const dirty = !!form.apiSecret || form.model !== data.model || form.isEnabled !== data.isEnabled || Number(form.monthlyLimit) !== data.monthlyLimit;

  const save = async () => {
    setBusy("save");
    try { setData(await api.saveSettings({ ...form, monthlyLimit: Number(form.monthlyLimit) || 0 })); notifySuccess("AI settings saved."); }
    catch (err) { notifyError(err, "Couldn't save the AI settings."); }
    finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test");
    try { await api.test(); setData(await api.settings()); }
    catch (err) { notifyError(err, "Couldn't test the key."); }
    finally { setBusy(""); }
  };

  return (
    <Page {...title}>
      <div className="cs-stack">
        <Card title="AI account">
          <div className="cs-form">
            <Field label="API key (optional)">
              <Input type="password" value={form.apiSecret} onChange={set("apiSecret")} autoComplete="new-password" spellCheck={false} placeholder={data.hasSecret ? "•••••• saved" : "sk-ant-..."} />
            </Field>
            <p className="cs-hint">Needed only for the Claude models. Create the key at platform.claude.com, under API keys. That account pays for the use, so add credit and set a spending limit there. The key is kept encrypted and is never shown again. Demo needs no key and costs nothing.</p>
            <fieldset className="sub-choice" aria-label="AI model">
              {data.models.map((m) => (
                <label key={m.id} className={form.model === m.id ? "on" : ""}>
                  <input type="radio" name="model" value={m.id} checked={form.model === m.id} onChange={set("model")} />
                  <span>{m.name}<small>{m.hint}</small></span>
                </label>
              ))}
            </fieldset>
            <div style={{ maxWidth: 240 }}>
              <Field label="Monthly uses per company"><Input type="number" min={1} max={1000000} value={form.monthlyLimit} onChange={set("monthlyLimit")} /></Field>
            </div>
            <Switch checked={form.isEnabled} onChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))} label="AI is on" hint="Off stops AI for all companies at once." />
            <div className="cs-actions">
              {dirty && <span className="cs-dirty">Unsaved changes</span>}
              {(data.hasSecret || demo) && !dirty && <Button variant="ghost" icon={PlugZap} loading={busy === "test"} onClick={test}>{demo ? "Test" : "Test key"}</Button>}
              <Button icon={Save} loading={busy === "save"} onClick={save}>Save AI settings</Button>
            </div>
            {data.isEnabled && !data.hasSecret && !demo && !dirty && (
              <p className="cs-result bad" role="status"><XCircle size={16} aria-hidden="true" /><span>No API key is saved, so AI stays off. Add a key, or choose Demo.</span></p>
            )}
            {data.lastTestOn && !dirty && (
              <p className={`cs-result ${data.lastTestOk ? "ok" : "bad"}`} role="status">
                {data.lastTestOk ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
                <span>{data.lastTestOk ? (demo ? "Demo mode works." : "The key works.") : data.lastTestError} Tested {formatDateTime(data.lastTestOn)}.</span>
              </p>
            )}
          </div>
        </Card>
      </div>
      <Notice>To give a company AI, press Change below and switch it on. Then tick HR Assistant and AI Tools in Menu Permissions. Last, the company's Admin opens the page and agrees.</Notice>
      <Companies platformLimit={data.monthlyLimit} />
    </Page>
  );
}

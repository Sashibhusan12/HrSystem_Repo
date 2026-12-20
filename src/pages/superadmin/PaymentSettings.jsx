import React, { useEffect, useState } from "react";
import { Save, PlugZap, CheckCircle2, XCircle } from "lucide-react";
import { Page, Card, Field, Input, Button, Spinner, useApi, notifySuccess, notifyError } from "../../components/hrms";
import { platformSubscriptionApi as api } from "../../services/hrmsApi";
import { LoadError, Notice } from "../settings/communication/shared";
import "../settings/communication/communication.css";
import "../subscription/subscription.css";

const CHOICES = [
  { value: "Demo", label: "Demo payment", hint: "For practice. No money is taken, but the plan is added as if the company had paid. Don't use this with real customers." },
  { value: "Razorpay", label: "Razorpay", hint: "Companies pay by UPI, card or net banking in Razorpay's own window. Needs your Razorpay keys." },
  { value: "Off", label: "No online payment", hint: "Companies can only send a request, and you approve it." },
];

export default function PaymentSettings() {
  const { data, loading, error, reload, setData } = useApi(() => api.paymentSettings(), [], { silent: true });
  const [form, setForm] = useState({ provider: "Demo", keyId: "", keySecret: "" });
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => { if (data) setForm({ provider: data.provider, keyId: data.keyId || "", keySecret: "" }); }, [data]);

  const title = { eyebrow: "Platform", title: "Payment settings", subtitle: "How companies pay when they buy or renew a plan." };
  if (loading && !data) return <Page {...title}><Spinner /></Page>;
  if (error && !data) return <Page {...title}><LoadError error={error} onRetry={reload} /></Page>;

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setResult(null); };
  const sameKey = form.keyId.trim() === (data.keyId || "");
  const dirty = form.provider !== data.provider || !sameKey || !!form.keySecret;

  const save = async () => {
    setBusy("save");
    try { setData(await api.savePaymentSettings(form)); notifySuccess("Payment settings saved."); }
    catch (err) { notifyError(err, "Couldn't save the payment settings."); }
    finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test");
    try { setResult(await api.testPaymentSettings()); } catch (err) { notifyError(err, "Couldn't test the keys."); } finally { setBusy(""); }
  };

  return (
    <Page {...title}>
      <div className="cs-stack">
        <Card title="How companies pay">
          <div className="cs-form">
            <fieldset className="sub-choice">
              {CHOICES.map((c) => (
                <label key={c.value} className={form.provider === c.value ? "on" : ""}>
                  <input type="radio" name="provider" value={c.value} checked={form.provider === c.value} onChange={set("provider")} />
                  <span>{c.label}<small>{c.hint}</small></span>
                </label>
              ))}
            </fieldset>
            {form.provider === "Razorpay" && (
              <>
                <div className="cs-grid">
                  <Field label="Key ID" required><Input value={form.keyId} onChange={set("keyId")} placeholder="rzp_test_..." autoComplete="off" spellCheck={false} /></Field>
                  <Field label="Key secret" required={!data.hasSecret || !sameKey}>
                    <Input type="password" value={form.keySecret} onChange={set("keySecret")} autoComplete="new-password" placeholder={data.hasSecret && sameKey ? "•••••• saved" : ""} />
                  </Field>
                </div>
                <p className="cs-hint">In the Razorpay Dashboard, open Account &amp; Settings, then API Keys. Keys that start with rzp_test_ take no real money. Keys that start with rzp_live_ take real money.</p>
              </>
            )}
            <div className="cs-actions">
              {dirty && <span className="cs-dirty">Unsaved changes</span>}
              {data.provider === "Razorpay" && !dirty && <Button variant="ghost" icon={PlugZap} loading={busy === "test"} onClick={test}>Test keys</Button>}
              <Button icon={Save} loading={busy === "save"} onClick={save}>Save payment settings</Button>
            </div>
            {result && (
              <p className={`cs-result ${result.ok ? "ok" : "bad"}`} role="status">
                {result.ok ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}<span>{result.message}</span>
              </p>
            )}
          </div>
        </Card>
        {data.provider === "Demo" && <Notice tone="warn">Demo payment is on now: any company Admin can add a plan without paying. Change this before you go live.</Notice>}
      </div>
    </Page>
  );
}

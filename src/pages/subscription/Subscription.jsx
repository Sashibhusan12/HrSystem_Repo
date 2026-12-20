import React, { useState } from "react";
import { Users, CalendarClock, Check, ShieldCheck, MessageSquare, CreditCard } from "lucide-react";
import {
  Page, Card, Button, Badge, DataTable, Modal, Field, TextArea, Spinner,
  useApi, formatDate, formatDateTime, notifySuccess, notifyError,
} from "../../components/hrms";
import { subscriptionApi } from "../../services/hrmsApi";
import { LoadError, Notice } from "../settings/communication/shared";
import DemoCheckout from "./DemoCheckout";
import { rupees, planLength, limitText, endText, ORDER_TONE, orderStatusText, announceChange, openRazorpay } from "./helpers";
import "./subscription.css";

const STATE = {
  NoDate: { tone: "gray", label: "No end date" },
  Active: { tone: "green", label: "Active" },
  Expiring: { tone: "amber", label: "Ending soon" },
  Expired: { tone: "red", label: "Ended" },
};

function CurrentPlan({ data }) {
  const { status, current, upcoming, employeeCount, employeeLimit } = data;
  const state = STATE[status.state] || STATE.NoDate;
  const used = employeeLimit ? Math.min(100, Math.round((employeeCount / employeeLimit) * 100)) : 0;
  return (
    <section className={`sub-now sub-now-${status.state.toLowerCase()}`} aria-label="Your plan">
      <div className="sub-now-main">
        <div className="sub-now-title">
          <h2>{status.planName || "No plan"}</h2>
          <Badge color={state.tone}>{state.label}</Badge>
          {status.isTrial && <Badge color="violet">Trial</Badge>}
        </div>
        <p className="sub-now-when">
          {status.state === "NoDate"
            ? "No end date is recorded for your plan, so you won't get reminders. Buying a plan starts it today."
            : endText(status)}
        </p>
        {upcoming.map((p) => (
          <p key={p.subscriptionId} className="sub-next">
            <CalendarClock size={15} aria-hidden="true" /> Next: {p.planName}, {formatDate(p.startsOn)} to {formatDate(p.endsOn)}
          </p>
        ))}
      </div>
      <dl className="sub-facts">
        {current && <div><dt>Started</dt><dd>{formatDate(current.startsOn)}</dd></div>}
        {status.endsOn && <div><dt>Last day</dt><dd>{formatDate(status.endsOn)}</dd></div>}
        <div>
          <dt>Employees</dt>
          <dd>{employeeCount} of {employeeLimit ?? "unlimited"}</dd>
          {employeeLimit > 0 && <span className="sub-meter" aria-hidden="true"><span className={used >= 90 ? "high" : ""} style={{ width: `${used}%` }} /></span>}
        </div>
      </dl>
    </section>
  );
}

export default function Subscription() {
  const { data, loading, error, reload } = useApi(() => subscriptionApi.overview(), [], { silent: true });
  const [buying, setBuying] = useState(null); // plan waiting for confirmation
  const [asking, setAsking] = useState(null); // plan for a request
  const [note, setNote] = useState("");
  const [demo, setDemo] = useState(null);     // open demo checkout
  const [busy, setBusy] = useState(false);

  const changed = () => { reload(); announceChange(); };

  const run = async (work, fallback) => {
    setBusy(true);
    try { await work(); } catch (err) { notifyError(err, fallback); } finally { setBusy(false); }
  };

  const paid = (order) => {
    if (order.status === "Paid") notifySuccess(`${order.planName} plan added: ${formatDate(order.startsOn)} to ${formatDate(order.endsOn)}.`);
    else notifyError("The payment failed. Nothing was changed. You can try again.");
    changed();
  };

  const startPayment = () => run(async () => {
    const order = await subscriptionApi.createOrder(buying.planId);
    setBuying(null);
    if (order.provider === "Demo") { setDemo(order); return; }
    const result = await openRazorpay(order);
    if (!result) { changed(); return; } // closed: stays in the history as "Not finished"
    paid(await subscriptionApi.verify(order.orderId, result));
  }, "Couldn't start the payment.");

  const sendRequest = () => run(async () => {
    await subscriptionApi.request({ planId: asking.planId, note });
    setAsking(null);
    setNote("");
    notifySuccess("Request sent to the SuperAdmin. You'll get an email when it's answered.");
    changed();
  }, "Couldn't send the request.");

  const check = (o) => run(async () => {
    const r = await subscriptionApi.check(o.orderId);
    if (r.status === "Paid") paid(r); else notifyError("Razorpay has no completed payment for this order.");
  }, "Couldn't check the payment.");

  const cancel = (o) => run(async () => { await subscriptionApi.cancel(o.orderId); changed(); }, "Couldn't cancel it.");

  const title = { eyebrow: "Administration", title: "Subscription", subtitle: "Your plan, when it ends, and how to renew it." };
  if (loading && !data) return <Page {...title}><Spinner /></Page>;
  if (error && !data) return <Page {...title}><LoadError error={error} onRetry={reload} /></Page>;

  const canPay = data.paymentProvider !== "Off";
  const waiting = data.orders.find((o) => o.status === "Requested");

  const columns = [
    { key: "orderNo", header: "No." },
    { key: "createdOn", header: "Date", render: (o) => formatDateTime(o.createdOn) },
    { key: "planName", header: "Plan", render: (o) => <>{o.planName}<div className="cs-muted cs-small">{o.kind === "Request" ? "Request" : o.method || "Online payment"}</div></> },
    { key: "amount", header: "Price", align: "right", render: (o) => rupees(o.amount) },
    { key: "period", header: "Period", render: (o) => (o.startsOn ? `${formatDate(o.startsOn)} to ${formatDate(o.endsOn)}` : "—") },
    {
      key: "status", header: "Status", render: (o) => (
        <>
          <span className="hx-row"><Badge color={ORDER_TONE[o.status]}>{orderStatusText(o)}</Badge>{o.isDemo && <Badge color="violet">Demo</Badge>}</span>
          {o.gatewayPaymentId && <div className="cs-muted cs-small">{o.gatewayPaymentId}</div>}
          {o.reply && <div className="cs-small sub-reply">SuperAdmin: {o.reply}</div>}
        </>
      ),
    },
    {
      key: "actions", header: "", render: (o) => (
        <span className="hx-row">
          {o.gateway === "Razorpay" && ["Created", "Failed"].includes(o.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => check(o)}>Check payment</Button>}
          {o.status === "Requested" && <Button size="sm" variant="ghost" disabled={busy} onClick={() => cancel(o)}>Cancel request</Button>}
        </span>
      ),
    },
  ];

  return (
    <Page {...title}>
      <div className="sub-page">
        <CurrentPlan data={data} />

        {waiting && <Notice>Your request for the {waiting.planName} plan is waiting for the SuperAdmin.</Notice>}
        {data.paymentProvider === "Demo" && <Notice tone="warn">Payments are in demo mode. No real money is taken, but the plan is added as if you had paid.</Notice>}
        {!canPay && <Notice>Online payment is switched off. Send a request and the SuperAdmin will add the plan.</Notice>}

        <section aria-label="Plans">
          <h2 className="sub-h2">{data.status.state === "NoDate" ? "Choose a plan" : "Renew or change your plan"}</h2>
          {data.plans.length === 0 ? <Notice>No plans have been created yet. Please contact the SuperAdmin.</Notice> : (
            <ul className="sub-plans">
              {data.plans.map((p) => (
                <li key={p.planId} className={`sub-plan ${p.isCurrent ? "current" : ""}`}>
                  <div className="sub-plan-head"><h3>{p.planName}</h3>{p.isCurrent && <Badge color="green">Your plan</Badge>}</div>
                  <p className="sub-price"><strong>{rupees(p.price)}</strong>{p.durationMonths && <span>for {planLength(p.durationMonths)}</span>}</p>
                  <p className="sub-line"><Users size={15} aria-hidden="true" /> {limitText(p.employeeLimit)}</p>
                  {p.blocked ? <p className="sub-blocked">{p.blocked}</p> : (
                    <>
                      <p className="sub-line"><Check size={15} aria-hidden="true" /> {formatDate(p.wouldStartOn)} to {formatDate(p.wouldEndOn)}</p>
                      <div className="sub-plan-actions">
                        {canPay && p.price >= 1 && <Button icon={CreditCard} onClick={() => setBuying(p)}>{p.isCurrent && data.status.state !== "NoDate" ? "Renew" : "Buy plan"}</Button>}
                        <Button variant="ghost" icon={MessageSquare} disabled={!!waiting} title={waiting ? "You already have a request waiting" : undefined} onClick={() => setAsking(p)}>Ask SuperAdmin</Button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <Card title="Payments and requests">
          <DataTable columns={columns} rows={data.orders} rowKey="orderId" empty="No payments or requests yet." />
        </Card>
      </div>

      <Modal
        open={!!buying}
        title="Check your order"
        onClose={() => setBuying(null)}
        footer={<><Button variant="ghost" onClick={() => setBuying(null)}>Back</Button><Button loading={busy} icon={ShieldCheck} onClick={startPayment}>Pay {rupees(buying?.price)}</Button></>}
      >
        {buying && (
          <dl className="hx-kv">
            <dt>Plan</dt><dd>{buying.planName}</dd>
            <dt>Period</dt><dd>{formatDate(buying.wouldStartOn)} to {formatDate(buying.wouldEndOn)}</dd>
            <dt>Employees</dt><dd>{limitText(buying.employeeLimit)}</dd>
            <dt>Price</dt><dd><strong>{rupees(buying.price)}</strong></dd>
          </dl>
        )}
        {data.status.daysLeft >= 0 && <p className="cs-hint">Your current plan continues until {formatDate(data.status.endsOn)}. The new period starts the day after, so you don't lose any days.</p>}
      </Modal>

      <Modal
        open={!!asking}
        title={`Ask for the ${asking?.planName || ""} plan`}
        onClose={() => setAsking(null)}
        footer={<><Button variant="ghost" onClick={() => setAsking(null)}>Back</Button><Button loading={busy} onClick={sendRequest}>Send request</Button></>}
      >
        <p className="cs-lead">The SuperAdmin gets an email and can add the plan without online payment.</p>
        <Field label="Message">
          <TextArea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="Optional. For example: we will pay by bank transfer." />
        </Field>
      </Modal>

      {demo && <DemoCheckout order={demo} onClose={() => { subscriptionApi.cancel(demo.orderId).catch(() => {}).finally(changed); setDemo(null); }} onDone={(o) => { setDemo(null); paid(o); }} />}
    </Page>
  );
}

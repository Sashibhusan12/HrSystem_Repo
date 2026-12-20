import React, { useMemo, useState } from "react";
import { CalendarClock, AlertTriangle, Inbox, HelpCircle } from "lucide-react";
import {
  Page, Grid, StatCard, Tabs, Field, Input, Select, Checkbox, TextArea, Button, Badge, Modal, ConfirmModal, DataTable, Pager, Spinner,
  useApi, formatDate, formatDateTime, todayISO, notifySuccess, notifyError,
} from "../../components/hrms";
import { platformSubscriptionApi as api } from "../../services/hrmsApi";
import { useAuth } from "../../context/AuthContext";
import { LoadError, Notice } from "../settings/communication/shared";
import { rupees, planLength, ORDER_TONE, orderStatusText, endText } from "../subscription/helpers";
import "../settings/communication/communication.css";
import "../subscription/subscription.css";

const STATE = {
  NoDate: ["gray", "No end date"], Active: ["green", "Active"], Expiring: ["amber", "Ending soon"], Expired: ["red", "Ended"],
};
const FILTERS = [
  { value: "", label: "All companies" }, { value: "Expiring", label: "Ending within 7 days" }, { value: "Expired", label: "Ended" },
  { value: "Active", label: "Active" }, { value: "NoDate", label: "No end date" },
];

/** Last day of a plan that starts on iso and lasts n months. */
const lastDay = (iso, months) => {
  const [y, m, d] = iso.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, monthEnd) - 1)).toISOString().slice(0, 10);
};

function SetDates({ company, plans, onClose, onSaved }) {
  const { data: periods } = useApi(() => api.periods(company.tenantId), [company.tenantId], { silent: true });
  const start = plans.find((p) => p.planName === company.planName) || plans[0];
  const [form, setForm] = useState(() => ({
    planId: String(start?.planId || ""), startsOn: todayISO(), endsOn: start?.durationMonths ? lastDay(todayISO(), start.durationMonths) : "", isTrial: company.isTrial, note: "",
  }));
  const [busy, setBusy] = useState(false);

  // A new plan or start date suggests the last day; it can still be changed.
  const change = (k) => (e) => setForm((f) => {
    const next = { ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value };
    const months = plans.find((p) => String(p.planId) === next.planId)?.durationMonths;
    if ((k === "planId" || k === "startsOn") && months && next.startsOn) next.endsOn = lastDay(next.startsOn, months);
    return next;
  });

  const save = async () => {
    setBusy(true);
    try {
      await api.setCompany(company.tenantId, { ...form, planId: Number(form.planId) });
      notifySuccess(`Subscription of ${company.companyName} saved.`);
      onSaved();
    } catch (err) {
      notifyError(err, "Couldn't save the subscription.");
      setBusy(false);
    }
  };

  const active = (periods || []).filter((p) => p.status === "Active");
  return (
    <Modal
      open size="lg" title={`Subscription of ${company.companyName}`} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Back</Button><Button loading={busy} disabled={!form.planId || !form.startsOn || !form.endsOn} onClick={save}>Save subscription</Button></>}
    >
      <div className="cs-form">
        <div className="cs-grid">
          <Field label="Plan" required><Select value={form.planId} onChange={change("planId")} options={plans.map((p) => ({ value: String(p.planId), label: `${p.planName} (${rupees(p.price)})` }))} /></Field>
          <Field label="Note"><Input value={form.note} maxLength={300} onChange={change("note")} placeholder="Optional. For example: paid by bank transfer" /></Field>
          <Field label="Start date" required><Input type="date" value={form.startsOn} onChange={change("startsOn")} /></Field>
          <Field label="Last day" required><Input type="date" min={form.startsOn} value={form.endsOn} onChange={change("endsOn")} /></Field>
        </div>
        <Checkbox label="This is a trial" checked={form.isTrial} onChange={change("isTrial")} />
        {active.length > 0 && (
          <Notice tone="warn">Saving replaces: {active.map((p) => `${p.planName}, ${formatDate(p.startsOn)} to ${formatDate(p.endsOn)}${p.source === "Payment" ? " (paid online)" : ""}`).join("; ")}.</Notice>
        )}
      </div>
    </Modal>
  );
}

function Orders({ kind, onChange }) {
  const [page, setPage] = useState(1);
  const [answer, setAnswer] = useState(null); // { order, approve }
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(() => api.orders({ kind, page, pageSize: 20 }), [kind, page], { silent: true });

  const send = async () => {
    setBusy(true);
    try {
      const r = await (answer.approve ? api.approve : api.reject)(answer.order.orderId, reply);
      notifySuccess(r.message);
      setAnswer(null);
      setReply("");
    } catch (err) {
      notifyError(err, "Couldn't answer the request.");
    } finally {
      setBusy(false);
      reload();
      onChange();
    }
  };

  if (error && !data) return <LoadError error={error} onRetry={reload} />;
  const request = kind === "Request";
  const columns = [
    { key: "orderNo", header: "No." },
    { key: "createdOn", header: "Date", render: (o) => formatDateTime(o.createdOn) },
    { key: "companyName", header: "Company" },
    { key: "planName", header: "Plan", render: (o) => `${o.planName} (${planLength(o.durationMonths)})` },
    { key: "amount", header: "Price", align: "right", render: (o) => rupees(o.amount) },
    request
      ? { key: "note", header: "Message", render: (o) => <><span className="sub-reply">{o.note || "—"}</span>{o.reply && <div className="cs-small cs-muted">Your reply: {o.reply}</div>}</> }
      : { key: "gateway", header: "Payment", render: (o) => <>{o.method || o.gateway}<div className="cs-muted cs-small">{o.gatewayPaymentId || "—"}</div></> },
    { key: "status", header: "Status", render: (o) => <span className="hx-row"><Badge color={ORDER_TONE[o.status]}>{orderStatusText(o)}</Badge>{o.isDemo && <Badge color="violet">Demo</Badge>}</span> },
    { key: "period", header: "Period", render: (o) => (o.startsOn ? `${formatDate(o.startsOn)} to ${formatDate(o.endsOn)}` : "—") },
  ];
  if (request) columns.push({
    key: "act", header: "", render: (o) => o.status === "Requested" && (
      <span className="hx-row">
        <Button size="sm" onClick={() => setAnswer({ order: o, approve: true })}>Approve</Button>
        <Button size="sm" variant="ghost" onClick={() => setAnswer({ order: o, approve: false })}>Reject</Button>
      </span>
    ),
  });
  return (
    <>
      <DataTable columns={columns} rows={data?.items} rowKey="orderId" loading={loading && !data} empty={request ? "No plan requests yet." : "No payments yet."} />
      <Pager page={page} totalPages={data?.totalPages} totalCount={data?.totalCount} onChange={setPage} />
      <Modal
        open={!!answer}
        title={answer?.approve ? "Approve this plan?" : "Reject this request?"}
        onClose={() => setAnswer(null)}
        footer={<><Button variant="ghost" onClick={() => setAnswer(null)}>Back</Button><Button variant={answer?.approve ? "primary" : "danger"} loading={busy} onClick={send}>{answer?.approve ? "Approve plan" : "Reject request"}</Button></>}
      >
        <p className="cs-lead">
          {answer?.approve
            ? `${answer.order.companyName} gets the ${answer.order.planName} plan for ${planLength(answer.order.durationMonths)}, without online payment. Collect ${rupees(answer.order.amount)} yourself. It starts when the current plan ends, or today.`
            : "The company's Admin gets an email with your reason."}
        </p>
        <Field label={answer?.approve ? "Message to the company" : "Reason"}><TextArea rows={3} maxLength={500} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Optional" /></Field>
      </Modal>
    </>
  );
}

export default function Subscriptions() {
  const { getPlans, sendResetLink } = useAuth();
  const [tab, setTab] = useState("companies");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState(null);
  const [resetting, setResetting] = useState(null); // { emails, email } of the company's Admin logins
  const { data: companies, loading, error, reload } = useApi(() => api.companies(), [], { silent: true });
  const { data: waiting, reload: reloadWaiting } = useApi(() => api.orders({ kind: "Request", status: "Requested", pageSize: 5 }), [], { silent: true });
  const { data: plans } = useApi(() => getPlans().then((r) => r.data || []), [], { silent: true });

  const count = useMemo(() => (companies || []).reduce((n, c) => ({ ...n, [c.state]: (n[c.state] || 0) + 1 }), {}), [companies]);
  const refresh = () => { reload(); reloadWaiting(); };
  const open = waiting?.totalCount || 0;

  const sendReset = async () => {
    const r = await sendResetLink(resetting.email);
    if (r?.success) notifySuccess(`Password reset email sent to ${resetting.email}.`);
    else notifyError(r?.message || "Couldn't send the password reset email. Check System Settings, Email Settings.");
    setResetting(null);
  };

  const title = { eyebrow: "Platform", title: "Subscriptions", subtitle: "Which plan each company has, when it ends, and what they have paid or asked for." };
  if (error && !companies) return <Page {...title}><LoadError error={error} onRetry={reload} /></Page>;
  if (loading && !companies) return <Page {...title}><Spinner /></Page>;

  const columns = [
    { key: "companyName", header: "Company", render: (c) => <>{c.companyName}<div className="cs-muted cs-small">{c.companyEmail}</div></> },
    { key: "planName", header: "Plan", render: (c) => <span className="hx-row">{c.planName || "—"}{c.isTrial && <Badge color="violet">Trial</Badge>}</span> },
    { key: "state", header: "Status", render: (c) => <span className="hx-row"><Badge color={STATE[c.state][0]}>{STATE[c.state][1]}</Badge>{!c.isActive && <Badge color="gray">Company inactive</Badge>}</span> },
    { key: "endsOn", header: "Last day", render: (c) => (c.endsOn ? <>{formatDate(c.endsOn)}{c.state !== "Active" && <div className="cs-muted cs-small">{endText(c).split(",")[0].replace(/\.$/, "")}</div>}</> : "—") },
    { key: "employeeCount", header: "Employees", align: "right", render: (c) => `${c.employeeCount} / ${c.employeeLimit ?? "∞"}` },
    {
      key: "act", header: "", render: (c) => (
        <span className="hx-row">
          <Button size="sm" variant="ghost" disabled={!plans?.length} onClick={() => setEditing(c)}>Set dates</Button>
          <Button size="sm" variant="ghost" disabled={!c.adminEmails.length} title={c.adminEmails.length ? undefined : "This company has no Admin login"} onClick={() => setResetting({ emails: c.adminEmails, email: c.adminEmails[0] })}>Reset password</Button>
        </span>
      ),
    },
  ];

  return (
    <Page {...title}>
      <div className="sub-page">
        <Grid cols={4}>
          <StatCard icon={Inbox} label="Requests waiting" value={open} color="var(--c-sky)" />
          <StatCard icon={CalendarClock} label="Ending within 7 days" value={count.Expiring || 0} color="var(--c-saffron)" />
          <StatCard icon={AlertTriangle} label="Ended" value={count.Expired || 0} color="var(--c-rose)" />
          <StatCard icon={HelpCircle} label="No end date" value={count.NoDate || 0} color="var(--c-ink-3)" />
        </Grid>
        {count.NoDate > 0 && <Notice>Companies with no end date get no reminders. Press Set dates to add one.</Notice>}
        {plans && plans.some((p) => !p.durationMonths) && <Notice tone="warn">Some plans have no length, so companies can't buy them. Open Plans and set how many months each one lasts.</Notice>}

        <Tabs value={tab} onChange={setTab} tabs={[{ value: "companies", label: "Companies" }, { value: "Request", label: open ? `Requests (${open})` : "Requests" }, { value: "Payment", label: "Payments" }]} />
        {tab === "companies" ? (
          <>
            <div className="sub-filter"><Field label="Show"><Select value={filter} onChange={(e) => setFilter(e.target.value)} options={FILTERS} /></Field></div>
            <DataTable columns={columns} rows={companies.filter((c) => !filter || c.state === filter)} rowKey="tenantId" empty="No companies here." />
          </>
        ) : <Orders key={tab} kind={tab} onChange={refresh} />}
      </div>

      {editing && <SetDates company={editing} plans={plans} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmModal
        open={!!resetting}
        title="Send password reset email?"
        message={(
          <>
            {`${resetting?.email} gets an email from the platform's mail account with a link to choose a new password. Their current password keeps working until they do.`}
            {resetting?.emails.length > 1 && <Field label="Admin login"><Select value={resetting.email} onChange={(e) => setResetting({ ...resetting, email: e.target.value })} options={resetting.emails} /></Field>}
          </>
        )}
        confirmLabel="Send email"
        onConfirm={sendReset}
        onClose={() => setResetting(null)}
      />
    </Page>
  );
}

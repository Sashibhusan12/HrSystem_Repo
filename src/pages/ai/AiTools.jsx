import React, { useEffect, useRef, useState } from "react";
import { Download, FileUp, Search, Trash2 } from "lucide-react";
import {
  Button, Card, ConfirmModal, DataTable, Field, IconButton, Input, Page, Spinner, Tabs,
  currentRole, exportCsv, formatDate, formatMoney, formatNumber, notifyError, notifySuccess, useApi,
} from "../../components/hrms";
import { aiApi } from "../../services/hrmsApi";
import { LoadError, Notice } from "../settings/communication/shared";
import { HBarList } from "../hr/dashboard/Charts";
import MonthlySummary from "./MonthlySummary";
import { NotReady, WriteBox } from "./shared";

const EXAMPLES = ["Who was late most this month?", "Leave days by department this year", "Employees who joined this year", "Net pay by department last month"];

const show = (type, v) => (v === null || v === undefined || v === "" ? "—" : type === "money" ? formatMoney(v) : type === "date" ? formatDate(v) : type === "number" ? formatNumber(v) : v);

function Report() {
  const [question, setQuestion] = useState("");
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);

  const ask = async (q = question) => {
    if (busy || q.trim().length < 3) return;
    setQuestion(q);
    setBusy(true);
    try { setReport(await aiApi.report(q.trim())); }
    catch (err) { notifyError(err, "Couldn't make the report."); }
    finally { setBusy(false); }
  };

  const value = report?.columns.find((c) => c.key === report.chartValue);
  const inOrder = ["Date", "Month", "Joining month"].includes(report?.columns[0]?.label);
  const bars = report?.chartLabel ? report.rows.slice(0, inOrder ? 31 : 10) : [];

  return (
    <div className="ai-stack">
      <Card>
        <form className="ai-search" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <Field label="What do you want to see?">
            <Input value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Show late arrivals in Sales last month" />
          </Field>
          <Button type="submit" icon={Search} loading={busy} disabled={question.trim().length < 3}>Make report</Button>
        </form>
        <div className="ai-ideas">{EXAMPLES.map((q) => <button type="button" key={q} disabled={busy} onClick={() => ask(q)}>{q}</button>)}</div>
        <p className="cs-hint">Reports cover attendance, leave, employees and locked payroll. The figures come from your HR data, not from the AI.</p>
      </Card>

      {report && !report.ok && <Notice>{report.message}</Notice>}
      {report?.ok && (
        <Card
          title={report.title}
          actions={report.rows.length > 0 && (
            <Button size="sm" variant="ghost" icon={Download} onClick={() => exportCsv(report.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "report", report.columns.map((c) => ({ header: c.label, value: (r) => r[c.key] })), report.rows)}>Export CSV</Button>
          )}
        >
          <div className="ai-stack">
            <p className="cs-lead">Showing: {report.filters}. {report.rows.length < report.totalRows ? `First ${formatNumber(report.rows.length)} of ${formatNumber(report.totalRows)} rows.` : ""}</p>
            {bars.length > 1 && value && (
              <div className="ai-chart">
                <h3>{value.label}{bars.length < report.rows.length ? `, ${inOrder ? "first" : "top"} ${bars.length}` : ""}</h3>
                <HBarList items={bars.map((r) => ({ label: r.code ? `${r[report.chartLabel]} (${r.code})` : r[report.chartLabel], value: r[report.chartValue] }))} formatValue={(v) => show(value.type, v)} />
              </div>
            )}
            <DataTable
              columns={report.columns.map((c) => ({ key: c.key, header: c.label, align: c.type === "number" || c.type === "money" ? "right" : undefined, render: (r) => show(c.type, r[c.key]) }))}
              rows={report.rows}
              empty="Nothing matches this report."
            />
          </div>
        </Card>
      )}
    </div>
  );
}

function Policies() {
  const { data, loading, error, reload } = useApi(() => aiApi.policies(), [], { silent: true });
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const picker = useRef(null);

  const choose = (f) => {
    setFile(f || null);
    if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  };
  const add = async () => {
    setBusy(true);
    try {
      await aiApi.addPolicy(title.trim(), file);
      notifySuccess("Policy added. Employees can ask about it now.");
      setTitle("");
      setFile(null);
      picker.current.value = "";
      reload();
    } catch (err) { notifyError(err, "Couldn't add the policy."); } finally { setBusy(false); }
  };
  const remove = async () => {
    try { await aiApi.deletePolicy(deleting.policyId); notifySuccess("Policy deleted."); setDeleting(null); reload(); }
    catch (err) { notifyError(err, "Couldn't delete the policy."); }
  };

  if (error && !data) return <LoadError error={error} onRetry={reload} />;
  return (
    <div className="ai-stack">
      <Card title="Add a policy">
        <div className="cs-form">
          <div className="cs-grid">
            <Field label="File" required><input ref={picker} className="hx-input" type="file" accept=".pdf,.docx,.txt" onChange={(e) => choose(e.target.files[0])} /></Field>
            <Field label="Title" required><Input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Leave policy" /></Field>
          </div>
          <p className="cs-hint">PDF, Word (.docx) or text, up to 8 MB. Everyone in your company who has the HR Assistant can ask about it, so don't add confidential files.</p>
          <div><Button icon={FileUp} loading={busy} disabled={!file || title.trim().length < 2} onClick={add}>Add policy</Button></div>
        </div>
      </Card>
      <DataTable
        columns={[
          { key: "title", header: "Policy", render: (p) => <>{p.title}<span className="hx-sub">{p.fileName}</span></> },
          { key: "createdOn", header: "Added", render: (p) => formatDate(p.createdOn) },
          { key: "act", header: "", align: "right", render: (p) => <IconButton icon={Trash2} title={`Delete ${p.title}`} onClick={() => setDeleting(p)} /> },
        ]}
        rows={data}
        rowKey="policyId"
        loading={loading && !data}
        empty="No policies yet. Add your leave or work-from-home policy, and employees can ask questions about it."
      />
      <ConfirmModal open={!!deleting} title="Delete policy?" message={deleting && `The assistant will no longer know "${deleting.title}".`} confirmLabel="Delete policy" variant="danger" onConfirm={remove} onClose={() => setDeleting(null)} />
    </div>
  );
}

function Usage({ status, onChange }) {
  const [stopping, setStopping] = useState(false);
  const stop = async () => {
    try { await aiApi.withdraw(); notifySuccess("AI is off for your company."); onChange(); }
    catch (err) { notifyError(err); } finally { setStopping(false); }
  };
  const share = Math.min(100, Math.round((status.used / Math.max(1, status.limit)) * 100));
  return (
    <div className="ai-stack">
      <Card title="Uses this month">
        <p className="ai-used"><strong>{formatNumber(status.used)}</strong> of {formatNumber(status.limit)}</p>
        <div className="hx-bar" role="img" aria-label={`${share}% used`}><span style={{ width: `${share}%` }} /></div>
        <p className="cs-hint" style={{ margin: ".6rem 0 0" }}>One question, report, text or check is one use. The count starts again on the 1st.</p>
      </Card>
      <Card title="Your company's agreement">
        <p className="cs-lead">Agreed on {formatDate(status.agreedOn)}. If an Admin stops it, nobody in your company can use AI until an Admin agrees again. Your policies stay saved.</p>
        {status.canAgree && <div style={{ marginTop: ".9rem" }}><Button variant="danger" onClick={() => setStopping(true)}>Stop using AI</Button></div>}
      </Card>
      <ConfirmModal open={stopping} title="Stop using AI?" message="The HR Assistant and AI tools stop working for everyone in your company." confirmLabel="Stop using AI" variant="danger" onConfirm={stop} onClose={() => setStopping(false)} />
    </div>
  );
}

const TABS = [
  { value: "report", label: "Ask for a report" }, { value: "write", label: "Write" }, { value: "summary", label: "Monthly summary" },
  { value: "policies", label: "Company policies" }, { value: "usage", label: "Usage" },
];

export default function AiTools() {
  const { data: status, loading, error, reload } = useApi(() => aiApi.status(), [], { silent: true });
  const [tab, setTab] = useState("report");
  useEffect(() => { if (tab === "usage") reload(); }, [tab, reload]);

  const head = { eyebrow: "Workspace", title: "AI Tools", subtitle: "Reports, writing and summaries. You check everything before it is used." };
  if (loading && !status) return <Page {...head}><Spinner /></Page>;
  if (error && !status) return <Page {...head}><LoadError error={error} onRetry={reload} /></Page>;
  if (!status.tools) return <Page {...head}><NotReady status={[2, 3].includes(currentRole()) ? status : null} onChange={reload} /></Page>;

  return (
    <Page {...head}>
      {status.demo && <Notice>Demo mode: results come from simple rules in the HRMS, not from AI. Writing keeps your own words and adds a greeting and closing.</Notice>}
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {/* Kept mounted, so a finished report or text isn't lost when looking at another tab. */}
      <div hidden={tab !== "report"}><Report /></div>
      <div hidden={tab !== "write"}><Card title="Write with AI"><WriteBox /></Card></div>
      <div hidden={tab !== "summary"}><Card title="Monthly summary"><MonthlySummary /></Card></div>
      {tab === "policies" && <Policies />}
      {tab === "usage" && <Usage status={status} onChange={reload} />}
    </Page>
  );
}

import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Page, Card, Field, Input, Select, Button, Badge, DataTable, Modal, Pager,
  formatDate, formatDateTime, formatTime, useApi,
} from "../../components/hrms";
import { LoadError } from "../settings/communication/shared";
import { logsApi } from "../../services/hrmsApi";
import { useAuth } from "../../context/AuthContext";
import useLog from "./useLog";
import "./logs.css";

const tone = (action) => {
  if (/failed|deleted|rejected/i.test(action)) return "red";
  if (/created|approved|signed in/i.test(action)) return "green";
  return "gray";
};

/** "ReportingManagerId" → "Reporting manager" */
const fieldName = (f) => {
  const words = f.replace(/Id$/, "").replace(/([a-z\d])([A-Z])/g, "$1 $2").trim();
  return words.charAt(0).toUpperCase() + words.slice(1).replace(/\b[A-Z][a-z]/g, (w) => w.toLowerCase());
};

const readChanges = (json) => {
  try { return JSON.parse(json) || []; } catch { return []; }
};

const who = (r) => r.userName || r.userEmail || "Unknown";

const Detail = ({ row, showCompany, onClose }) => {
  const changes = readChanges(row.changes);
  const hasOld = changes.some((c) => c.old != null);
  const hasNew = changes.some((c) => c.new != null);
  return (
    <Modal open size="lg" title={`${row.module}: ${row.action.toLowerCase()}`} onClose={onClose} footer={<Button variant="ghost" onClick={onClose}>Close</Button>}>
      <dl className="hx-kv">
        <dt>When</dt><dd>{formatDateTime(row.createdOn)}</dd>
        <dt>Who</dt><dd>{[who(row), row.userName && row.userEmail, row.roleName].filter(Boolean).join(", ")}</dd>
        {showCompany && (<><dt>Company</dt><dd>{row.companyName || "Platform"}</dd></>)}
        {row.entityName && (<><dt>Record</dt><dd>{row.entityName}</dd></>)}
        <dt>IP address</dt><dd>{row.ipAddress || "—"}</dd>
        <dt>Browser</dt><dd>{row.userAgent || "—"}</dd>
      </dl>
      {changes.length > 0 && (
        <table className="lg-changes">
          <thead><tr><th>Field</th>{hasOld && <th>{hasNew ? "Before" : "Removed value"}</th>}{hasNew && <th>{hasOld ? "After" : "Value"}</th>}</tr></thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.field}>
                <td>{fieldName(c.field)}</td>
                {hasOld && <td className="lg-old">{c.old ?? "Empty"}</td>}
                {hasNew && <td>{c.new ?? "Empty"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
};

/** Who changed what. SuperAdmin sees every company, Admin their own. */
export default function AuditLog() {
  const { user } = useAuth();
  const isSuperAdmin = String(user?.role ?? "") === "1";
  const log = useLog(logsApi.audit, { module: "" });
  const { data: modules } = useApi(() => logsApi.auditModules(), [], { silent: true });
  const [open, setOpen] = useState(null);

  const columns = [
    { key: "createdOn", header: "When", render: (r) => <span className="lg-two lg-when"><strong>{formatDate(r.createdOn)}</strong><span>{formatTime(r.createdOn)}</span></span> },
    { key: "user", header: "Who", render: (r) => <span className="lg-two"><strong>{who(r)}</strong><span>{r.roleName || (r.userName ? "" : "No matching login")}</span></span> },
    ...(isSuperAdmin ? [{ key: "companyName", header: "Company", render: (r) => r.companyName || "Platform" }] : []),
    { key: "action", header: "Action", render: (r) => <Badge color={tone(r.action)}>{r.action}</Badge> },
    { key: "module", header: "Where", render: (r) => <span className="lg-two"><strong>{r.module}</strong><span>{r.entityName}</span></span> },
    { key: "view", header: "", align: "right", render: (r) => <Button size="sm" variant="ghost" aria-label={`View details of ${r.module} ${r.action}`} onClick={() => setOpen(r)}>View</Button> },
  ];

  return (
    <Page
      title="Audit log"
      subtitle={isSuperAdmin ? "Who signed in and what they changed, in every company." : "Who signed in and what they changed in your company."}
      actions={<Button variant="ghost" icon={RefreshCw} onClick={log.reload} loading={log.loading && !!log.data}>Refresh</Button>}
    >
      <Card>
        <div className="lg-filters">
          <Field label="Search"><Input type="search" value={log.filters.search} onChange={log.set("search")} placeholder="Email, record or action" /></Field>
          <Field label="Where"><Select value={log.filters.module} onChange={log.set("module")} options={[{ value: "", label: "Everywhere" }, ...(modules || []).map((m) => ({ value: m, label: m }))]} /></Field>
          <Field label="From"><Input type="date" value={log.filters.from} max={log.filters.to || undefined} onChange={log.set("from")} /></Field>
          <Field label="To"><Input type="date" value={log.filters.to} min={log.filters.from || undefined} onChange={log.set("to")} /></Field>
        </div>
        {log.error ? <LoadError error={log.error} onRetry={log.reload} /> : (
          <>
            <DataTable columns={columns} rows={log.data?.items} rowKey="auditId" loading={log.loading && !log.data} empty={log.filtered ? "Nothing matches these filters." : "Nothing recorded yet. New changes and sign-ins will appear here."} />
            <Pager page={log.data?.page} totalPages={log.data?.totalPages} totalCount={log.data?.totalCount} onChange={log.setPage} />
          </>
        )}
      </Card>
      {open && <Detail row={open} showCompany={isSuperAdmin} onClose={() => setOpen(null)} />}
    </Page>
  );
}

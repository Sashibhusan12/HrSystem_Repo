import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Page, Card, Field, Input, Button, DataTable, Modal, Pager, Spinner,
  formatDate, formatDateTime, formatTime, useApi,
} from "../../components/hrms";
import { LoadError } from "../settings/communication/shared";
import { logsApi } from "../../services/hrmsApi";
import useLog from "./useLog";
import "./logs.css";

const Detail = ({ id, onClose }) => {
  const { data: e, error, reload } = useApi(() => logsApi.error(id), [id], { silent: true });
  return (
    <Modal open size="lg" title={e ? `Error ${e.reference}` : "Error"} onClose={onClose} footer={<Button variant="ghost" onClick={onClose}>Close</Button>}>
      {error ? <LoadError error={error} onRetry={reload} /> : !e ? <Spinner /> : (
        <>
          <dl className="hx-kv">
            <dt>When</dt><dd>{formatDateTime(e.createdOn)}</dd>
            <dt>Request</dt><dd>{e.method} {e.path}</dd>
            <dt>Status</dt><dd>{e.statusCode}</dd>
            <dt>User</dt><dd>{e.userEmail || "Not signed in"}</dd>
            <dt>Company</dt><dd>{e.companyName || "—"}</dd>
            <dt>IP address</dt><dd>{e.ipAddress || "—"}</dd>
            <dt>Type</dt><dd>{e.errorType}</dd>
            <dt>Message</dt><dd>{e.message}</dd>
          </dl>
          {e.stackTrace && <pre className="lg-stack" tabIndex={0} aria-label="Stack trace">{e.stackTrace}</pre>}
        </>
      )}
    </Modal>
  );
};

/** Everything that failed on the server. SuperAdmin only. */
export default function ErrorLog() {
  const log = useLog(logsApi.errors);
  const [openId, setOpenId] = useState(null);

  const columns = [
    { key: "createdOn", header: "When", render: (r) => <span className="lg-two lg-when"><strong>{formatDate(r.createdOn)}</strong><span>{formatTime(r.createdOn)}</span></span> },
    { key: "message", header: "Error", render: (r) => <span className="lg-two"><strong>{r.errorType}</strong><span className="lg-message">{r.message}</span></span> },
    { key: "path", header: "Request", render: (r) => <span className="lg-two"><strong>{r.method} {r.statusCode}</strong><span>{r.path}</span></span> },
    { key: "userEmail", header: "User", render: (r) => <span className="lg-two"><strong>{r.userEmail || "Not signed in"}</strong><span>{r.companyName}</span></span> },
    { key: "reference", header: "Reference" },
    { key: "view", header: "", align: "right", render: (r) => <Button size="sm" variant="ghost" aria-label={`View error ${r.reference}`} onClick={() => setOpenId(r.errorId)}>View</Button> },
  ];

  return (
    <Page
      title="Error log"
      subtitle="Every request that failed on the server, newest first. Users see the reference in the error message."
      actions={<Button variant="ghost" icon={RefreshCw} onClick={log.reload} loading={log.loading && !!log.data}>Refresh</Button>}
    >
      <Card>
        <div className="lg-filters">
          <Field label="Search"><Input type="search" value={log.filters.search} onChange={log.set("search")} placeholder="Reference, message, path or email" /></Field>
          <Field label="From"><Input type="date" value={log.filters.from} max={log.filters.to || undefined} onChange={log.set("from")} /></Field>
          <Field label="To"><Input type="date" value={log.filters.to} min={log.filters.from || undefined} onChange={log.set("to")} /></Field>
        </div>
        {log.error ? <LoadError error={log.error} onRetry={log.reload} /> : (
          <>
            <DataTable columns={columns} rows={log.data?.items} rowKey="errorId" loading={log.loading && !log.data} empty={log.filtered ? "No errors match these filters." : "No errors recorded."} />
            <Pager page={log.data?.page} totalPages={log.data?.totalPages} totalCount={log.data?.totalCount} onChange={log.setPage} />
          </>
        )}
      </Card>
      {openId && <Detail id={openId} onClose={() => setOpenId(null)} />}
    </Page>
  );
}

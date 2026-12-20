import React, { useCallback, useEffect, useRef, useState } from "react";
import { Clock, CheckCircle2, XCircle, RefreshCw, Send, CalendarCheck, Search } from "lucide-react";
import {
  Page, Grid, StatCard, Field, Input, Select, Button, Badge, Modal, Pager, Spinner, Empty,
  notifySuccess, notifyError, formatDateTime,
} from "../../../components/hrms";
import { commSettingsApi, platformMailApi } from "../../../services/hrmsApi";
import { LoadError, Notice, EmailFrame } from "./shared";
import "./communication.css";
import "../../subscription/subscription.css";

const PlainFrame = ({ actions, children }) => <div className="sub-sms"><div>{actions}</div>{children}</div>;

const PAGE_SIZE = 25;
const REFRESH_MS = 15000;

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "Queued", label: "Queued" },
  { value: "Sending", label: "Sending" },
  { value: "Sent", label: "Sent" },
  { value: "Failed", label: "Failed" },
];
const STATUS_TONE = { Sent: "green", Failed: "red", Queued: "amber", Sending: "amber" };

// Used when the templates list isn't available (e.g. no access to that page).
const FALLBACK_TYPES = [
  { value: "birthday_wish", label: "Birthday wish" },
  { value: "birthday_announce", label: "Birthday announcement" },
  { value: "leave_applied", label: "Leave applied" },
  { value: "leave_cancelled", label: "Leave cancelled" },
  { value: "leave_approved", label: "Leave approved" },
  { value: "leave_rejected", label: "Leave rejected" },
  { value: "announcement", label: "Announcement" },
  { value: "meeting_invite", label: "Meeting invite" },
  { value: "meeting_updated", label: "Meeting updated" },
  { value: "meeting_cancelled", label: "Meeting cancelled" },
];

const canResend = (m) => (m.status === "Sent" || m.status === "Failed") && m.eventKey !== "test";

const StatusBadge = ({ m }) => (
  <span className="cs-status-cell">
    <Badge color={STATUS_TONE[m.status] || "gray"}>{m.status}</Badge>
    {m.attempts > 1 && <span className="cs-muted cs-small">{m.attempts} tries</span>}
  </span>
);

/* ── Detail modal ────────────────────────────────────────────────── */

function LogDetail({ api, id, onClose, onResent }) {
  const [item, setItem] = useState(null);
  const [error, setError] = useState(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    let live = true;
    setItem(null);
    setError(null);
    api.logItem(id).then(
      (d) => live && setItem(d),
      (err) => live && setError(err),
    );
    return () => { live = false; };
  }, [api, id]);

  const resend = async () => {
    setResending(true);
    try {
      const r = await api.resend(id);
      notifySuccess(r?.message || "Queued to send again.");
      onResent();
    } catch (err) {
      notifyError(err, "Couldn't send it again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={item?.subject || "Email"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          {item && canResend(item) && <Button icon={Send} onClick={resend} loading={resending}>Send again</Button>}
        </>
      }
    >
      {error ? (
        <LoadError error={error} />
      ) : !item ? (
        <Spinner />
      ) : (
        <>
          <dl className="hx-kv">
            <dt>Type</dt><dd>{item.eventName || item.eventKey}</dd>
            <dt>To</dt><dd>{item.toAddresses || "—"}</dd>
            {item.ccAddresses && (<><dt>Cc</dt><dd>{item.ccAddresses}</dd></>)}
            {item.bccAddresses && (<><dt>Bcc</dt><dd>{item.bccAddresses}</dd></>)}
            <dt>Status</dt><dd><StatusBadge m={item} /></dd>
            <dt>Created</dt><dd>{formatDateTime(item.createdOn)}</dd>
            <dt>Sent</dt><dd>{item.sentOn ? formatDateTime(item.sentOn) : "Not yet"}</dd>
            {item.sentVia && (<><dt>Sent via</dt><dd>{item.sentVia === "Platform" ? "Platform default account" : "Company mail server"}</dd></>)}
            {item.hasCalendarInvite && (<><dt>Attachment</dt><dd className="cs-inline-icon"><CalendarCheck size={15} aria-hidden="true" /> Calendar invite attached</dd></>)}
          </dl>
          {item.lastError && <Notice tone="error">{item.lastError}</Notice>}
          <EmailFrame html={item.bodyHtml} title="Email as sent" className="cs-frame-tall" />
        </>
      )}
    </Modal>
  );
}

/* ── Page ────────────────────────────────────────────────────────── */

/** platform: the SuperAdmin's own log, shown inside Email Settings instead of on its own page. */
export default function EmailLog({ platform = false }) {
  const api = platform ? platformMailApi : commSettingsApi;
  const Frame = platform ? PlainFrame : Page;
  const [status, setStatus] = useState("");
  const [eventKey, setEventKey] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [types, setTypes] = useState(FALLBACK_TYPES);
  const [openId, setOpenId] = useState(null);
  const seq = useRef(0);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchText]);

  const load = useCallback(async (quiet = false) => {
    const id = ++seq.current;
    if (!quiet) setLoading(true);
    try {
      const [list, sum] = await Promise.all([
        api.log({ status, eventKey, search, page, pageSize: PAGE_SIZE }),
        api.logSummary().catch(() => null),
      ]);
      if (id !== seq.current) return;
      setData(list);
      if (sum) setSummary(sum);
      setError(null);
    } catch (err) {
      if (id === seq.current && !quiet) setError(err);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [api, status, eventKey, search, page]);

  useEffect(() => { load(); }, [load]);

  // Email type names from the template list, when the user can see it.
  useEffect(() => {
    api.templates().then(
      (list) => Array.isArray(list) && list.length && setTypes(list.map((t) => ({ value: t.eventKey, label: t.name }))),
      () => {},
    );
  }, [api]);

  const items = data?.items || [];
  const pending = items.some((m) => m.status === "Queued" || m.status === "Sending");

  // Keep refreshing while something is still on its way.
  useEffect(() => {
    if (!pending) return undefined;
    const t = setInterval(() => load(true), REFRESH_MS);
    return () => clearInterval(t);
  }, [pending, load]);

  const onFilter = (setter) => (e) => { setter(e.target.value); setPage(1); };

  if (error && !data) {
    return (
      <Frame eyebrow="Communication" title="Email log">
        <LoadError error={error} onRetry={() => load()} />
      </Frame>
    );
  }

  return (
    <Frame
      eyebrow="Communication"
      title="Email log"
      subtitle="Every email the system has sent or tried to send, newest first."
      actions={<Button variant="ghost" icon={RefreshCw} onClick={() => load()} loading={loading && !!data}>Refresh</Button>}
    >
      <Grid cols={3}>
        <StatCard icon={Clock} label="Queued" value={summary?.queued} hint="Last 30 days" color="var(--c-saffron)" />
        <StatCard icon={CheckCircle2} label="Sent" value={summary?.sent} hint="Last 30 days" color="var(--c-green)" />
        <StatCard icon={XCircle} label="Failed" value={summary?.failed} hint="Last 30 days" color="var(--c-rose)" />
      </Grid>

      <div className="hx-card">
        <div className="cs-filters">
          <Field label="Status">
            <Select value={status} onChange={onFilter(setStatus)} options={STATUS_OPTIONS} />
          </Field>
          <Field label="Email type">
            <Select
              value={eventKey}
              onChange={onFilter(setEventKey)}
              options={[{ value: "", label: "All types" }, ...types, { value: "test", label: "Test email" }]}
            />
          </Field>
          <Field label="Search">
            <span className="cs-search">
              <Search size={15} aria-hidden="true" />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Subject or email address"
              />
            </span>
          </Field>
        </div>

        {loading && !data ? (
          <Spinner />
        ) : items.length === 0 ? (
          <Empty>{status || eventKey || search ? "No emails match these filters." : "No emails have been sent yet."}</Empty>
        ) : (
          <div className="cs-log-wrap">
            <table className="cs-log">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Subject</th>
                  <th>To</th>
                  <th>Status</th>
                  <th>Via</th>
                </tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.mailId} onClick={() => setOpenId(m.mailId)}>
                    <td data-label="Time" className="cs-nowrap">{formatDateTime(m.createdOn)}</td>
                    <td data-label="Type">{m.eventName || m.eventKey}</td>
                    <td data-label="Subject" className="cs-log-subject">
                      <button type="button" className="cs-linkbtn" title="Open details">{m.subject || "(no subject)"}</button>
                    </td>
                    <td data-label="To" className="cs-log-to"><span title={m.toAddresses}>{m.toAddresses}</span></td>
                    <td data-label="Status"><StatusBadge m={m} /></td>
                    <td data-label="Via" className="cs-muted">{m.sentVia ? `via ${m.sentVia}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="cs-pager">
          <Pager page={data?.page || page} totalPages={data?.totalPages} totalCount={data?.totalCount} onChange={setPage} />
          {pending && <span className="cs-muted cs-small">Refreshing every 15 seconds while emails are on their way.</span>}
        </div>
      </div>

      {openId && (
        <LogDetail
          api={api}
          id={openId}
          onClose={() => setOpenId(null)}
          onResent={() => { setOpenId(null); load(true); }}
        />
      )}
    </Frame>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { CalendarPlus, ExternalLink, Video, Link2 } from "lucide-react";
import { meetingsApi } from "../../services/hrmsApi";
import {
  Page, Button, Badge, Tabs, ConfirmModal, Spinner, Empty, useApi, notifySuccess, notifyError,
} from "../../components/hrms";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import { useRealtimeEvent } from "../../context/RealtimeContext";
import MeetingFormModal from "./MeetingFormModal";
import MeetingDetailModal from "./MeetingDetailModal";
import { RESPONSE_TONE, groupByDay, isOver, linkLabel, timeRange, timing } from "./meetingUtils";
import "./meetings.css";

const TABS = [{ value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }];
const MAX_FACES = 4;

/** Re-render every 30 s so "Starting soon" / "Happening now" stay current. */
const useNow = (ms = 30000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
};

function Faces({ people }) {
  const shown = people.slice(0, MAX_FACES);
  const extra = people.length - shown.length;
  return (
    <span className="mt-faces" aria-label={`${people.length} ${people.length === 1 ? "person" : "people"}`}>
      {shown.map((p) => (
        <span key={p.userId} className="mt-face" title={p.name}>
          <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={26} />
        </span>
      ))}
      {extra > 0 && <span className="mt-face mt-face-more">+{extra}</span>}
    </span>
  );
}

function MyResponse({ m }) {
  if (m.status === "Cancelled") return <Badge color="gray">Cancelled</Badge>;
  if (m.amOrganizer) return <Badge color="blue">Organizer</Badge>;
  if (!m.myResponse) return null;
  return <Badge color={RESPONSE_TONE[m.myResponse]}>{m.myResponse}</Badge>;
}

function MeetingRow({ m, past, now, onOpen }) {
  const cancelled = m.status === "Cancelled";
  const when = past ? null : timing(m, now);
  const canJoin = !past && !cancelled && !isOver(m, now) && !!m.joinUrl;
  const LinkIcon = m.linkMode === "custom" ? Link2 : Video;

  return (
    <li className={`mt-row ${past ? "past" : ""} ${cancelled ? "cancelled" : ""} ${when ? `is-${when}` : ""}`}>
      <button type="button" className="mt-row-main" onClick={() => onOpen(m)}>
        <span className="mt-time">
          <span className={cancelled ? "mt-strike" : ""}>{timeRange(m)}</span>
          {when === "live" && <span className="mt-live"><span className="mt-live-dot" aria-hidden="true" />Happening now</span>}
          {when === "soon" && <span className="mt-soon">Starting soon</span>}
        </span>
        <span className="mt-info">
          <span className="mt-row-title">{m.title}</span>
          <span className="mt-row-meta">
            <span>{m.amOrganizer ? "You're organizing" : `By ${m.organizerName}`}</span>
            <span className="mt-link-kind"><LinkIcon size={13} aria-hidden="true" />{linkLabel(m)}</span>
          </span>
        </span>
        <span className="mt-row-side">
          <Faces people={m.participants || []} />
          <MyResponse m={m} />
        </span>
      </button>
      {canJoin && (
        <a
          className={`hx-btn mt-join ${when ? "hot" : ""}`}
          href={m.joinUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Join ${m.title}`}
        >
          <ExternalLink size={15} aria-hidden="true" /> Join
        </a>
      )}
    </li>
  );
}

export default function Meetings() {
  const [tab, setTab] = useState("upcoming");
  const now = useNow();
  const { data, loading, reload } = useApi(
    async () => ({ scope: tab, items: (await meetingsApi.list(tab)) || [] }),
    [tab]
  );

  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null); // null closed, {} new, MeetingDto edit
  const [cancelling, setCancelling] = useState(null);

  const list = useMemo(() => (data && data.scope === tab ? data.items : null), [data, tab]);
  const groups = useMemo(() => groupByDay(list || [], new Date(now)), [list, now]);

  // Keep the open detail in sync with the freshest list data.
  useEffect(() => {
    if (!selected || !list) return;
    const fresh = list.find((x) => x.meetingId === selected.meetingId);
    if (fresh && fresh !== selected) setSelected(fresh);
  }, [list]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshSelected = async (id) => {
    try {
      const fresh = await meetingsApi.get(id);
      setSelected((cur) => (cur && cur.meetingId === id ? fresh : cur));
    } catch { /* removed from the meeting or gone; keep what we have */ }
  };

  // Invites, updates, cancellations and RSVPs all arrive as "meeting" notifications.
  useRealtimeEvent("notification", (n) => {
    if (n?.type !== "meeting") return;
    reload();
    if (selected) refreshSelected(selected.meetingId);
  });

  const onSaved = (saved) => {
    setEditing(null);
    if (saved) setSelected((cur) => (cur && cur.meetingId === saved.meetingId ? saved : cur));
    else if (selected) refreshSelected(selected.meetingId);
    if (tab !== "upcoming") setTab("upcoming");
    else reload();
  };

  const onResponded = (res) => {
    if (res) setSelected(res);
    else if (selected) refreshSelected(selected.meetingId);
    reload();
  };

  const confirmCancel = async () => {
    try {
      await meetingsApi.cancel(cancelling.meetingId);
      notifySuccess("Meeting cancelled. Everyone invited has been told.");
      setCancelling(null);
      setSelected(null);
      reload();
    } catch (err) {
      notifyError(err, "Couldn't cancel the meeting.");
    }
  };

  const past = tab === "past";

  return (
    <Page
      eyebrow="Communication"
      title="Meetings"
      subtitle="Schedule video calls with colleagues. Everyone invited gets an email with a calendar invite."
      actions={<Button icon={CalendarPlus} onClick={() => setEditing({})}>Schedule meeting</Button>}
    >
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {!list && loading ? (
        <Spinner label="Loading meetings…" />
      ) : !list || list.length === 0 ? (
        <div className="hx-card">
          <Empty>{past ? "No past meetings yet." : "No meetings coming up. Schedule one to invite colleagues."}</Empty>
        </div>
      ) : (
        <div className="mt-days">
          {groups.map((g) => (
            <section key={g.key} className="mt-day" aria-labelledby={`mt-day-${g.key}`}>
              <h2 className="mt-day-label" id={`mt-day-${g.key}`}>{g.label}</h2>
              <ul className="mt-list">
                {g.items.map((m) => (
                  <MeetingRow key={m.meetingId} m={m} past={past} now={now} onOpen={setSelected} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <MeetingDetailModal
        meeting={!editing && !cancelling ? selected : null}
        now={now}
        onClose={() => setSelected(null)}
        onEdit={(m) => setEditing(m)}
        onCancel={(m) => setCancelling(m)}
        onChanged={onResponded}
      />

      <MeetingFormModal meeting={editing} onClose={() => setEditing(null)} onSaved={onSaved} />

      <ConfirmModal
        open={!!cancelling}
        title="Cancel meeting"
        message={cancelling && `Cancel "${cancelling.title}"? Everyone invited will get a cancellation email.`}
        confirmLabel="Cancel meeting"
        variant="danger"
        onConfirm={confirmCancel}
        onClose={() => setCancelling(null)}
      />
    </Page>
  );
}

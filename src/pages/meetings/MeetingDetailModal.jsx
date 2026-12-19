import React, { useState } from "react";
import { Check, X, Pencil, Ban, Copy, Video, ExternalLink, Clock, User } from "lucide-react";
import { meetingsApi } from "../../services/hrmsApi";
import { Modal, Button, Badge, notifySuccess, notifyError } from "../../components/hrms";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import { useRealtime } from "../../context/RealtimeContext";
import {
  RESPONSE_TONE, copyText, durationLabel, isOver, linkLabel, longDate, timeRange, timing, toDate,
} from "./meetingUtils";

const RESPONSE_ORDER = { Accepted: 0, Pending: 1, Declined: 2 };

export default function MeetingDetailModal({ meeting, now, onClose, onEdit, onCancel, onChanged }) {
  const { isOnline } = useRealtime();
  const [busy, setBusy] = useState(null); // "Accepted" | "Declined" | null
  const m = meeting;
  if (!m) return null;

  const cancelled = m.status === "Cancelled";
  const over = isOver(m, now);
  const when = timing(m, now);
  const canJoin = !cancelled && !over && !!m.joinUrl;
  const canRespond = !m.amOrganizer && !cancelled && !over;
  const canEdit = m.canManage && !cancelled && !over;

  const people = [...(m.participants || [])].sort((a, b) =>
    (b.isOrganizer ? 1 : 0) - (a.isOrganizer ? 1 : 0)
    || (RESPONSE_ORDER[a.response] ?? 1) - (RESPONSE_ORDER[b.response] ?? 1)
    || String(a.name).localeCompare(String(b.name)));
  const counts = (m.participants || []).filter((p) => !p.isOrganizer).reduce((acc, p) => {
    acc[p.response] = (acc[p.response] || 0) + 1;
    return acc;
  }, {});

  const respond = async (response) => {
    setBusy(response);
    try {
      const res = await meetingsApi.respond(m.meetingId, response);
      notifySuccess(response === "Accepted" ? "You're going. The organizer has been told." : "You declined. The organizer has been told.");
      onChanged?.(res && res.meetingId ? res : null);
    } catch (err) {
      notifyError(err, "Couldn't send your reply.");
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (await copyText(m.joinUrl)) notifySuccess("Link copied.");
    else notifyError("Couldn't copy the link. Select it and copy it manually.");
  };

  const footer = (canRespond || canEdit) ? (
    <>
      {canEdit && (
        <>
          <Button variant="danger" icon={Ban} onClick={() => onCancel(m)}>Cancel meeting</Button>
          <Button variant="ghost" icon={Pencil} onClick={() => onEdit(m)}>Edit</Button>
        </>
      )}
      {canRespond && (
        <>
          <Button
            variant={m.myResponse === "Declined" ? "danger" : "ghost"}
            icon={X}
            loading={busy === "Declined"}
            disabled={!!busy}
            onClick={() => m.myResponse !== "Declined" && respond("Declined")}
            aria-pressed={m.myResponse === "Declined"}
          >
            {m.myResponse === "Declined" ? "Declined" : "Decline"}
          </Button>
          <Button
            variant={m.myResponse === "Accepted" ? "success" : "primary"}
            icon={Check}
            loading={busy === "Accepted"}
            disabled={!!busy}
            onClick={() => m.myResponse !== "Accepted" && respond("Accepted")}
            aria-pressed={m.myResponse === "Accepted"}
          >
            {m.myResponse === "Accepted" ? "Accepted" : "Accept"}
          </Button>
        </>
      )}
    </>
  ) : null;

  const start = toDate(m.startsOn);

  return (
    <Modal open title={m.title} onClose={onClose} footer={footer}>
      <div className="mt-detail-status">
        {cancelled && <Badge color="gray">Cancelled</Badge>}
        {when === "live" && <span className="mt-live"><span className="mt-live-dot" aria-hidden="true" />Happening now</span>}
        {when === "soon" && <span className="mt-soon">Starting soon</span>}
        {!cancelled && over && <Badge color="gray">Ended</Badge>}
        {m.amOrganizer
          ? <Badge color="blue">You're the organizer</Badge>
          : m.myResponse && <Badge color={RESPONSE_TONE[m.myResponse]}>{m.myResponse === "Pending" ? "Awaiting your reply" : `You ${m.myResponse.toLowerCase()}`}</Badge>}
      </div>

      <dl className="mt-facts">
        <div className="mt-fact">
          <dt><Clock size={15} aria-label="When" /></dt>
          <dd>
            <div className={`mt-fact-main ${cancelled ? "mt-strike" : ""}`}>{longDate(start)}, {timeRange(m)}</div>
            <div className="mt-fact-sub">{durationLabel(m.durationMinutes)} · your local time</div>
          </dd>
        </div>
        <div className="mt-fact">
          <dt><User size={15} aria-label="Organizer" /></dt>
          <dd>
            <div className="mt-fact-main">{m.amOrganizer ? "You" : m.organizerName}</div>
            <div className="mt-fact-sub">Organizer</div>
          </dd>
        </div>
        {!cancelled && m.joinUrl && (
          <div className="mt-fact">
            <dt><Video size={15} aria-label="Join link" /></dt>
            <dd>
              <div className="mt-fact-main">{linkLabel(m)}</div>
              <div className="mt-link-row">
                <code className="mt-link" title={m.joinUrl}>{m.joinUrl}</code>
                <Button variant="ghost" size="sm" icon={Copy} onClick={copy}>Copy</Button>
              </div>
            </dd>
          </div>
        )}
      </dl>

      {canJoin && (
        <a
          className={`hx-btn mt-join mt-join-wide ${when ? "hot" : ""}`}
          href={m.joinUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={15} aria-hidden="true" /> {when === "live" ? "Join now" : "Join meeting"}
        </a>
      )}

      {m.agenda && (
        <section>
          <h3 className="mt-section-title">Agenda</h3>
          <p className="mt-agenda">{m.agenda}</p>
        </section>
      )}

      <section>
        <h3 className="mt-section-title">
          People <span className="mt-count">{people.length}</span>
          <span className="mt-tally">
            {counts.Accepted ? `${counts.Accepted} accepted` : ""}
            {counts.Declined ? `${counts.Accepted ? " · " : ""}${counts.Declined} declined` : ""}
            {counts.Pending ? `${counts.Accepted || counts.Declined ? " · " : ""}${counts.Pending} pending` : ""}
          </span>
        </h3>
        <ul className="mt-people">
          {people.map((p) => (
            <li key={p.userId} className="mt-person">
              <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={32} online={isOnline(p.userId)} />
              <span className="mt-person-who">
                <span className="mt-person-name">{p.name}</span>
                <span className="mt-person-sub">{p.designationName || p.email || ""}</span>
              </span>
              {p.isOrganizer
                ? <Badge color="blue">Organizer</Badge>
                : <Badge color={RESPONSE_TONE[p.response] || "gray"}>{p.response || "Pending"}</Badge>}
            </li>
          ))}
        </ul>
      </section>
    </Modal>
  );
}

import React, { memo, useEffect, useRef, useState } from "react";
import {
  Check, CheckCheck, Clock, AlertCircle, Trash2, RotateCw, X, FileText, FileSpreadsheet, FileArchive, FileImage, File as FileIcon, Download, Loader2,
} from "lucide-react";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import { notifyError } from "../../components/hrms";
import { attachmentUrl, downloadAttachment, formatSize, clockTime } from "./chatUtils";

const fileIconFor = (name = "", type = "") => {
  const ext = name.split(".").pop().toLowerCase();
  if (type.startsWith("image/")) return FileImage;
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return FileSpreadsheet;
  if (["zip", "rar", "7z", "gz", "tar"].includes(ext)) return FileArchive;
  if (["pdf", "doc", "docx", "txt", "rtf", "odt", "ppt", "pptx"].includes(ext)) return FileText;
  return FileIcon;
};

function ImageThumb({ m, onLoad, onOpen }) {
  const att = m.attachment;
  const [src, setSrc] = useState(m.localUrl || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (m.localUrl) { setSrc(m.localUrl); return undefined; }
    if (!att?.attachmentId) return undefined;
    let alive = true;
    attachmentUrl(att.attachmentId).then((url) => {
      if (!alive) return;
      if (url) setSrc(url); else setFailed(true);
    });
    return () => { alive = false; };
  }, [m.localUrl, att?.attachmentId]);

  if (failed) return <FileChip m={m} />;
  return (
    <button
      type="button"
      className="ch-img"
      onClick={() => src && att?.attachmentId && onOpen?.(att, src)}
      disabled={!src || !att?.attachmentId}
      aria-label={`Open image ${att?.fileName || ""}`}
    >
      {src ? <img src={src} alt={att?.fileName || "Image"} onLoad={onLoad} /> : <span className="ch-img-placeholder"><Loader2 size={18} className="hx-spin" /></span>}
    </button>
  );
}

function FileChip({ m }) {
  const att = m.attachment || {};
  const [busy, setBusy] = useState(false);
  const Icon = fileIconFor(att.fileName, att.contentType);
  const canDownload = !!att.attachmentId && !m.pending;
  const download = async () => {
    if (!canDownload || busy) return;
    setBusy(true);
    try { await downloadAttachment(att); } catch (err) { notifyError(err, `Couldn't download ${att.fileName}.`); }
    finally { setBusy(false); }
  };
  return (
    <button type="button" className="ch-file" onClick={download} disabled={!canDownload} title={canDownload ? `Download ${att.fileName}` : att.fileName}>
      <span className="ch-file-icon"><Icon size={18} aria-hidden="true" /></span>
      <span className="ch-file-meta">
        <span className="ch-file-name">{att.fileName}</span>
        <span className="ch-file-size">{formatSize(att.sizeBytes)}</span>
      </span>
      {canDownload && (busy ? <Loader2 size={16} className="hx-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />)}
    </button>
  );
}

/** One chat message row. */
function Message({ m, mine, isGroup, showName, showAvatar, seen, seenLabel, onRetry, onDiscard, onDelete, onMediaLoad, onOpenImage }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const pressTimer = useRef(null);
  useEffect(() => () => clearTimeout(pressTimer.current), []);

  if (m.kind === "system") {
    return <div className="ch-system" role="note">{m.body}</div>;
  }

  const canDelete = mine && !!m.messageId && !m.isDeleted && !m.pending;
  const startPress = () => {
    if (!canDelete) return;
    clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => setActionsOpen(true), 500);
  };
  const cancelPress = () => clearTimeout(pressTimer.current);

  const att = m.attachment;
  const isFile = m.kind === "file" && !m.isDeleted && att;
  const imageOnly = isFile && att.isImage && !m.body;

  return (
    <div className={`ch-msg ${mine ? "mine" : "theirs"} ${showName ? "run-start" : ""} ${actionsOpen ? "actions-open" : ""}`}>
      {isGroup && !mine && (
        <span className="ch-msg-avatar">
          {showAvatar && <PersonAvatar userId={m.senderUserId} name={m.senderName} size={28} />}
        </span>
      )}
      <div className="ch-msg-col">
        {isGroup && !mine && showName && <div className="ch-sender">{m.senderName}</div>}
        <div className="ch-msg-line">
          <div
            className={`ch-bubble ${m.isDeleted ? "deleted" : ""} ${imageOnly ? "media" : ""} ${m.failed ? "failed" : ""}`}
            onTouchStart={startPress}
            onTouchEnd={cancelPress}
            onTouchMove={cancelPress}
            onContextMenu={(e) => { if (canDelete && window.matchMedia("(hover: none)").matches) e.preventDefault(); }}
            onClick={() => actionsOpen && setActionsOpen(false)}
          >
            {m.isDeleted ? (
              <span className="ch-deleted">Message deleted</span>
            ) : (
              <>
                {isFile && (att.isImage
                  ? <ImageThumb m={m} onLoad={onMediaLoad} onOpen={onOpenImage} />
                  : <FileChip m={m} />)}
                {isFile && m.pending && (
                  <span className="ch-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.progress || 0} aria-label="Uploading">
                    <span style={{ width: `${m.progress || 0}%` }} />
                  </span>
                )}
                {m.body && <span className="ch-text">{m.body}</span>}
              </>
            )}
            <span className="ch-meta">
              {clockTime(m.createdOn)}
              {mine && !m.isDeleted && (
                m.failed ? <AlertCircle size={13} aria-label="Not sent" />
                  : m.pending ? <Clock size={12} aria-label="Sending" />
                    : !isGroup ? (seen ? <CheckCheck size={14} className="ch-seen" aria-label="Seen" /> : <Check size={14} aria-label="Sent" />)
                      : null
              )}
            </span>
          </div>
          {canDelete && (
            <span className="ch-msg-actions">
              <button
                type="button"
                className="ch-act"
                title="Delete message"
                aria-label="Delete message"
                onClick={() => { setActionsOpen(false); onDelete(m); }}
              >
                <Trash2 size={14} />
              </button>
            </span>
          )}
        </div>
        {m.failed && (
          <div className="ch-failed-row">
            <span>Not sent.</span>
            <button type="button" className="ch-link" onClick={() => onRetry(m)}><RotateCw size={12} /> Retry</button>
            <button type="button" className="ch-link" onClick={() => onDiscard(m)}><X size={12} /> Remove</button>
          </div>
        )}
        {seenLabel && <div className="ch-seen-by">{seenLabel}</div>}
      </div>
    </div>
  );
}

export default memo(Message);

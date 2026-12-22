import React, { useEffect, useRef, useState } from "react";
import { Paperclip, FileText, Image as ImageIcon, Download, Eye, Trash2, Upload, FileWarning } from "lucide-react";
import {
  Modal, Button, IconButton, Spinner, Empty, ConfirmModal, notifyError, notifySuccess, formatDate,
} from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { leaveExtraApi, blobErrorMessage } from "../../../services/leaveHolidayApi";
import "./leave.css";

/* ── Text helpers ──────────────────────────────────────────────────── */

const sameDay = (r) => String(r.fromDate).slice(0, 10) === String(r.toDate).slice(0, 10);

/** "21 Dec 2026" or "21 Dec 2026 – 23 Dec 2026". */
export const leaveDates = (r) => (sameDay(r) ? formatDate(r.fromDate) : `${formatDate(r.fromDate)} – ${formatDate(r.toDate)}`);

/** "First half" / "Second half" for half-day requests; null otherwise. */
export const sessionLabel = (r) => {
  if (!r?.isHalfDay) return null;
  return String(r.halfDaySession || "First").toLowerCase() === "second" ? "Second half" : "First half";
};

/** Dates cell: date range plus a half-day tag. */
export const LeaveDatesCell = ({ request }) => {
  const session = sessionLabel(request);
  return (
    <>
      {leaveDates(request)}
      {session && <span className="hx-sub"><span className="lv-session">Half day · {session}</span></span>}
    </>
  );
};

/** True when approving failed because the leave needs a document first (409). */
export const isDocNeededError = (err) =>
  err?.response?.status === 409 && /attach|document/i.test(errorMessage(err, ""));

/* ── Layout bits ───────────────────────────────────────────────────── */

export const HeroHeader = ({ eyebrow, title, subtitle, actions }) => (
  <div className="lv-hero">
    <div>
      {eyebrow && <div className="lv-hero-eyebrow">{eyebrow}</div>}
      <h1 className="lv-hero-title">{title}</h1>
      {subtitle && <p className="lv-hero-sub">{subtitle}</p>}
    </div>
    {actions && <div className="lv-hero-actions hx-no-print">{actions}</div>}
  </div>
);

/** options: [{ value, label }] */
export const Segmented = ({ options, value, onChange, block, label }) => (
  <div className={`lv-seg ${block ? "block" : ""}`} role="group" aria-label={label}>
    {options.map((o) => (
      <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
        {o.label}
      </button>
    ))}
  </div>
);

export const Note = ({ tone, children }) => <div className={`lv-note ${tone || ""}`}>{children}</div>;

/* ── Files ─────────────────────────────────────────────────────────── */

export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const OK_EXT = /\.(pdf|jpe?g|png)$/i;

export const formatSize = (bytes) => {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
};

/** Browser-side check (the API checks again). Returns an error text or null. */
export const checkFile = (file) => {
  if (!file) return "Choose a file.";
  if (!OK_TYPES.includes(file.type) && !OK_EXT.test(file.name)) return `${file.name}: only PDF, JPG or PNG files.`;
  if (file.size === 0) return `${file.name}: the file is empty.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name}: the file is bigger than 2 MB.`;
  return null;
};

const isImage = (name = "", type = "") => /^image\//.test(type) || /\.(jpe?g|png)$/i.test(name);
const isPdf = (name = "", type = "") => type === "application/pdf" || /\.pdf$/i.test(name);

/**
 * File chooser for new files (kept in memory until upload).
 * files: File[]; onChange(nextFiles). already: files already on the server (counts toward the limit).
 */
export const FilePicker = ({ files, onChange, already = 0, needed, disabled }) => {
  const input = useRef(null);
  const room = MAX_FILES - already - files.length;

  const add = (e) => {
    const chosen = Array.from(e.target.files || []);
    e.target.value = "";
    const next = [...files];
    for (const f of chosen) {
      if (next.length + already >= MAX_FILES) { notifyError(`You can attach at most ${MAX_FILES} files.`); break; }
      const problem = checkFile(f);
      if (problem) { notifyError(problem); continue; }
      next.push(f);
    }
    onChange(next);
  };

  return (
    <div className="lv-stack" style={{ gap: ".5rem" }}>
      <div className={`lv-drop ${needed && files.length + already === 0 ? "need" : ""}`}>
        <span><Paperclip size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
          {needed ? "Document needed. " : ""}PDF, JPG or PNG · max 2 MB · up to {MAX_FILES} files
        </span>
        <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple onChange={add} tabIndex={-1} aria-hidden="true" />
        <Button size="sm" variant="ghost" icon={Upload} disabled={disabled || room <= 0} onClick={() => input.current?.click()}>
          Add file
        </Button>
      </div>
      {files.length > 0 && (
        <ul className="lv-files">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="lv-file">
              {isImage(f.name, f.type) ? <ImageIcon size={16} className="lv-file-icon" /> : <FileText size={16} className="lv-file-icon" />}
              <span className="lv-file-name" title={f.name}>{f.name}</span>
              <span className="lv-file-meta">{formatSize(f.size)}</span>
              <IconButton icon={Trash2} title={`Remove ${f.name}`} disabled={disabled} onClick={() => onChange(files.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Uploads files one by one. Returns the error texts of the ones that failed. */
export const uploadFiles = async (requestId, files) => {
  const failed = [];
  for (const f of files) {
    try {
      await leaveExtraApi.uploadAttachment(requestId, f);
    } catch (err) {
      failed.push(`${f.name}: ${errorMessage(err, "upload failed.")}`);
    }
  }
  return failed;
};

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "file";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Count chip for tables; opens the attachments dialog. */
export const AttachmentChip = ({ count, onClick }) => (
  <button type="button" className={`lv-chip-btn ${count > 0 ? "has" : ""}`} onClick={onClick}
    title={count > 0 ? "See files" : "No files"} aria-label={`${count || 0} file(s). Open files`}>
    <Paperclip size={12} /> {count || 0}
  </button>
);

/**
 * Files of one leave request: view, download, delete (when allowed), add (when canUpload).
 * request: leave request item. onChanged(): called after an upload or delete.
 */
export const AttachmentsModal = ({ request, canUpload, onClose, onChanged }) => {
  const open = !!request;
  const id = request?.leaveRequestId;
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [newFiles, setNewFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [preview, setPreview] = useState(null); // { url, name, kind }
  const [toDelete, setToDelete] = useState(null);

  const load = async () => {
    if (!id) return;
    setError(null);
    try {
      setItems(await leaveExtraApi.attachments(id));
    } catch (err) {
      setError(errorMessage(err, "Could not load the files."));
      setItems([]);
    }
  };

  useEffect(() => {
    setItems(null); setNewFiles([]); setPreview(null);
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);

  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  const fetchBlob = async (a) => {
    setBusyId(a.attachmentId);
    try {
      return await leaveExtraApi.downloadAttachment(id, a.attachmentId);
    } catch (err) {
      notifyError(await blobErrorMessage(err, "Could not open the file."));
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const download = async (a) => {
    const blob = await fetchBlob(a);
    if (blob) saveBlob(blob, a.fileName);
  };

  const view = async (a) => {
    const blob = await fetchBlob(a);
    if (!blob) return;
    const kind = isPdf(a.fileName, a.contentType) ? "pdf" : "image";
    const typed = blob.type ? blob : new Blob([blob], { type: a.contentType });
    setPreview({ url: URL.createObjectURL(typed), name: a.fileName, kind });
  };

  const remove = async () => {
    try {
      await leaveExtraApi.deleteAttachment(id, toDelete.attachmentId);
      notifySuccess("File deleted.");
      setToDelete(null);
      await load();
      onChanged?.();
    } catch (err) {
      notifyError(err, "Could not delete the file.");
    }
  };

  const upload = async () => {
    setUploading(true);
    const failed = await uploadFiles(id, newFiles);
    setUploading(false);
    if (failed.length) failed.forEach((f) => notifyError(f));
    else notifySuccess(newFiles.length === 1 ? "File added." : "Files added.");
    setNewFiles([]);
    await load();
    onChanged?.();
  };

  const list = items || [];
  const showUpload = canUpload && items !== null && list.length < MAX_FILES;

  return (
    <>
      <Modal
        open={open && !preview}
        title="Leave files"
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            {showUpload && newFiles.length > 0 && (
              <Button icon={Upload} loading={uploading} onClick={upload}>Upload {newFiles.length === 1 ? "file" : `${newFiles.length} files`}</Button>
            )}
          </>
        }
      >
        {request && (
          <div className="hx-muted" style={{ fontSize: ".85rem" }}>
            {[request.fullName, request.leaveTypeName, leaveDates(request)].filter(Boolean).join(" · ")}
          </div>
        )}
        {items === null ? (
          <Spinner />
        ) : error ? (
          <Note tone="error">{error}</Note>
        ) : list.length === 0 ? (
          <Empty>No files attached.</Empty>
        ) : (
          <ul className="lv-files">
            {list.map((a) => (
              <li key={a.attachmentId} className="lv-file">
                {isImage(a.fileName, a.contentType) ? <ImageIcon size={16} className="lv-file-icon" /> : <FileText size={16} className="lv-file-icon" />}
                <span className="lv-file-name" title={a.fileName}>{a.fileName}</span>
                <span className="lv-file-meta">{formatSize(a.sizeBytes)} · {formatDate(a.createdOn)}</span>
                <span className="lv-file-actions">
                  <IconButton icon={Eye} title={`View ${a.fileName}`} disabled={busyId === a.attachmentId} onClick={() => view(a)} />
                  <IconButton icon={Download} title={`Download ${a.fileName}`} disabled={busyId === a.attachmentId} onClick={() => download(a)} />
                  {a.canDelete && <IconButton icon={Trash2} title={`Delete ${a.fileName}`} onClick={() => setToDelete(a)} />}
                </span>
              </li>
            ))}
          </ul>
        )}
        {showUpload && !error && (
          <FilePicker files={newFiles} onChange={setNewFiles} already={list.length} disabled={uploading} />
        )}
      </Modal>

      <Modal
        open={!!preview}
        size="lg"
        title={preview?.name || "File"}
        onClose={() => setPreview(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreview(null)}>Back</Button>
            <a className="hx-btn hx-btn-primary" href={preview?.url} download={preview?.name}><Download size={15} /> Download</a>
          </>
        }
      >
        {preview && (
          <div className="lv-preview">
            {preview.kind === "pdf"
              ? <iframe src={preview.url} title={preview.name} />
              : <img src={preview.url} alt={preview.name} />}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!toDelete}
        title="Delete this file?"
        message={toDelete?.fileName}
        confirmLabel="Delete file"
        variant="danger"
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </>
  );
};

/** Shown when approval is blocked (409) because the leave needs a document first. */
export const DocNeededModal = ({ info, onClose, onOpenFiles }) => (
  <Modal
    open={!!info}
    title="Document needed"
    onClose={onClose}
    footer={
      <>
        {onOpenFiles && <Button variant="ghost" icon={Paperclip} onClick={onOpenFiles}>See files</Button>}
        <Button onClick={onClose}>OK</Button>
      </>
    }
  >
    <div className="lv-block">
      <div className="lv-block-icon"><FileWarning size={22} /></div>
      <div>
        <div className="lv-block-title">{info?.message || "Ask the employee to attach the document first."}</div>
        <div className="lv-block-text">
          {info?.request && <>{info.request.fullName} · {info.request.leaveTypeName} · {leaveDates(info.request)}. </>}
          This leave type needs a document for this many days. You can approve it after the file is added.
        </div>
      </div>
    </div>
  </Modal>
);

/** Like Field, but a <div> (not a <label>) for groups of buttons. */
export const Group = ({ label, error, children }) => (
  <div className="hx-field" role="group" aria-label={label}>
    {label && <span className="hx-label">{label}</span>}
    {children}
    {error && <span className="hx-error">{error}</span>}
  </div>
);

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Info, ArrowDown, Paperclip, SendHorizontal, X, Upload, Loader2, Download } from "lucide-react";
import { useRealtime } from "../../context/RealtimeContext";
import { Button, IconButton, Modal, ConfirmModal, notifyError } from "../../components/hrms";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import Message from "./Message";
import { sameId, dayKey, dayLabel, toTime, messageKey, formatSize, downloadAttachment } from "./chatUtils";

const RUN_GAP_MS = 5 * 60 * 1000;
const TYPING_THROTTLE_MS = 2500;
const NEAR_BOTTOM_PX = 120;

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const typingLine = (names, isGroup) => {
  if (!names.length) return "";
  if (!isGroup) return "typing…";
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return "Several people are typing…";
};

/* ── Composer ─────────────────────────────────────────────────────────── */

function Composer({ conversationId, draft, onDraft, staged, onStage, onUnstage, onSend }) {
  const { invoke } = useRealtime();
  const [text, setText] = useState(draft);
  const taRef = useRef(null);
  const fileRef = useRef(null);
  const lastTyping = useRef(0);

  const grow = useCallback(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, []);

  useLayoutEffect(grow, [text, grow]);

  useEffect(() => {
    if (window.matchMedia?.("(min-width: 761px)").matches) taRef.current?.focus();
  }, []);

  const change = (e) => {
    const v = e.target.value;
    setText(v);
    onDraft(v);
    const now = Date.now();
    if (v.trim() && now - lastTyping.current > TYPING_THROTTLE_MS) {
      lastTyping.current = now;
      invoke("Typing", conversationId);
    }
  };

  const canSend = !!text.trim() || staged.length > 0;
  const submit = () => {
    if (!canSend) return;
    onSend(text, staged.map((s) => s.file));
    setText("");
    onDraft("");
    lastTyping.current = 0;
    taRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const onPaste = (e) => {
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length) {
      e.preventDefault();
      onStage(files);
    }
  };

  return (
    <div className="ch-composer">
      {staged.length > 0 && (
        <ul className="ch-staged" aria-label="Files to send">
          {staged.map((s) => (
            <li key={s.id} className="ch-staged-item">
              {s.url ? <img src={s.url} alt="" /> : <Paperclip size={15} aria-hidden="true" />}
              <span className="ch-staged-name">{s.file.name || "Pasted image"}</span>
              <span className="ch-staged-size">{formatSize(s.file.size)}</span>
              <button type="button" className="ch-staged-x" onClick={() => onUnstage(s.id)} aria-label={`Remove ${s.file.name || "file"}`}>
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="ch-composer-row">
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(e) => { onStage(Array.from(e.target.files || [])); e.target.value = ""; }}
        />
        <button type="button" className="ch-round-btn" onClick={() => fileRef.current?.click()} title="Attach files" aria-label="Attach files">
          <Paperclip size={18} />
        </button>
        <textarea
          ref={taRef}
          className="ch-input"
          rows={1}
          value={text}
          onChange={change}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          placeholder={staged.length ? "Add a caption (optional)" : "Write a message"}
          aria-label="Message"
        />
        <button type="button" className="ch-send" onClick={submit} disabled={!canSend} title="Send" aria-label="Send">
          <SendHorizontal size={18} />
        </button>
      </div>
      <div className="ch-composer-hint">Enter to send · Shift+Enter for a new line</div>
    </div>
  );
}

/* ── Thread ───────────────────────────────────────────────────────────── */

export default function Thread({
  me, conv, messages, loading, hasMore, loadingOlder, typingNames, draft, onDraft,
  onLoadOlder, onSend, onRetry, onDiscard, onDelete, onBack, onInfo,
}) {
  const { isOnline } = useRealtime();
  const scrollRef = useRef(null);
  const nearBottom = useRef(true);
  const anchor = useRef(null); // distance from bottom before loading older messages
  const prev = useRef({ first: null, last: null });
  const dragDepth = useRef(0);
  const stagedRef = useRef([]);

  const [showPill, setShowPill] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [staged, setStaged] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [viewer, setViewer] = useState(null);

  stagedRef.current = staged;

  const others = useMemo(() => (conv.members || []).filter((mb) => !sameId(mb.userId, me)), [conv.members, me]);
  const other = conv.isGroup ? null : others[0] || null;
  const otherOnline = !conv.isGroup && isOnline(conv.otherUserId);
  const onlineCount = conv.isGroup ? others.filter((mb) => isOnline(mb.userId)).length : 0;

  /* scrolling */
  const scrollToBottom = useCallback((smooth) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto" });
    nearBottom.current = true;
    setShowPill(false);
  }, []);

  const maybeLoadOlder = useCallback(() => {
    const el = scrollRef.current;
    if (!el || !hasMore || loadingOlder || loading) return;
    if (el.scrollTop < NEAR_BOTTOM_PX) {
      anchor.current = el.scrollHeight - el.scrollTop;
      onLoadOlder();
    }
  }, [hasMore, loadingOlder, loading, onLoadOlder]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottom.current) setShowPill(false);
    maybeLoadOlder();
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const first = messages.length ? messageKey(messages[0]) : null;
    const last = messages.length ? messageKey(messages[messages.length - 1]) : null;
    const p = prev.current;
    if (el) {
      if (anchor.current != null && first !== p.first && last === p.last) {
        el.scrollTop = el.scrollHeight - anchor.current; // older messages were prepended: keep position
        anchor.current = null;
      } else if (last !== p.last && last !== null) {
        const lastMsg = messages[messages.length - 1];
        const mineNew = sameId(lastMsg.senderUserId, me) && !lastMsg.messageId;
        if (p.last === null || nearBottom.current || mineNew) scrollToBottom(p.last !== null);
        else setShowPill(true);
      }
    }
    prev.current = { first, last };
  }, [messages, me, scrollToBottom]);

  useLayoutEffect(() => { if (!loadingOlder) anchor.current = null; }, [loadingOlder]);

  // When the first page doesn't fill the pane there is nothing to scroll, so fetch more straight away.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && !loading && !loadingOlder && hasMore && el.scrollHeight <= el.clientHeight + 4) {
      anchor.current = el.scrollHeight - el.scrollTop;
      onLoadOlder();
    }
  }, [messages, loading, loadingOlder, hasMore, onLoadOlder]);

  // Keep the typing line in view when it appears.
  useEffect(() => { if (typingNames.length && nearBottom.current) scrollToBottom(false); }, [typingNames.length, scrollToBottom]);

  const onMediaLoad = useCallback(() => { if (nearBottom.current) scrollToBottom(false); }, [scrollToBottom]);

  /* staging files */
  const stage = useCallback((files) => {
    if (!files?.length) return;
    const items = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      url: /^image\//i.test(file.type) ? URL.createObjectURL(file) : null,
    }));
    setStaged((s) => [...s, ...items]);
  }, []);

  const unstage = useCallback((id) => {
    setStaged((s) => {
      const gone = s.find((x) => x.id === id);
      if (gone?.url) URL.revokeObjectURL(gone.url);
      return s.filter((x) => x.id !== id);
    });
  }, []);

  useEffect(() => () => stagedRef.current.forEach((s) => s.url && URL.revokeObjectURL(s.url)), []);

  const send = useCallback((text, files) => {
    onSend(text, files);
    stagedRef.current.forEach((s) => s.url && URL.revokeObjectURL(s.url));
    setStaged([]);
  }, [onSend]);

  /* drag and drop */
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes("Files");
  const onDragEnter = (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth.current += 1; setDragging(true); };
  const onDragOver = (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } };
  const onDragLeave = (e) => {
    if (!hasFiles(e)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDragging(false);
  };
  const onDrop = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    stage(Array.from(e.dataTransfer.files || []));
  };

  const askDelete = useCallback((m) => setConfirmDelete(m), []);
  const openImage = useCallback((attachment, url) => setViewer({ attachment, url }), []);

  /* read receipts */
  const otherReadAt = toTime(other?.lastReadOn);
  const lastMineIdx = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (sameId(m.senderUserId, me) && m.messageId && !m.isDeleted && m.kind !== "system") return i;
    }
    return -1;
  }, [messages, me]);

  const groupSeenLabel = useMemo(() => {
    if (!conv.isGroup || lastMineIdx < 0 || !others.length) return "";
    const at = toTime(messages[lastMineIdx].createdOn);
    const n = others.filter((mb) => toTime(mb.lastReadOn) >= at).length;
    if (!n) return "";
    return n === others.length ? "Seen by everyone" : `Seen by ${n}`;
  }, [conv.isGroup, lastMineIdx, others, messages]);

  /* rows with date separators and sender runs */
  const rows = [];
  let prevMsg = null;
  messages.forEach((m, i) => {
    const day = dayKey(m.createdOn);
    const newDay = !prevMsg || dayKey(prevMsg.createdOn) !== day;
    if (newDay) rows.push(<div key={`d-${messageKey(m)}`} className="ch-day" role="separator"><span>{dayLabel(m.createdOn)}</span></div>);
    const next = messages[i + 1];
    const runStart = newDay || !prevMsg || prevMsg.kind === "system" || !sameId(prevMsg.senderUserId, m.senderUserId)
      || toTime(m.createdOn) - toTime(prevMsg.createdOn) > RUN_GAP_MS;
    const runEnd = !next || next.kind === "system" || !sameId(next.senderUserId, m.senderUserId)
      || dayKey(next.createdOn) !== day || toTime(next.createdOn) - toTime(m.createdOn) > RUN_GAP_MS;
    const mine = sameId(m.senderUserId, me);
    rows.push(
      <Message
        key={messageKey(m)}
        m={m}
        mine={mine}
        isGroup={conv.isGroup}
        showName={runStart}
        showAvatar={runEnd}
        seen={mine && !conv.isGroup && !!m.messageId && otherReadAt >= toTime(m.createdOn)}
        seenLabel={i === lastMineIdx ? groupSeenLabel : ""}
        onRetry={onRetry}
        onDiscard={onDiscard}
        onDelete={askDelete}
        onMediaLoad={onMediaLoad}
        onOpenImage={openImage}
      />
    );
    prevMsg = m;
  });

  const typingText = typingLine(typingNames, conv.isGroup);
  const subtitle = typingText
    ? typingText
    : conv.isGroup
      ? `${conv.memberCount} members${onlineCount ? ` · ${onlineCount} online` : ""}`
      : otherOnline ? "Online" : conv.subtitle || "Offline";

  return (
    <div
      className="ch-thread"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <header className="ch-thread-head">
        <button type="button" className="ch-back" onClick={onBack} aria-label="Back to conversations">
          <ArrowLeft size={19} />
        </button>
        <button type="button" className="ch-head-who" onClick={onInfo} title={conv.isGroup ? "Group info" : "Contact info"}>
          <PersonAvatar
            userId={conv.otherUserId}
            name={conv.title}
            hasPhoto={conv.hasPhoto}
            group={conv.isGroup}
            size={38}
            online={conv.isGroup ? undefined : otherOnline}
          />
          <span className="ch-head-text">
            <span className="ch-head-title">{conv.title}</span>
            <span className={`ch-head-sub ${typingText ? "typing" : ""} ${otherOnline && !typingText ? "online" : ""}`}>{subtitle}</span>
          </span>
        </button>
        <IconButton icon={Info} title={conv.isGroup ? "Group info" : "Contact info"} onClick={onInfo} />
      </header>

      <div className="ch-scroll-wrap">
        <div className="ch-scroll" ref={scrollRef} onScroll={onScroll} role="log" aria-busy={loading}>
          {loading ? (
            <div className="ch-thread-loading"><Loader2 size={18} className="hx-spin" /> Loading messages…</div>
          ) : (
            <>
              {hasMore && (
                <div className="ch-older">
                  {loadingOlder
                    ? <span><Loader2 size={14} className="hx-spin" /> Loading older messages…</span>
                    : <button type="button" className="ch-link" onClick={() => { const el = scrollRef.current; anchor.current = el ? el.scrollHeight - el.scrollTop : null; onLoadOlder(); }}>Load older messages</button>}
                </div>
              )}
              {!hasMore && messages.length === 0 && (
                <div className="ch-thread-start">
                  {conv.isGroup ? "No messages yet. Say hello to the group." : `This is the start of your chat with ${conv.title}.`}
                </div>
              )}
              {rows}
              {typingText && conv.isGroup && <div className="ch-typing" aria-live="polite">{typingText}</div>}
            </>
          )}
        </div>
        {showPill && (
          <button type="button" className="ch-new-pill" onClick={() => scrollToBottom(true)}>
            New messages <ArrowDown size={14} />
          </button>
        )}
        {dragging && (
          <div className="ch-drop" aria-hidden="true">
            <Upload size={26} />
            <span>Drop files to send them to {conv.title}</span>
          </div>
        )}
      </div>

      <Composer
        conversationId={conv.conversationId}
        draft={draft}
        onDraft={onDraft}
        staged={staged}
        onStage={stage}
        onUnstage={unstage}
        onSend={send}
      />

      <ConfirmModal
        open={!!confirmDelete}
        title="Delete message?"
        message="It will be removed for everyone in this conversation."
        confirmLabel="Delete message"
        variant="danger"
        onClose={() => setConfirmDelete(null)}
        onConfirm={async () => { const m = confirmDelete; setConfirmDelete(null); await onDelete(m); }}
      />

      <Modal
        open={!!viewer}
        title={viewer?.attachment?.fileName || "Image"}
        size="lg"
        onClose={() => setViewer(null)}
        footer={
          <Button
            variant="ghost"
            icon={Download}
            onClick={() => downloadAttachment(viewer.attachment).catch((err) => notifyError(err, "Couldn't download the image."))}
          >
            Download
          </Button>
        }
      >
        {viewer && <img className="ch-viewer-img" src={viewer.url} alt={viewer.attachment.fileName || "Image"} />}
      </Modal>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessagesSquare } from "lucide-react";
import { chatApi } from "../../services/hrmsApi";
import { useRealtime, useRealtimeEvent } from "../../context/RealtimeContext";
import { notifyError } from "../../components/hrms";
import ConversationList from "./ConversationList";
import Thread from "./Thread";
import { NewGroupModal, ConversationInfoModal } from "./GroupModals";
import {
  getMyUserId, sameId, newClientId, mergeMessage, sortMessages, previewOf, toTime, localFileUrl, releaseBlobs,
} from "./chatUtils";
import "./chat.css";

const PAGE = 50;
const NO_MESSAGES = [];
const TYPING_MS = 4000;

const byRecent = (a, b) => toTime(b.lastMessageOn) - toTime(a.lastMessageOn);
const lower = (v) => String(v || "").toLowerCase();

export default function Chat() {
  const me = useMemo(getMyUserId, []);
  const { status, refreshChatUnread } = useRealtime();

  const [convs, setConvs] = useState([]);
  const [convLoading, setConvLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadFor, setThreadFor] = useState(null); // conversation the messages belong to
  const [threadLoading, setThreadLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typing, setTyping] = useState({}); // conversationId → { userId: true }
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const convsRef = useRef(convs);
  convsRef.current = convs;
  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  const threadSeq = useRef(0);
  const olderBusy = useRef(false);
  const typingTimers = useRef(new Map());
  const drafts = useRef(new Map());

  const activeConv = useMemo(
    () => (activeId ? convs.find((c) => sameId(c.conversationId, activeId)) || null : null),
    [convs, activeId]
  );

  /* ── Conversations ──────────────────────────────────────────────────── */

  const upsertConv = useCallback((c) => {
    if (!c?.conversationId) return;
    setConvs((prev) => {
      const idx = prev.findIndex((x) => sameId(x.conversationId, c.conversationId));
      const next = idx >= 0 ? prev.map((x, i) => (i === idx ? { ...x, ...c } : x)) : [...prev, c];
      return next.sort(byRecent);
    });
  }, []);

  const dropConv = useCallback((id) => {
    setConvs((prev) => prev.filter((c) => !sameId(c.conversationId, id)));
    if (sameId(activeRef.current, id)) {
      setActiveId(null);
      setInfoOpen(false);
    }
  }, []);

  const fetchConv = useCallback(async (id) => {
    try {
      upsertConv(await chatApi.conversation(id));
    } catch (err) {
      const code = err?.response?.status;
      if (code === 403 || code === 404) dropConv(id);
    }
  }, [upsertConv, dropConv]);

  const loadConvs = useCallback(async (quiet) => {
    if (!quiet) setConvLoading(true);
    try {
      const list = await chatApi.conversations();
      setConvs((list || []).slice().sort(byRecent));
    } catch (err) {
      if (!quiet) notifyError(err, "Couldn't load your conversations.");
    } finally {
      setConvLoading(false);
    }
  }, []);

  useEffect(() => { loadConvs(); }, [loadConvs]);

  /** Reflect a new message in the list row (preview, time, unread). */
  const applyToList = useCallback((m) => {
    const known = convsRef.current.some((c) => sameId(c.conversationId, m.conversationId));
    if (!known) { fetchConv(m.conversationId); return; }
    const fromOther = !sameId(m.senderUserId, me) && m.kind !== "system";
    setConvs((prev) => prev.map((c) => {
      if (!sameId(c.conversationId, m.conversationId)) return c;
      const newer = toTime(m.createdOn) >= toTime(c.lastMessageOn);
      return {
        ...c,
        lastMessageOn: newer ? m.createdOn : c.lastMessageOn,
        lastMessagePreview: newer ? previewOf(m) : c.lastMessagePreview,
        lastMessageSenderId: newer ? m.senderUserId : c.lastMessageSenderId,
        unreadCount: fromOther ? (c.unreadCount || 0) + 1 : c.unreadCount,
      };
    }).sort(byRecent));
  }, [fetchConv, me]);

  /* ── Thread ─────────────────────────────────────────────────────────── */

  const loadThread = useCallback(async (id, merge) => {
    const seq = ++threadSeq.current;
    if (!merge) { setThreadLoading(true); setMessages([]); setHasMore(false); setThreadFor(id); }
    try {
      const list = (await chatApi.messages(id, undefined, PAGE)) || [];
      if (seq !== threadSeq.current) return;
      if (merge) setMessages((prev) => list.reduce(mergeMessage, prev));
      else {
        // keep anything sent while the page was loading
        setMessages((prev) => prev.filter((m) => !m.messageId).reduce(mergeMessage, sortMessages(list)));
        setHasMore(list.length >= PAGE);
      }
    } catch (err) {
      if (seq === threadSeq.current && !merge) notifyError(err, "Couldn't load the messages.");
    } finally {
      if (seq === threadSeq.current) setThreadLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeId) loadThread(activeId);
    else { threadSeq.current++; setMessages([]); setHasMore(false); setThreadLoading(false); setThreadFor(null); }
  }, [activeId, loadThread]);

  const loadOlder = useCallback(async () => {
    const id = activeRef.current;
    const oldest = messages.find((m) => m.messageId);
    if (!id || !oldest || olderBusy.current || !hasMore) return;
    const seq = threadSeq.current;
    olderBusy.current = true;
    setLoadingOlder(true);
    try {
      const list = (await chatApi.messages(id, oldest.createdOn, PAGE)) || [];
      if (seq !== threadSeq.current) return;
      setMessages((prev) => list.reduce(mergeMessage, prev));
      setHasMore(list.length >= PAGE);
    } catch (err) {
      notifyError(err, "Couldn't load older messages.");
    } finally {
      olderBusy.current = false;
      setLoadingOlder(false);
    }
  }, [messages, hasMore]);

  /* ── Read receipts ──────────────────────────────────────────────────── */

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const activeUnread = activeConv?.unreadCount || 0;
  useEffect(() => {
    if (!activeId || !visible || activeUnread <= 0) return;
    setConvs((prev) => prev.map((c) => (sameId(c.conversationId, activeId) ? { ...c, unreadCount: 0 } : c)));
    chatApi.markRead(activeId).then(() => refreshChatUnread()).catch(() => {});
  }, [activeId, visible, activeUnread, refreshChatUnread]);

  /* ── Typing ─────────────────────────────────────────────────────────── */

  const clearTyping = useCallback((convId, userId) => {
    const c = lower(convId), u = lower(userId);
    clearTimeout(typingTimers.current.get(`${c}|${u}`));
    typingTimers.current.delete(`${c}|${u}`);
    setTyping((prev) => {
      if (!prev[c]?.[u]) return prev;
      const { [u]: _gone, ...rest } = prev[c];
      return { ...prev, [c]: rest };
    });
  }, []);

  useEffect(() => {
    const timers = typingTimers.current;
    return () => { timers.forEach((t) => clearTimeout(t)); timers.clear(); releaseBlobs(); };
  }, []);

  /* ── Realtime events ────────────────────────────────────────────────── */

  useRealtimeEvent("chat:message", (m) => {
    if (!m?.conversationId) return;
    applyToList(m);
    clearTyping(m.conversationId, m.senderUserId);
    if (sameId(m.conversationId, activeRef.current)) setMessages((prev) => mergeMessage(prev, m));
  });

  useRealtimeEvent("chat:read", ({ conversationId, userId, lastReadOn } = {}) => {
    setConvs((prev) => prev.map((c) => {
      if (!sameId(c.conversationId, conversationId)) return c;
      return {
        ...c,
        unreadCount: sameId(userId, me) ? 0 : c.unreadCount,
        members: (c.members || []).map((mb) => (sameId(mb.userId, userId) ? { ...mb, lastReadOn } : mb)),
      };
    }));
  });

  useRealtimeEvent("chat:deleted", ({ conversationId, messageId } = {}) => {
    if (sameId(conversationId, activeRef.current)) {
      setMessages((prev) => prev.map((m) => (sameId(m.messageId, messageId) ? { ...m, isDeleted: true, body: null, attachment: null } : m)));
    }
    fetchConv(conversationId);
  });

  useRealtimeEvent("chat:typing", ({ conversationId, userId } = {}) => {
    if (!conversationId || !userId || sameId(userId, me)) return;
    const c = lower(conversationId), u = lower(userId);
    setTyping((prev) => (prev[c]?.[u] ? prev : { ...prev, [c]: { ...prev[c], [u]: true } }));
    clearTimeout(typingTimers.current.get(`${c}|${u}`));
    typingTimers.current.set(`${c}|${u}`, setTimeout(() => clearTyping(c, u), TYPING_MS));
  });

  useRealtimeEvent("chat:conversation", ({ conversationId } = {}) => conversationId && fetchConv(conversationId));
  useRealtimeEvent("chat:removed", ({ conversationId } = {}) => conversationId && dropConv(conversationId));
  useRealtimeEvent("reconnected", () => {
    loadConvs(true);
    if (activeRef.current) loadThread(activeRef.current, true);
  });

  /* ── Sending ────────────────────────────────────────────────────────── */

  const patchLocal = useCallback((clientId, patch) => {
    setMessages((prev) => prev.map((m) => (m.clientId === clientId && !m.messageId ? { ...m, ...patch } : m)));
  }, []);

  const deliver = useCallback(async (msg) => {
    try {
      const saved = msg.kind === "file"
        ? await chatApi.sendFile(msg.conversationId, msg.file, msg.body, msg.clientId, (p) => patchLocal(msg.clientId, { progress: p }))
        : await chatApi.send(msg.conversationId, msg.body, msg.clientId);
      const full = { ...saved, clientId: saved?.clientId || msg.clientId };
      if (sameId(activeRef.current, msg.conversationId)) setMessages((prev) => mergeMessage(prev, full));
      applyToList(full);
    } catch (err) {
      notifyError(err, msg.kind === "file" ? `Couldn't send ${msg.attachment?.fileName || "the file"}.` : "Couldn't send the message.");
      patchLocal(msg.clientId, { pending: false, failed: true, progress: undefined });
    }
  }, [applyToList, patchLocal]);

  /** files: File[]; the first file carries the text as its caption. */
  const send = useCallback((text, files = []) => {
    const convId = activeRef.current;
    if (!convId) return;
    const body = (text || "").trim();
    const now = Date.now();
    const base = { conversationId: convId, senderUserId: me, senderName: "You", isDeleted: false, pending: true };
    const queue = files.length
      ? files.map((file, i) => {
        const isImage = /^image\//i.test(file.type);
        return {
          ...base, clientId: newClientId(), kind: "file", body: i === 0 ? body || null : null, file, progress: 0,
          createdOn: new Date(now + i).toISOString(),
          attachment: { fileName: file.name || "pasted-image.png", contentType: file.type, sizeBytes: file.size, isImage },
          localUrl: isImage ? localFileUrl(file) : null,
        };
      })
      : body ? [{ ...base, clientId: newClientId(), kind: "text", body, createdOn: new Date(now).toISOString() }] : [];
    if (!queue.length) return;
    setMessages((prev) => [...prev, ...queue]);
    queue.forEach(deliver);
  }, [deliver, me]);

  const retry = useCallback((msg) => {
    patchLocal(msg.clientId, { pending: true, failed: false, progress: msg.kind === "file" ? 0 : undefined });
    deliver({ ...msg, pending: true, failed: false });
  }, [deliver, patchLocal]);

  const discard = useCallback((msg) => {
    setMessages((prev) => prev.filter((m) => m.clientId !== msg.clientId || m.messageId));
  }, []);

  const deleteMessage = useCallback(async (msg) => {
    try {
      await chatApi.deleteMessage(msg.messageId);
      setMessages((prev) => prev.map((m) => (sameId(m.messageId, msg.messageId) ? { ...m, isDeleted: true, body: null, attachment: null } : m)));
      fetchConv(msg.conversationId);
    } catch (err) {
      notifyError(err, "Couldn't delete the message.");
    }
  }, [fetchConv]);

  /* ── Navigation ─────────────────────────────────────────────────────── */

  const select = useCallback((id) => {
    setInfoOpen(false);
    setActiveId((prev) => (sameId(prev, id) ? prev : id));
  }, []);

  const startDirect = useCallback(async (person) => {
    const existing = convsRef.current.find((c) => !c.isGroup && sameId(c.otherUserId, person.userId));
    if (existing) { select(existing.conversationId); return true; }
    try {
      const c = await chatApi.openDirect(person.userId);
      upsertConv(c);
      select(c.conversationId);
      return true;
    } catch (err) {
      notifyError(err, `Couldn't start a chat with ${person.name}.`);
      return false;
    }
  }, [select, upsertConv]);

  const onGroupCreated = useCallback((c) => {
    setNewGroupOpen(false);
    upsertConv(c);
    select(c.conversationId);
  }, [select, upsertConv]);

  const typingNames = useMemo(() => {
    const out = {};
    Object.entries(typing).forEach(([cid, users]) => {
      const ids = Object.keys(users);
      if (!ids.length) return;
      const conv = convs.find((c) => sameId(c.conversationId, cid));
      out[cid] = ids.map((u) => conv?.members?.find((mb) => sameId(mb.userId, u))?.name?.split(" ")[0] || "Someone");
    });
    return out;
  }, [typing, convs]);

  const threadReady = !!activeId && sameId(threadFor, activeId);

  return (
    <div className={`ch-root ${activeId ? "ch-has-active" : ""}`}>
      <ConversationList
        me={me}
        status={status}
        convs={convs}
        loading={convLoading}
        activeId={activeId}
        typingNames={typingNames}
        onSelect={select}
        onStartDirect={startDirect}
        onNewGroup={() => setNewGroupOpen(true)}
      />

      <main className="ch-thread-pane" aria-label="Conversation">
        {activeConv ? (
          <Thread
            key={activeConv.conversationId}
            me={me}
            conv={activeConv}
            messages={threadReady ? messages : NO_MESSAGES}
            loading={threadLoading || !threadReady}
            hasMore={hasMore}
            loadingOlder={loadingOlder}
            typingNames={typingNames[lower(activeConv.conversationId)] || []}
            draft={drafts.current.get(lower(activeConv.conversationId)) || ""}
            onDraft={(text) => drafts.current.set(lower(activeConv.conversationId), text)}
            onLoadOlder={loadOlder}
            onSend={send}
            onRetry={retry}
            onDiscard={discard}
            onDelete={deleteMessage}
            onBack={() => setActiveId(null)}
            onInfo={() => setInfoOpen(true)}
          />
        ) : (
          <div className="ch-thread-empty">
            <MessagesSquare size={34} aria-hidden="true" />
            <p>Pick a conversation or search for a colleague to start chatting.</p>
          </div>
        )}
      </main>

      <NewGroupModal open={newGroupOpen} onClose={() => setNewGroupOpen(false)} onCreated={onGroupCreated} />
      {activeConv && (
        <ConversationInfoModal
          open={infoOpen}
          me={me}
          conv={activeConv}
          onClose={() => setInfoOpen(false)}
          onChanged={(c) => (c?.conversationId ? upsertConv(c) : fetchConv(activeConv.conversationId))}
          onLeft={() => { setInfoOpen(false); dropConv(activeConv.conversationId); }}
        />
      )}
    </div>
  );
}

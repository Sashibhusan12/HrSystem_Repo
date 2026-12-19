import React, { useEffect, useMemo, useState } from "react";
import { Search, Users, X, WifiOff, Loader2 } from "lucide-react";
import { chatApi } from "../../services/hrmsApi";
import { useRealtime } from "../../context/RealtimeContext";
import { Button, Spinner } from "../../components/hrms";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import { sameId, listTime } from "./chatUtils";

/** Debounced directory search. Returns { people, searching }. */
export function useDirectory(query, { enabled = true, allowEmpty = false, delay = 250 } = {}) {
  const [people, setPeople] = useState([]);
  const [searching, setSearching] = useState(false);
  const q = query.trim();
  useEffect(() => {
    if (!enabled || (!q && !allowEmpty)) { setPeople([]); setSearching(false); return undefined; }
    let alive = true;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const list = await chatApi.directory(q || undefined);
        if (alive) setPeople(list || []);
      } catch {
        if (alive) setPeople([]);
      } finally {
        if (alive) setSearching(false);
      }
    }, delay);
    return () => { alive = false; clearTimeout(t); };
  }, [q, enabled, allowEmpty, delay]);
  return { people, searching };
}

const matches = (text, q) => String(text || "").toLowerCase().includes(q);

function ConversationRow({ c, me, active, typing, onSelect }) {
  const { isOnline } = useRealtime();
  const unread = active ? 0 : c.unreadCount || 0;
  const mineLast = sameId(c.lastMessageSenderId, me);
  const preview = typing?.length
    ? null
    : c.lastMessagePreview
      ? `${mineLast ? "You: " : ""}${c.lastMessagePreview}`
      : c.isGroup ? `${c.memberCount} members` : c.subtitle || "No messages yet";
  return (
    <li>
      <button
        type="button"
        className={`ch-conv ${active ? "active" : ""} ${unread ? "unread" : ""}`}
        onClick={() => onSelect(c.conversationId)}
        aria-current={active ? "true" : undefined}
      >
        <PersonAvatar
          userId={c.otherUserId}
          name={c.title}
          hasPhoto={c.hasPhoto}
          group={c.isGroup}
          size={42}
          online={c.isGroup ? undefined : isOnline(c.otherUserId)}
        />
        <span className="ch-conv-main">
          <span className="ch-conv-top">
            <span className="ch-conv-title">{c.title}</span>
            <span className="ch-conv-time">{listTime(c.lastMessageOn)}</span>
          </span>
          <span className="ch-conv-bottom">
            {typing?.length ? (
              <span className="ch-conv-typing">{c.isGroup ? `${typing[0]} is typing…` : "typing…"}</span>
            ) : (
              <span className="ch-conv-preview">{preview}</span>
            )}
            {unread > 0 && (
              <span className="ch-pill" aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

export default function ConversationList({ me, status, convs, loading, activeId, typingNames, onSelect, onStartDirect, onNewGroup }) {
  const { isOnline } = useRealtime();
  const [query, setQuery] = useState("");
  const [opening, setOpening] = useState(null);
  const q = query.trim().toLowerCase();
  const { people, searching } = useDirectory(query);

  const filtered = useMemo(() => {
    if (!q) return convs;
    return convs.filter((c) =>
      matches(c.title, q) || matches(c.subtitle, q) || (c.isGroup && (c.members || []).some((m) => matches(m.name, q))));
  }, [convs, q]);

  // People already shown as a 1:1 row above are not repeated.
  const shownDirect = useMemo(() => new Set(filtered.filter((c) => !c.isGroup).map((c) => String(c.otherUserId).toLowerCase())), [filtered]);
  const morePeople = people.filter((p) => !shownDirect.has(String(p.userId).toLowerCase()));

  const startWith = async (p) => {
    setOpening(p.userId);
    const ok = await onStartDirect(p);
    setOpening(null);
    if (ok) setQuery("");
  };

  return (
    <aside className="ch-list-pane" aria-label="Conversations">
      <div className="ch-list-head">
        <div className="ch-list-titlebar">
          <h1 className="ch-list-title">Chat</h1>
          <Button size="sm" variant="ghost" icon={Users} onClick={onNewGroup}>New group</Button>
        </div>
        <div className="ch-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Search chats or colleagues"
            aria-label="Search chats or colleagues"
          />
          {query && (
            <button type="button" className="ch-search-clear" onClick={() => setQuery("")} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {(status === "reconnecting" || status === "offline") && (
        <div className="ch-banner" role="status">
          <WifiOff size={15} aria-hidden="true" />
          <span>Reconnecting… messages will appear when you're back online.</span>
        </div>
      )}

      <div className="ch-list-scroll">
        {loading ? (
          <Spinner label="Loading conversations…" />
        ) : (
          <>
            {filtered.length > 0 && (
              <ul className="ch-conv-list">
                {filtered.map((c) => (
                  <ConversationRow
                    key={c.conversationId}
                    c={c}
                    me={me}
                    active={sameId(c.conversationId, activeId)}
                    typing={typingNames[String(c.conversationId).toLowerCase()]}
                    onSelect={onSelect}
                  />
                ))}
              </ul>
            )}

            {!q && convs.length === 0 && (
              <div className="ch-list-empty">
                <p className="ch-list-empty-title">No conversations yet</p>
                <p>Search for a colleague above to start your first chat, or create a group.</p>
              </div>
            )}

            {q && (
              <section className="ch-people" aria-label="People">
                <h2 className="ch-section-label">
                  People
                  {searching && <Loader2 size={13} className="hx-spin" aria-label="Searching" />}
                </h2>
                {morePeople.length > 0 ? (
                  <ul className="ch-conv-list">
                    {morePeople.map((p) => (
                      <li key={p.userId}>
                        <button type="button" className="ch-conv" onClick={() => startWith(p)} disabled={!!opening}>
                          <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={42} online={isOnline(p.userId)} />
                          <span className="ch-conv-main">
                            <span className="ch-conv-top"><span className="ch-conv-title">{p.name}</span></span>
                            <span className="ch-conv-bottom">
                              <span className="ch-conv-preview">
                                {[p.designationName, p.departmentName].filter(Boolean).join(" · ") || p.email || "Colleague"}
                              </span>
                              {sameId(opening, p.userId) && <Loader2 size={14} className="hx-spin" aria-hidden="true" />}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  !searching && (
                    <p className="ch-muted-line">
                      {filtered.length ? "No other colleagues match." : `No chats or colleagues match “${query.trim()}”.`}
                    </p>
                  )
                )}
              </section>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

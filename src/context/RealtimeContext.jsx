import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import API_BASE_URL from "./Apiconfig";
import { chatApi } from "../services/hrmsApi";

/**
 * One SignalR connection per signed-in tab (hub: /hubs/realtime).
 *
 * Server events: notification, presence, chat:message, chat:read, chat:deleted,
 * chat:typing, chat:conversation, chat:removed.
 *
 *   const { on, invoke, status, isOnline, chatUnread, refreshChatUnread } = useRealtime();
 *   useEffect(() => on("chat:message", (m) => …), [on]);   // on() returns an unsubscribe function
 */
const RealtimeContext = createContext(null);

const hubUrl = () => {
  // "/api" → "/hubs/realtime" (same origin, through the dev proxy); "https://host/api" → "https://host/hubs/realtime".
  const base = API_BASE_URL.replace(/\/api\/?$/i, "");
  return `${base}/hubs/realtime`;
};

export function RealtimeProvider({ children }) {
  const [status, setStatus] = useState("connecting"); // connecting | connected | reconnecting | offline
  const [online, setOnline] = useState(() => new Set());
  const [chatUnread, setChatUnread] = useState(0);
  const connRef = useRef(null);
  const listeners = useRef(new Map()); // event → Set<handler>

  const emit = useCallback((event, payload) => {
    const set = listeners.current.get(event);
    if (set) set.forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } });
  }, []);

  const refreshChatUnread = useCallback(async () => {
    try { setChatUnread((await chatApi.unreadCount())?.count ?? 0); } catch { /* keep last value */ }
  }, []);

  // Debounced so a burst of messages costs one request.
  const unreadTimer = useRef(null);
  const scheduleUnread = useCallback(() => {
    clearTimeout(unreadTimer.current);
    unreadTimer.current = setTimeout(refreshChatUnread, 400);
  }, [refreshChatUnread]);

  const loadOnline = useCallback(async (conn) => {
    try {
      const ids = await conn.invoke("GetOnlineUsers");
      setOnline(new Set((ids || []).map((x) => String(x).toLowerCase())));
    } catch { /* not critical */ }
  }, []);

  useEffect(() => {
    let disposed = false;
    const conn = new HubConnectionBuilder()
      .withUrl(hubUrl(), { accessTokenFactory: () => localStorage.getItem("token") || "", withCredentials: false })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 20000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();
    connRef.current = conn;

    const events = ["notification", "presence", "chat:message", "chat:read", "chat:deleted", "chat:typing", "chat:conversation", "chat:removed"];
    // Handlers must not return a value (SignalR treats it as a reply).
    events.forEach((evt) => conn.on(evt, (payload) => { emit(evt, payload); }));

    conn.on("presence", ({ userId, isOnline }) => {
      setOnline((prev) => {
        const next = new Set(prev);
        if (isOnline) next.add(String(userId).toLowerCase()); else next.delete(String(userId).toLowerCase());
        return next;
      });
    });
    ["chat:message", "chat:read", "chat:deleted", "chat:removed", "chat:conversation"].forEach((evt) =>
      conn.on(evt, () => { scheduleUnread(); }));

    conn.onreconnecting(() => !disposed && setStatus("reconnecting"));
    conn.onreconnected(() => {
      if (disposed) return;
      setStatus("connected");
      loadOnline(conn);
      refreshChatUnread();
      emit("reconnected");
    });
    conn.onclose(() => !disposed && setStatus("offline"));

    const start = async (attempt = 0) => {
      if (disposed) return;
      try {
        await conn.start();
        if (disposed) { conn.stop(); return; }
        setStatus("connected");
        loadOnline(conn);
      } catch {
        if (disposed) return;
        setStatus("offline");
        setTimeout(() => start(attempt + 1), Math.min(30000, 2000 * (attempt + 1)));
      }
    };
    start();
    refreshChatUnread();

    return () => {
      disposed = true;
      clearTimeout(unreadTimer.current);
      conn.stop();
      connRef.current = null;
    };
  }, [emit, loadOnline, refreshChatUnread, scheduleUnread]);

  const on = useCallback((event, handler) => {
    if (!listeners.current.has(event)) listeners.current.set(event, new Set());
    listeners.current.get(event).add(handler);
    return () => listeners.current.get(event)?.delete(handler);
  }, []);

  const invoke = useCallback(async (method, ...args) => {
    const conn = connRef.current;
    if (!conn || conn.state !== HubConnectionState.Connected) return undefined;
    try { return await conn.invoke(method, ...args); } catch { return undefined; }
  }, []);

  const isOnline = useCallback((userId) => !!userId && online.has(String(userId).toLowerCase()), [online]);

  const value = useMemo(
    () => ({ status, on, invoke, isOnline, online, chatUnread, refreshChatUnread }),
    [status, on, invoke, isOnline, online, chatUnread, refreshChatUnread]
  );
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

const FALLBACK = {
  status: "offline",
  on: () => () => {},
  invoke: async () => undefined,
  isOnline: () => false,
  online: new Set(),
  chatUnread: 0,
  refreshChatUnread: () => {},
};

/** Safe outside the provider (returns inert defaults). */
export const useRealtime = () => useContext(RealtimeContext) || FALLBACK;

/** Subscribe to one server event for the lifetime of the component. */
export function useRealtimeEvent(event, handler) {
  const { on } = useRealtime();
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => on(event, (p) => ref.current(p)), [on, event]);
}

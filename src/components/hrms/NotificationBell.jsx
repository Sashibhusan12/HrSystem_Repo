import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell, Cake, PartyPopper, Megaphone, CalendarCheck, Wallet, FileText, TreePalm, UserPlus,
  CheckCheck, X, Loader2, BellOff, Video, CreditCard,
} from "lucide-react";
import { toast } from "react-toastify";
import { notificationsApi } from "../../services/hrmsApi";
import { useRealtime, useRealtimeEvent } from "../../context/RealtimeContext";
import "./notifications.css";

// Live updates come over SignalR; polling is only a safety net (and the fallback while offline).
const POLL_MS = 60_000;
const POLL_CONNECTED_MS = 5 * 60_000;

/** Icon + tint per notification type (tints come from theme tokens). */
const TYPE = {
  birthday:     { icon: Cake,          tone: "rose" },
  anniversary:  { icon: PartyPopper,   tone: "plum" },
  welcome:      { icon: UserPlus,      tone: "green" },
  announcement: { icon: Megaphone,     tone: "jade" },
  leave:        { icon: CalendarCheck, tone: "sky" },
  encashment:   { icon: Wallet,        tone: "saffron" },
  payslip:      { icon: FileText,      tone: "green" },
  letter:       { icon: FileText,      tone: "plum" },
  holiday:      { icon: TreePalm,      tone: "orange" },
  meeting:      { icon: Video,         tone: "sky" },
  subscription: { icon: CreditCard,    tone: "saffron" },
};

export const timeAgo = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const wrapRef = useRef(null);
  const openRef = useRef(false);
  openRef.current = open;
  const { status } = useRealtime();

  const loadCount = useCallback(async () => {
    try {
      const res = await notificationsApi.unreadCount();
      setUnread(res?.unreadCount ?? 0);
    } catch { /* offline or signed out: keep the last count */ }
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await notificationsApi.feed(40);
      setItems(res?.items ?? []);
      setUnread(res?.unreadCount ?? 0);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll the unread count; refresh right away when the tab regains focus.
  useEffect(() => {
    loadCount();
    const timer = setInterval(() => { if (!document.hidden) loadCount(); }, status === "connected" ? POLL_CONNECTED_MS : POLL_MS);
    const onFocus = () => loadCount();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [loadCount, status]);

  // A new notification arrives live: bump the badge, add it to an open panel, and show a short toast.
  useRealtimeEvent("notification", (n) => {
    if (!n?.notificationId) return;
    setUnread((c) => c + 1);
    setItems((list) => (list.some((x) => x.notificationId === n.notificationId) ? list : [n, ...list]));
    if (!openRef.current) {
      toast.info(n.title, {
        toastId: n.notificationId,
        autoClose: 5000,
        onClick: () => { if (n.link) navigate(n.link); },
      });
    }
  });
  useRealtimeEvent("reconnected", () => loadCount());

  useEffect(() => { if (open) loadFeed(); }, [open, loadFeed]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const markRead = async (n) => {
    if (n.isRead) return;
    setItems((list) => list.map((x) => (x.notificationId === n.notificationId ? { ...x, isRead: true } : x)));
    setUnread((c) => Math.max(0, c - 1));
    try { await notificationsApi.markRead(n.notificationId); } catch { /* next poll corrects the count */ }
  };

  const openItem = async (n) => {
    await markRead(n);
    if (n.link) {
      setOpen(false);
      navigate(n.link);
    }
  };

  const markAll = async () => {
    setItems((list) => list.map((x) => ({ ...x, isRead: true })));
    setUnread(0);
    try { await notificationsApi.markAllRead(); } catch { loadFeed(); }
  };

  const remove = async (e, n) => {
    e.stopPropagation();
    setItems((list) => list.filter((x) => x.notificationId !== n.notificationId));
    if (!n.isRead) setUnread((c) => Math.max(0, c - 1));
    try { await notificationsApi.remove(n.notificationId); } catch { loadFeed(); }
  };

  const shown = filter === "unread" ? items.filter((n) => !n.isRead) : items;
  const badge = unread > 99 ? "99+" : unread;

  return (
    <div className="nb-wrap" ref={wrapRef}>
      <button
        type="button"
        className="topbar-icon-btn"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={17} strokeWidth={2} />
        {unread > 0 && <span className="topbar-badge">{badge}</span>}
      </button>

      {open && (
        <div className="nb-panel" role="dialog" aria-label="Notifications">
          <div className="nb-head">
            <h2 className="nb-title">Notifications</h2>
            <button type="button" className="nb-link" onClick={markAll} disabled={unread === 0}>
              <CheckCheck size={14} /> Mark all as read
            </button>
          </div>

          <div className="nb-filter" role="tablist">
            {[["all", "All"], ["unread", unread ? `Unread (${badge})` : "Unread"]].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={filter === value ? "active" : ""}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="nb-list">
            {loading && items.length === 0 ? (
              <div className="nb-state"><Loader2 size={18} className="hx-spin" /> Loading</div>
            ) : failed ? (
              <div className="nb-state">
                Couldn't load notifications.
                <button type="button" className="nb-link" onClick={loadFeed}>Try again</button>
              </div>
            ) : shown.length === 0 ? (
              <div className="nb-state">
                <BellOff size={22} />
                {filter === "unread" ? "No unread notifications." : "You're all caught up."}
              </div>
            ) : (
              shown.map((n) => {
                const t = TYPE[n.type] || { icon: Bell, tone: "jade" };
                const Icon = t.icon;
                return (
                  <div
                    key={n.notificationId}
                    role="button"
                    tabIndex={0}
                    className={`nb-item ${n.isRead ? "" : "unread"} ${n.link ? "clickable" : ""}`}
                    onClick={() => openItem(n)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openItem(n); } }}
                  >
                    <span className={`nb-icon nb-${t.tone}`}><Icon size={16} /></span>
                    <span className="nb-body">
                      <span className="nb-item-title">{n.title}</span>
                      {n.message && <span className="nb-msg">{n.message}</span>}
                      <span className="nb-time">{timeAgo(n.createdOn)}</span>
                    </span>
                    {!n.isRead && <span className="nb-dot" aria-label="Unread" />}
                    <button type="button" className="nb-remove" onClick={(e) => remove(e, n)} aria-label="Remove notification">
                      <X size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

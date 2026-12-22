import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";

/*
 * Sign-in limits for the Login page.
 * AuthContext's login / sendOtp / verifyOtp return only { message, code }, so this hook
 * listens on the global axios instance (the one AuthContext uses) for LoginResistarion
 * answers with status 423 (account locked: { message, code: "Locked", lockedUntil (UTC) })
 * or 429 (too many requests from this device: Retry-After header).
 */

const AUTH_URL = /LoginResistarion\/(login|send-otp|verify-otp|forgot-password|reset-password)/i;
const RATE_MESSAGE = "Too many attempts. Wait a minute and try again.";

/** lockedUntil is UTC; the API may send it without a "Z". */
const parseUtc = (v) => {
  if (!v) return null;
  const s = String(v);
  const t = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}Z`);
  return Number.isFinite(t) ? t : null;
};

const emailOf = (config) => {
  try {
    const body = typeof config?.data === "string" ? JSON.parse(config.data) : config?.data;
    return String(body?.email || "").trim().toLowerCase();
  } catch {
    return "";
  }
};

/** "4:05" */
export const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * → { blockedFor(email): ms left (0 = free), kindFor(email), takeMessage() }
 * takeMessage(): the message of the last 423/429 (once), so a 429 without a body still reads well.
 */
export default function useAuthLimits() {
  const [lock, setLock] = useState(null); // { kind: "locked" | "rate", until, email }
  const [now, setNow] = useState(() => Date.now());
  const lastMessage = useRef("");

  useEffect(() => {
    const id = axios.interceptors.response.use(
      (res) => res,
      (err) => {
        const status = err?.response?.status;
        if ((status === 423 || status === 429) && AUTH_URL.test(err?.config?.url || "")) {
          const data = err.response.data && typeof err.response.data === "object" ? err.response.data : {};
          if (status === 423) {
            // Fallback when lockedUntil is missing: block for a minute, the API still decides.
            const until = parseUtc(data.lockedUntil) || Date.now() + 60 * 1000;
            lastMessage.current = data.message || "Too many wrong tries. Try again later.";
            setLock({ kind: "locked", until, email: emailOf(err.config) });
          } else {
            const retry = Number(err.response.headers?.["retry-after"]);
            lastMessage.current = data.message || RATE_MESSAGE;
            setLock({ kind: "rate", until: Date.now() + (retry > 0 ? retry : 60) * 1000, email: "" });
          }
          setNow(Date.now());
        }
        return Promise.reject(err);
      }
    );
    return () => axios.interceptors.response.eject(id);
  }, []);

  // Tick while something is blocked.
  useEffect(() => {
    if (!lock || lock.until <= now) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [lock, now]);

  const applies = useCallback(
    (email) => !!lock && (lock.kind === "rate" || !lock.email || lock.email === String(email || "").trim().toLowerCase()),
    [lock]
  );

  const blockedFor = useCallback(
    (email) => (applies(email) ? Math.max(0, lock.until - now) : 0),
    [applies, lock, now]
  );

  const kindFor = useCallback((email) => (applies(email) ? lock.kind : null), [applies, lock]);

  const takeMessage = useCallback(() => {
    const m = lastMessage.current;
    lastMessage.current = "";
    return m;
  }, []);

  return { blockedFor, kindFor, takeMessage };
}

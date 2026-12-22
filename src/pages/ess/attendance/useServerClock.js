import { useEffect, useRef, useState } from "react";
import { wallDate } from "../../../services/attendanceSessionsApi";

/**
 * A ticking clock that follows the server's company time.
 * serverNow: "yyyy-MM-ddTHH:mm:ss" from my/today. Until it arrives the browser clock is used.
 * Returns a Date whose wall-clock fields (getHours, ...) are company time.
 */
export default function useServerClock(serverNow, ms = 1000) {
  const offset = useRef(0);
  const [, setTick] = useState(0);

  useEffect(() => {
    const server = wallDate(serverNow);
    offset.current = server ? server.getTime() - Date.now() : 0;
    setTick((t) => t + 1);
  }, [serverNow]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);

  return new Date(Date.now() + offset.current);
}

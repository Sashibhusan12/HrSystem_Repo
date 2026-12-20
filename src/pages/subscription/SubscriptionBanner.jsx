import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertTriangle, CalendarClock } from "lucide-react";
import { subscriptionApi } from "../../services/hrmsApi";
import { endText, onSubscriptionChange } from "./helpers";
import "./subscription.css";

/** Reminder on every page for the company's Admin, from 7 days before the plan ends until it is renewed.
 *  The server refuses the status when the Subscription page isn't granted, and then nothing shows. */
export default function SubscriptionBanner() {
  const { pathname } = useLocation();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let live = true;
    const load = () => subscriptionApi.status().then((s) => live && setStatus(s), () => {});
    load();
    const off = onSubscriptionChange(load);
    return () => { live = false; off(); };
  }, []);

  if (pathname === "/app/subscription" || !["Expiring", "Expired"].includes(status?.state)) return null;
  const ended = status.state === "Expired";
  const Icon = ended ? AlertTriangle : CalendarClock;
  return (
    <div className={`sub-bar ${ended ? "ended" : ""} hx-no-print`} role="status">
      <Icon size={17} aria-hidden="true" />
      <span><strong>{status.planName} plan.</strong> {endText(status)}</span>
      <Link to="/app/subscription">Renew plan</Link>
    </div>
  );
}

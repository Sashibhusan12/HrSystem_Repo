import React, { useEffect, useId } from "react";
import { Info, Lock, AlertTriangle } from "lucide-react";
import { Button } from "../../../components/hrms";
import { errorMessage } from "../../../services/http";

/** True when the API refused access (Menu Permissions not granted). */
export const isForbidden = (err) => err?.response?.status === 403;

/** Small inline notice. tone: info | warn | error | success */
export const Notice = ({ tone = "info", icon, children }) => {
  const Icon = icon || (tone === "warn" || tone === "error" ? AlertTriangle : Info);
  return (
    <div className={`cs-notice cs-notice-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
};

/**
 * Shown in place of a page body when loading failed.
 * 403 → the server's "ask your admin" message; anything else → retry.
 */
export const LoadError = ({ error, onRetry }) => (
  <div className="hx-card cs-blocked">
    {isForbidden(error) ? (
      <>
        <Lock size={26} aria-hidden="true" />
        <p>{errorMessage(error, "You don't have access to this page.")}</p>
      </>
    ) : (
      <>
        <AlertTriangle size={26} aria-hidden="true" />
        <p>{errorMessage(error, "Couldn't load this page.")}</p>
        {onRetry && <Button variant="ghost" onClick={onRetry}>Try again</Button>}
      </>
    )}
  </div>
);

/** Accessible on/off switch. */
export const Switch = ({ checked, onChange, label, hint, disabled }) => {
  const id = useId();
  return (
    <div className="cs-switch-row">
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={!!checked}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`cs-switch ${checked ? "on" : ""}`}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      >
        <span className="cs-switch-knob" />
      </button>
      <span className="cs-switch-text">
        <label htmlFor={id} className="cs-switch-label">{label}</label>
        {hint && <span id={`${id}-hint`} className="cs-switch-hint">{hint}</span>}
      </span>
    </div>
  );
};

/** Browser "leave site?" prompt while there are unsaved changes. */
export const useUnsavedWarning = (dirty) => {
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
};

/** Email of the signed-in user, or "" if unknown. */
export const myEmail = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null")?.email || "";
  } catch {
    return "";
  }
};

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());

// Links in a preview must not open: the frame would load this app without scripts. A new tab is
// blocked by the sandbox, so this makes every link do nothing, by mouse and by keyboard.
const NO_LINKS = '<base target="_blank"><style>a{pointer-events:none}</style>';
const withoutLinks = (html) => (/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => head + NO_LINKS) : NO_LINKS + html);

/** Sandboxed render of an email's HTML. No scripts, no same-origin access. */
export const EmailFrame = ({ html, title = "Email preview", className = "" }) => (
  <iframe className={`cs-frame ${className}`} title={title} sandbox="" srcDoc={html ? withoutLinks(html) : ""} />
);

import React, { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { AuthBrand, EyeIcon } from "./Login";
import "../../styles/login.css";
import "../../styles/ResetPassword.css";
import "./authExtra.css";

const MIN_LENGTH = 6; // same rule as the API (reset-password and change-password)

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const email = searchParams.get("email");
  const token = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focused, setFocused] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);

  // ── Password strength ────────────────────────────────────────────────────
  const getStrength = (pwd) => {
    if (!pwd) return null;
    const hasUpper = /[A-Z]/.test(pwd);
    const hasLower = /[a-z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);
    const score = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
    if (pwd.length < MIN_LENGTH) return { label: "Too short", level: 0, color: "#ef4444" };
    if (score <= 2) return { label: "Weak", level: 1, color: "#f97316" };
    if (score === 3) return { label: "Good", level: 2, color: "#eab308" };
    if (score === 4 && pwd.length >= 10) return { label: "Strong", level: 3, color: "#22c55e" };
    return { label: "Medium", level: 2, color: "#eab308" };
  };

  const strength = getStrength(newPassword);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 600);
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!token || !email) {
      setError("This reset link is incomplete. Request a new one from the sign-in page.");
      triggerShake();
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The two passwords don't match. Retype the new password in both fields.");
      triggerShake();
      return;
    }
    if (newPassword.length < MIN_LENGTH) {
      setError(`This password is too short. Use at least ${MIN_LENGTH} characters.`);
      triggerShake();
      return;
    }

    try {
      setLoading(true);
      const result = await resetPassword(email, token, newPassword);
      if (!result.success) {
        setError(result.message);
        triggerShake();
        return;
      }
      setSuccess(true);
      setSuccessMessage(result.message || "");
      setTimeout(() => navigate("/"), 3000);
    } finally {
      setLoading(false);
    }
  };
  const passwordsMatch = confirmPassword && newPassword === confirmPassword;
  const passwordsMismatch = confirmPassword && newPassword !== confirmPassword;


  const brand = (
    <AuthBrand
      title={<>A new password, and you're <em>back on the register.</em></>}
      body="Choose a password you don't use anywhere else. Once it's saved you'll go straight to sign in."
      bandLine="Set a new password for your account."
    />
  );

  return (
    <div className="au-root">
      {brand}

      <main className="au-main">

        {/* ── INVALID LINK ── */}
        {(!token || !email) && (
          <div className="au-card">
            <div className="au-done-icon is-error" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <h2 className="au-title">This link doesn't work</h2>
            <p className="au-sub">
              The reset link is missing its email or token, usually because it was copied only in part.
              Go back to sign in and choose "Forgot password?" to get a new one.
            </p>
            <button type="button" className="au-btn au-btn-ghost" onClick={() => navigate("/")}>
              Back to sign in
            </button>
          </div>
        )}

        {/* ── SUCCESS ── */}
        {success && (
          <div className="au-card" role="status">
            <div className="au-done-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2 className="au-title">Password updated</h2>
            <p className="au-sub">
              {successMessage || "Your new password is saved."} Taking you to sign in in 3 seconds.
            </p>
            <div className="rp-redirect-track" aria-hidden="true">
              <div className="rp-redirect-fill" />
            </div>
          </div>
        )}

        {/* ── FORM ── */}
        {token && email && !success && (
          <div className={`au-card ${shake ? "au-shake" : ""}`}>
            <h2 className="au-title">Set a new password</h2>
            <p className="au-sub">
              For <strong>{email}</strong>
            </p>

            {error && (
              <div className="au-error" role="alert">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* New password */}
              <div className={`au-field ${focused === "new" ? "is-focused" : ""}`}>
                <label className="au-label" htmlFor="rp-new">New password</label>
                <div className="au-input-wrap">
                  <input
                    id="rp-new"
                    type={showNew ? "text" : "password"}
                    className="au-input has-toggle"
                    autoComplete="new-password"
                    aria-describedby={newPassword && strength ? "rp-min rp-strength" : "rp-min"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    onFocus={() => setFocused("new")}
                    onBlur={() => setFocused(null)}
                    required
                    autoFocus
                  />
                  <button type="button" className="au-eye" onClick={() => setShowNew(v => !v)}
                    aria-label={showNew ? "Hide new password" : "Show new password"} aria-pressed={showNew}>
                    <EyeIcon open={showNew} />
                  </button>
                </div>
                <p id="rp-min" className={`rp-rule ${newPassword && newPassword.length < MIN_LENGTH ? "is-bad" : ""}`} style={{ margin: "6px 0 0" }}>
                  Use at least {MIN_LENGTH} characters.
                </p>

                {/* Strength bar */}
                {newPassword && strength && (
                  <div className={`rp-strength rp-lvl-${strength.level}`} id="rp-strength">
                    <div className="rp-strength-track">
                      <div className="rp-strength-fill" style={{ width: `${[8, 33, 66, 100][strength.level]}%` }} />
                    </div>
                    <span className="rp-strength-label">{strength.label}</span>
                  </div>
                )}
              </div>

              {/* Requirements checklist */}
              {newPassword && (() => {
                // Only the length is required (API rule); the rest make the password stronger.
                const reqs = [
                  { label: `At least ${MIN_LENGTH} characters (needed)`, met: newPassword.length >= MIN_LENGTH },
                  { label: "Uppercase letter (better)", met: /[A-Z]/.test(newPassword) },
                  { label: "Lowercase letter (better)", met: /[a-z]/.test(newPassword) },
                  { label: "Number (better)", met: /[0-9]/.test(newPassword) },
                  { label: "Special character (better)", met: /[^A-Za-z0-9]/.test(newPassword) },
                ];
                return (
                  <ul className="rp-reqs" aria-label="Password checklist">
                    {reqs.map((r) => (
                      <li key={r.label} className={`rp-req ${r.met ? "met" : ""}`}>
                        <span className="rp-req-dot" aria-hidden="true">
                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                        </span>
                        {r.label}
                        <span className="au-sr">{r.met ? " (done)" : " (not yet)"}</span>
                      </li>
                    ))}
                  </ul>
                );
              })()}

              {/* Confirm password */}
              <div className={`au-field ${focused === "confirm" ? "is-focused" : ""}`}>
                <label className="au-label" htmlFor="rp-confirm">Confirm new password</label>
                <div className="au-input-wrap">
                  <input
                    id="rp-confirm"
                    type={showConfirm ? "text" : "password"}
                    className={`au-input has-toggle ${passwordsMatch ? "match" : ""} ${passwordsMismatch ? "mismatch" : ""}`}
                    autoComplete="new-password"
                    aria-invalid={passwordsMismatch ? true : undefined}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onFocus={() => setFocused("confirm")}
                    onBlur={() => setFocused(null)}
                    required
                  />
                  <button type="button" className="au-eye" onClick={() => setShowConfirm(v => !v)}
                    aria-label={showConfirm ? "Hide confirmation" : "Show confirmation"} aria-pressed={showConfirm}>
                    <EyeIcon open={showConfirm} />
                  </button>
                </div>
                {confirmPassword && (
                  <div className={`rp-match ${passwordsMatch ? "ok" : "fail"}`} aria-live="polite">
                    {passwordsMatch
                      ? <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg> Passwords match</>
                      : <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg> Doesn't match the new password yet</>
                    }
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="au-btn"
                disabled={loading || !passwordsMatch || strength?.level < 1}
              >
                {loading
                  ? <><span className="au-spinner" aria-hidden="true" /> Saving password…</>
                  : "Reset password"}
              </button>
            </form>
          </div>
        )}

      </main>
    </div>
  );
}

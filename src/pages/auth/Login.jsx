import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "../../styles/login.css";
import "./authExtra.css";
import BrandMark, { BRAND_NAME } from "../../components/BrandMark";
import useAuthLimits, { mmss } from "./authLimits";
import { isSessionEnded, clearSessionEnded } from "./sessionNotice";

const Login = () => {
  const navigate = useNavigate();
  const { login, sendOtp, verifyOtp, sendResetLink } = useAuth();

  // "login" | "forgot" | "forgot-sent" | "left"
  const [view, setView] = useState("login");
  const [mode, setMode] = useState("password"); // "password" | "otp"

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetEmail, setResetEmail] = useState("");

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [focused, setFocused] = useState(null);
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  // Sent back here after a 401: say so (the flag is cleared after the first render).
  const [sessionEnded, setSessionEnded] = useState(isSessionEnded);
  const otpRefs = useRef([]);
  const limits = useAuthLimits();
  const blockedMs = limits.blockedFor(email);
  const blocked = blockedMs > 0;
  const blockKind = limits.kindFor(email);
  const rateBlocked = limits.kindFor("") === "rate" && limits.blockedFor("") > 0;

  useEffect(() => { clearSessionEnded(); }, []);

  /** The API's message, or the 423 / 429 message caught by useAuthLimits. */
  const failText = (result) => limits.takeMessage() || result.message;

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 600);
  };

  // Right password or code, but the person no longer works there.
  const showLeft = (message) => {
    setErrorMsg(message);
    setPassword("");
    setOtpSent(false);
    setOtp(["", "", "", "", "", ""]);
    setView("left");
  };

  const goToView = (v) => {
    setView(v);
    setErrorMsg("");
    setShake(false);
    if (v === "forgot" && email) setResetEmail(email);
  };

  // ── PASSWORD LOGIN ────────────────────────────────────────────────────────
  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (blocked) return;
    setErrorMsg("");
    setSessionEnded(false);
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.success) {
      navigate("/app"); // opens the dashboard for this role
    } else if (result.code === "LeftCompany") {
      showLeft(result.message);
    } else {
      setErrorMsg(failText(result));
      triggerShake();
    }
  };
  // ── SEND OTP ──────────────────────────────────────────────────────────────
  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!email || blocked) return;
    setErrorMsg("");
    setSessionEnded(false);
    setOtpLoading(true);
    const result = await sendOtp(email);
    setOtpLoading(false);
    if (result.success) {
      setOtpSent(true);
      setCountdown(30);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } else {
      setErrorMsg(failText(result));
      triggerShake();
    }
  };

  // ── VERIFY OTP & LOGIN ────────────────────────────────────────────────────
  const handleOtpLogin = async (e) => {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < 6 || blocked) return;
    setErrorMsg("");
    setLoading(true);
    const result = await verifyOtp(email, code);
    setLoading(false);
    if (result.success) {
      navigate("/app"); // opens the dashboard for this role
    } else if (result.code === "LeftCompany") {
      showLeft(result.message);
    } else {
      setErrorMsg(failText(result));
      triggerShake();
      setOtp(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
    }
  };

  // ── RESEND OTP ────────────────────────────────────────────────────────────
  const handleResendOtp = async () => {
    if (blocked) return;
    setErrorMsg("");
    setOtp(["", "", "", "", "", ""]);
    setCountdown(30);
    const result = await sendOtp(email);
    if (!result.success) {
      setErrorMsg(failText(result));
      triggerShake();
    } else {
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    }
  };

  // ── SEND RESET LINK ───────────────────────────────────────────────────────
  const handleSendResetLink = async (e) => {
    e.preventDefault();
    if (!resetEmail) return;
    setErrorMsg("");
    setResetLoading(true);
    const result = await sendResetLink(resetEmail);
    setResetLoading(false);
    if (result.success) {
      setResetMessage(result.message || "If this email is registered, we have sent a reset link.");
      setView("forgot-sent");
    } else {
      setErrorMsg(failText(result));
      triggerShake();
    }
  };

  const handleOtpChange = (val, idx) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (e, idx) => {
    if (e.key === "Backspace" && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const paste = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (paste.length === 6) {
      setOtp(paste.split(""));
      otpRefs.current[5]?.focus();
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setOtpSent(false);
    setOtp(["", "", "", "", "", ""]);
    setShake(false);
    setErrorMsg("");
  };

  const errorIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
  );

  return (
    <div className="au-root">
      <AuthBrand
        title={<>Every person, every working day, <em>on the register.</em></>}
        body="Attendance, leave and payroll records for your whole organisation, kept in one place and up to date."
        bandLine="Attendance, leave and payroll in one place."
      />

      <main className="au-main">
        <div className={`au-card ${shake ? "au-shake" : ""}`}>

          {/* ════════ VIEW: LOGIN ════════ */}
          {view === "login" && (
            <div>
              <h2 className="au-title">Sign in</h2>
              <p className="au-sub">Use your work email to open {BRAND_NAME}.</p>

              <div className="au-switch" role="group" aria-label="Sign-in method">
                <button type="button" className={`au-switch-btn ${mode === "password" ? "is-active" : ""}`}
                  aria-pressed={mode === "password"} onClick={() => switchMode("password")}>
                  Password
                </button>
                <button type="button" className={`au-switch-btn ${mode === "otp" ? "is-active" : ""}`}
                  aria-pressed={mode === "otp"} onClick={() => switchMode("otp")}>
                  Email code
                </button>
              </div>

              {sessionEnded && !errorMsg && (
                <div className="au-info" role="status">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                  <span>Your session ended. Please sign in again.</span>
                </div>
              )}

              {errorMsg && (
                <div className="au-error" role="alert">{errorIcon}<span>{errorMsg}</span></div>
              )}

              {blocked && (
                <div className="au-wait">
                  {blockKind === "rate" ? "Too many attempts from this device." : "Sign-in is paused for this email."}
                  {" "}Try again in <strong>{mmss(blockedMs)}</strong>.
                </div>
              )}

              {/* ── Password ── */}
              {mode === "password" && (
                <form onSubmit={handlePasswordLogin}>
                  <div className={`au-field ${focused === "email" ? "is-focused" : ""}`}>
                    <label className="au-label" htmlFor="login-email">Work email</label>
                    <input id="login-email" type="email" className="au-input" placeholder="name@company.com"
                      autoComplete="username"
                      value={email} onChange={(e) => setEmail(e.target.value)}
                      onFocus={() => setFocused("email")} onBlur={() => setFocused(null)} required />
                  </div>
                  <div className={`au-field ${focused === "password" ? "is-focused" : ""}`}>
                    <label className="au-label" htmlFor="login-password">Password</label>
                    <div className="au-input-wrap">
                      <input id="login-password" type={showPass ? "text" : "password"} className="au-input has-toggle"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onFocus={() => setFocused("password")} onBlur={() => setFocused(null)} required />
                      <button type="button" className="au-eye" onClick={() => setShowPass(v => !v)}
                        aria-label={showPass ? "Hide password" : "Show password"} aria-pressed={showPass}>
                        <EyeIcon open={showPass} />
                      </button>
                    </div>
                  </div>
                  <div className="au-row-end">
                    <button type="button" className="au-link" onClick={() => goToView("forgot")}>
                      Forgot password?
                    </button>
                  </div>
                  <button type="submit" className="au-btn" disabled={loading || blocked}>
                    {loading ? <><span className="au-spinner" aria-hidden="true" /> Signing in…</>
                      : blocked ? "Please wait" : "Sign in"}
                  </button>
                  <p className="au-small au-center">After 5 wrong tries, sign-in waits 15 minutes.</p>
                </form>
              )}

              {/* ── OTP ── */}
              {mode === "otp" && (
                <form onSubmit={otpSent ? handleOtpLogin : handleSendOtp}>
                  <div className={`au-field ${focused === "otp-email" ? "is-focused" : ""}`}>
                    <label className="au-label" htmlFor="otp-email">Work email</label>
                    <div className="au-row">
                      <input id="otp-email" type="email" className="au-input" placeholder="name@company.com"
                        autoComplete="username"
                        value={email} onChange={(e) => setEmail(e.target.value)}
                        onFocus={() => setFocused("otp-email")} onBlur={() => setFocused(null)}
                        required disabled={otpSent} />
                      {!otpSent
                        ? <button type="submit" className="au-btn-side" disabled={otpLoading || !email || blocked}>{otpLoading ? "Sending…" : "Send code"}</button>
                        : <button type="button" className="au-btn-side" onClick={() => { setOtpSent(false); setOtp(["", "", "", "", "", ""]); setErrorMsg(""); }}>Change</button>
                      }
                    </div>
                  </div>
                  {!otpSent && (
                    <p className="au-small">We'll email you a 6-digit code. It works for 5 minutes.</p>
                  )}
                  {otpSent && (
                    <div className="au-otp">
                      <p className="au-otp-hint" id="otp-hint">
                        Enter the 6-digit code sent to <strong>{email}</strong>. It works for 5 minutes.
                      </p>
                      <div className="au-otp-boxes" onPaste={handleOtpPaste} role="group" aria-describedby="otp-hint">
                        {otp.map((d, i) => (
                          <input key={i} ref={el => (otpRefs.current[i] = el)}
                            type="text" inputMode="numeric" maxLength={1}
                            autoComplete={i === 0 ? "one-time-code" : "off"}
                            aria-label={`Digit ${i + 1} of 6`}
                            className={`au-otp-box ${d ? "filled" : ""}`} value={d}
                            onChange={(e) => handleOtpChange(e.target.value, i)}
                            onKeyDown={(e) => handleOtpKeyDown(e, i)} />
                        ))}
                      </div>
                      <div className="au-otp-resend" aria-live="polite">
                        {countdown > 0
                          ? <>You can resend the code in <strong>{countdown}s</strong></>
                          : <>No code yet? <button type="button" className="au-link au-link-inline" onClick={handleResendOtp} disabled={blocked}>Resend code</button></>
                        }
                      </div>
                      <button type="submit" className="au-btn"
                        disabled={loading || blocked || otp.join("").length < 6}>
                        {loading ? <><span className="au-spinner" aria-hidden="true" /> Checking code…</>
                          : blocked ? "Please wait" : "Sign in"}
                      </button>
                      <p className="au-small au-center">After 5 wrong codes, sign-in waits 15 minutes.</p>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}

          {/* ════════ VIEW: FORGOT PASSWORD ════════ */}
          {view === "forgot" && (
            <div>
              <button className="au-link au-back" onClick={() => goToView("login")} type="button">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Back to sign in
              </button>

              <h2 className="au-title">Reset your password</h2>
              <p className="au-sub">Enter your work email and we'll send you a link to set a new password.</p>

              <div className="au-note">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
                <p>The link works once and expires after <strong>15 minutes</strong>.</p>
              </div>

              {errorMsg && (
                <div className="au-error" role="alert">{errorIcon}<span>{errorMsg}</span></div>
              )}

              <form onSubmit={handleSendResetLink}>
                <div className={`au-field ${focused === "reset-email" ? "is-focused" : ""}`}>
                  <label className="au-label" htmlFor="reset-email">Work email</label>
                  <input id="reset-email" type="email" className="au-input" placeholder="name@company.com"
                    autoComplete="username"
                    value={resetEmail} onChange={(e) => setResetEmail(e.target.value)}
                    onFocus={() => setFocused("reset-email")} onBlur={() => setFocused(null)}
                    required autoFocus />
                </div>
                <button type="submit" className="au-btn" disabled={resetLoading || !resetEmail || rateBlocked}>
                  {resetLoading
                    ? <><span className="au-spinner" aria-hidden="true" /> Sending link…</>
                    : "Send reset link"}
                </button>
              </form>
            </div>
          )}

          {/* ════════ VIEW: NO LONGER EMPLOYED ════════ */}
          {view === "left" && (
            <div>
              <div className="au-done-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
              </div>
              <h2 className="au-title">Your access has ended</h2>
              <p className="au-sub" role="alert">{errorMsg}</p>
              <div className="au-divider" />
              <button type="button" className="au-btn au-btn-ghost" onClick={() => goToView("login")}>
                Back to sign in
              </button>
            </div>
          )}

          {/* ════════ VIEW: LINK SENT ════════ */}
          {view === "forgot-sent" && (
            <div>
              <div className="au-done-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <h2 className="au-title">Check your inbox</h2>
              <p className="au-sub" role="status">
                {resetMessage || "If this email is registered, we have sent a reset link."}
              </p>
              <p className="au-small">
                Email used: <strong>{resetEmail}</strong>. The link works for 15 minutes.
              </p>

              <p className="au-small">
                Nothing arrived? Check your spam folder, or{" "}
                <button type="button" className="au-link au-link-inline" onClick={() => { setView("forgot"); setErrorMsg(""); }}>
                  use a different email
                </button>.
              </p>

              <div className="au-divider" />

              <button type="button" className="au-btn au-btn-ghost" onClick={() => goToView("login")}>
                Back to sign in
              </button>
            </div>
          )}

        </div>
        <p className="au-foot">After a long time without use, your session ends and you sign in again.</p>
      </main>
    </div>
  );
};

/* ── Shared pieces (also used by ResetPassword.jsx) ─────────────────────── */

export const EyeIcon = ({ open }) => (
  open
    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
    : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
);

// Attendance register motif: P = present tick, L = leave ring, A = absent dash, "" = weekend.
const LEDGER_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEDGER_ROWS = [
  ["0142", "PPPPP"], ["0143", "PPLLP"], ["0151", "PPPPP"], ["0156", "PAPPP"],
  ["0160", "PPPPP"], ["0167", "PPPPL"], ["0172", "LPPPP"], ["0178", "PPPAP"],
  ["0181", "PPPPP"], ["0185", "PPPPP"],
];

const Ledger = () => {
  const x0 = 64, col = 52, y0 = 34, row = 32;
  const w = x0 + col * 7;
  const h = y0 + row * LEDGER_ROWS.length;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
      {LEDGER_DAYS.map((d, i) => (
        <text key={d} x={x0 + col * i + col / 2} y={20} textAnchor="middle">{d}</text>
      ))}
      <line x1="0" y1={y0} x2={w} y2={y0} stroke="currentColor" strokeWidth="1" />
      {LEDGER_ROWS.map(([id, marks], r) => {
        const cy = y0 + row * r + row / 2;
        return (
          <g key={id}>
            <text x="0" y={cy + 4}>{id}</text>
            <line x1="0" y1={y0 + row * (r + 1)} x2={w} y2={y0 + row * (r + 1)} stroke="currentColor" strokeWidth=".5" />
            {marks.split("").map((m, c) => {
              const cx = x0 + col * c + col / 2;
              if (m === "P") return <path key={c} d={`M${cx - 6} ${cy} l4 4 l8 -9`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />;
              if (m === "L") return <circle key={c} cx={cx} cy={cy} r="5" fill="none" stroke="currentColor" strokeWidth="1.4" />;
              return <line key={c} x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />;
            })}
          </g>
        );
      })}
      {LEDGER_DAYS.map((d, i) => (
        <line key={`v${d}`} x1={x0 + col * i} y1={y0 - 26} x2={x0 + col * i} y2={h} stroke="currentColor" strokeWidth=".5" />
      ))}
    </svg>
  );
};

export const AuthBrand = ({ title, body, bandLine }) => (
  <aside className="au-brand">
    <div>
      <div className="au-mark">
        <span className="au-mark-glyph" aria-hidden="true">
          <BrandMark size={22} />
        </span>
        <span className="au-mark-name">{BRAND_NAME}</span>
      </div>
      <p className="au-band-line">{bandLine}</p>
    </div>

    <div className="au-statement">
      <h1>{title}</h1>
      <p>{body}</p>
    </div>

    <div className="au-ledger">
      <Ledger />
    </div>
  </aside>
);

export default Login;

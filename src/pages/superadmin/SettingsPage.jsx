import React, { useState } from "react";
import { Eye, EyeOff, Check, Key } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { toast } from "react-toastify";
import "../../styles/superadmin.css";

export default function SettingsPage() {
  const { user, changePassword } = useAuth();

  const [showCurrent, setShowCurrent]   = useState(false);
  const [showNew, setShowNew]           = useState(false);
  const [showConfirm, setShowConfirm]   = useState(false);
  const [saving, setSaving]             = useState(false);
  const [saved, setSaved]               = useState(false);

  const [passwords, setPasswords] = useState({
    current: "", newPass: "", confirm: ""
  });

  const strength = () => {
    const p = passwords.newPass;
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  };

  const strengthLabel = ["", "Weak", "Fair", "Good", "Strong"];
  const strengthColor = ["", "sa-meter-1", "sa-meter-2", "sa-meter-3", "sa-meter-4"];
  const strengthText  = ["", "sa-meter-text-1", "sa-meter-text-2", "sa-meter-text-3", "sa-meter-text-4"];

  const handleSave = async () => {
    if (!passwords.current || !passwords.newPass || !passwords.confirm) return;
    if (passwords.newPass !== passwords.confirm) return;
    if (passwords.newPass.length < 6) {
      toast.error("The new password must have at least 6 characters.");
      return;
    }

    setSaving(true);

    const res = await changePassword(
      user?.userId,
      passwords.current,
      passwords.newPass
    );

    if (res.success) {
      setSaved(true);
      setPasswords({ current: "", newPass: "", confirm: "" });
      toast.success(res.message || "Password updated successfully!");
      setTimeout(() => setSaved(false), 3000);
    } else {
      toast.error(res.message || "Failed to change password.");
    }

    setSaving(false);
  };

  const s = strength();

  return (
    <div className="sa-page">
      <div className="sa-head mb-6">
        <div>
          <h1 className="sa-title">Settings</h1>
          <p className="sa-sub">Manage your account preferences and security</p>
        </div>
      </div>

      <div className="sa-card overflow-hidden w-full max-w-lg">

        {/* Header */}
        <div className="sa-card-divider px-5 sm:px-6 py-4 flex items-center gap-3">
          <div className="sa-tone sa-tone--jade">
            <Key size={17} />
          </div>
          <div className="min-w-0">
            <h3 className="sa-card-title">Change password</h3>
            <p className="sa-card-sub">Use a strong, unique password</p>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-4">

          {/* Current Password */}
          <div>
            <label className="sa-label">
              Current password
            </label>
            <div className="relative">
              <input
                type={showCurrent ? "text" : "password"}
                value={passwords.current}
                onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                placeholder="Enter current password"
                className="sa-input sa-input--has-icon"
              />
              <button onClick={() => setShowCurrent(!showCurrent)}
                aria-label={showCurrent ? "Hide password" : "Show password"}
                className="sa-icon-btn absolute right-2 top-1/2 -translate-y-1/2">
                {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label className="sa-label">
              New password
            </label>
            <div className="relative">
              <input
                type={showNew ? "text" : "password"}
                value={passwords.newPass}
                onChange={(e) => setPasswords({ ...passwords, newPass: e.target.value })}
                placeholder="Enter new password"
                className="sa-input sa-input--has-icon"
              />
              <button onClick={() => setShowNew(!showNew)}
                aria-label={showNew ? "Hide password" : "Show password"}
                className="sa-icon-btn absolute right-2 top-1/2 -translate-y-1/2">
                {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <p className={`m-0 mt-1 text-xs ${passwords.newPass && passwords.newPass.length < 6 ? "sa-error-text" : "sa-card-sub"}`}>
              Use at least 6 characters.
            </p>

            {/* Strength Bar */}
            {passwords.newPass && (
              <div className="mt-2">
                <div className="flex gap-1 mb-1">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= s ? strengthColor[s] : "sa-meter-off"}`} />
                  ))}
                </div>
                <p className={`m-0 text-xs font-semibold ${strengthText[s]}`}>{strengthLabel[s]}</p>
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label className="sa-label">
              Confirm new password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                value={passwords.confirm}
                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                placeholder="Confirm new password"
                className={`sa-input sa-input--has-icon ${
                  passwords.confirm && passwords.newPass !== passwords.confirm
                    ? "sa-input--error"
                    : ""
                }`}
              />
              <button onClick={() => setShowConfirm(!showConfirm)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
                className="sa-icon-btn absolute right-2 top-1/2 -translate-y-1/2">
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwords.confirm && passwords.newPass !== passwords.confirm && (
              <p className="sa-error-text">Passwords do not match</p>
            )}
          </div>

          {/* Update Button */}
          <button
            onClick={handleSave}
            disabled={
              saving ||
              !passwords.current ||
              !passwords.newPass ||
              passwords.newPass.length < 6 ||
              passwords.newPass !== passwords.confirm
            }
            className={`sa-btn w-full ${
              saved
                ? "sa-btn--success"
                : "sa-btn--primary"
            }`}
          >
            {saved ? (
              <><Check size={16} /> Password Updated</>
            ) : saving ? (
              <><div className="sa-spinner sa-spinner--on-accent w-4 h-4 border-2" /> Updating...</>
            ) : (
              "Update Password"
            )}
          </button>

        </div>
      </div>
    </div>
  );
}

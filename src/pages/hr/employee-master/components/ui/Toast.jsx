import React from "react";
import { Check, AlertCircle, X } from "lucide-react";
import { T } from "../../constants/theme";

export default function Toast({ type, message, onClose }) {

    if (!message) return null;
    const isSuccess = type === "success";
    return (
        <div
            style={{
                position: "fixed", top: 20, right: 20, zIndex: 100,
                display: "flex", alignItems: "center", gap: 10,
                background: T.card,
                border: `1px solid ${isSuccess ? T.success : T.danger}`,
                color: T.ink, borderRadius: 8, padding: "12px 14px",
                boxShadow: "var(--shadow-float)",
                fontFamily: "var(--font-sans)", fontSize: 13.5, maxWidth: 360
            }}
        >
            <span style={{ color: isSuccess ? T.success : T.danger, display: "flex" }}>
                {isSuccess ? <Check size={16} /> : <AlertCircle size={16} />}
            </span>
            <span style={{ flex: 1 }}>{message}</span>
            <button
                onClick={onClose}
                style={{ background: "none", border: "none", cursor: "pointer", color: T.muted, display: "flex", padding: 2 }}
                aria-label="Dismiss"
            >
                <X size={14} />
            </button>
        </div>
    );
}

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { T } from "../../constants/theme";

/* Small modal shell in the module's ledger style. */
export default function Dialog({ open, title, onClose, children, footer, width = 440 }) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === "Escape" && onClose?.();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
            style={{
                position: "fixed", inset: 0, background: "rgba(6, 26, 22, .48)", zIndex: 1300,
                display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "10vh 16px"
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                style={{
                    width: "100%", maxWidth: width, background: T.card, border: `1px solid ${T.line}`,
                    borderRadius: 10, boxShadow: "var(--shadow-float)", fontFamily: "var(--font-sans)"
                }}
            >
                <div className="flex items-center justify-between" style={{ padding: "14px 18px", borderBottom: `1px solid ${T.lineSoft}` }}>
                    <h3 style={{ margin: 0, fontFamily: "var(--font-serif)", fontWeight: 400, fontSize: 22, color: T.ink }}>{title}</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        style={{ background: "none", border: "none", cursor: "pointer", color: T.muted, display: "flex" }}
                    >
                        <X size={16} />
                    </button>
                </div>
                <div style={{ padding: 18, color: T.ink, fontSize: 13.5 }}>{children}</div>
                {footer && (
                    <div className="flex justify-end gap-2" style={{ padding: "12px 18px", borderTop: `1px solid ${T.lineSoft}` }}>
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

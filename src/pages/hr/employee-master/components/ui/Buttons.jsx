import React from "react";
import { T } from "../../constants/theme";

export function PrimaryButton({ children, disabled, style, ...rest }) {
    return (
        <button
            disabled={disabled}
            {...rest}
            className="flex items-center justify-center gap-2"
            style={{
                background: disabled ? T.muted : T.brass,
                color: "var(--c-on-accent)",
                border: "none",
                borderRadius: 6,
                padding: "9px 16px",
                fontSize: 13.5,
                fontWeight: 500,
                fontFamily: "var(--font-sans)",
                cursor: disabled ? "not-allowed" : "pointer",
                ...style
            }}
        >
            {children}
        </button>
    );
}

export function SecondaryButton({ children, style, ...rest }) {
    return (
        <button
            {...rest}
            className="flex items-center justify-center gap-2"
            style={{
                background: "transparent",
                color: T.inkSoft,
                border: `1px solid ${T.line}`,
                borderRadius: 6,
                padding: "9px 16px",
                fontSize: 13.5,
                fontWeight: 500,
                fontFamily: "var(--font-sans)",
                cursor: "pointer",
                ...style
            }}
        >
            {children}
        </button>
    );
}

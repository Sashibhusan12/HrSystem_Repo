import React from "react";
import { T } from "../../constants/theme";

export default function FieldError({ children }) {
    if (!children) return null;
    return (
        <small style={{ display: "block", color: T.danger, fontSize: 11.5, marginTop: 4, fontFamily: "var(--font-sans)" }}>
            {children}
        </small>
    );
}

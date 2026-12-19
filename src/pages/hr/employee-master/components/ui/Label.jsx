import React from "react";
import { T } from "../../constants/theme";

export default function Label({ children, required }) {
    return (
        <label style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginBottom: 5, fontFamily: "var(--font-sans)" }}>
            {children}
            {required && <span style={{ color: T.danger }}> *</span>}
        </label>
    );
}

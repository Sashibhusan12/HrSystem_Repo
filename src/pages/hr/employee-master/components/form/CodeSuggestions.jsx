import React from "react";
import { T } from "../../constants/theme";

/* Free employee codes for a new employee; picking one fills the field. */
export default function CodeSuggestions({ suggestion, value, onPick }) {
    if (!suggestion?.code) return null;
    return (
        <div style={{ marginTop: 7, fontSize: 12, color: T.inkSoft }}>
            <div>
                {suggestion.continuesSeries ? "Next in your company's series." : "Made from your company name."} You can type your own.
            </div>
            <div role="group" aria-label="Suggested employee codes" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                {suggestion.options.map((code) => {
                    const picked = value.trim().toLowerCase() === code.toLowerCase();
                    return (
                        <button
                            key={code}
                            type="button"
                            aria-pressed={picked}
                            onClick={() => onPick(code)}
                            style={{
                                width: "auto", padding: "4px 10px", borderRadius: 6, cursor: "pointer",
                                fontFamily: "var(--font-mono)", fontSize: 12,
                                border: `1px solid ${picked ? T.brass : T.line}`,
                                background: picked ? T.brassBg : "transparent",
                                color: T.ink
                            }}
                        >
                            {code}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

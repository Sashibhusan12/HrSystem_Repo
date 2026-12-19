import React from "react";
import { User } from "lucide-react";
import { T } from "../../constants/theme";
import { TAB_ORDER } from "../../constants/options";
import { SECTION_DEFS } from "../../constants/sectionDefs";

const PERSONAL_DEF = { label: "Personal Details", icon: User };

/* Folder-tab step navigation */
export default function TabNav({ activeTab, unlockedStep, readOnly, onSelect }) {
    return (
        <div className="flex flex-wrap gap-1" style={{ borderBottom: `1px solid ${T.line}`, marginBottom: 22 }}>
            {TAB_ORDER.map((key, idx) => {
                const def = key === "personal" ? PERSONAL_DEF : SECTION_DEFS[key];
                const TabIcon = def.icon;
                const active = activeTab === key;
                const disabled = !readOnly && idx > unlockedStep;

                return (
                    <button
                        key={key}
                        type="button"
                        disabled={disabled}
                        onClick={() => !disabled && onSelect(key)}
                        title={disabled ? "Complete the previous step first" : undefined}
                        className="pm-tab-btn flex items-center gap-2"
                        style={{
                            padding: "8px 13px",
                            borderRadius: "6px 6px 0 0",
                            border: "none",
                            borderBottom: active ? `2px solid ${T.brass}` : "2px solid transparent",
                            background: active ? T.brassBg : "transparent",
                            color: active ? T.brassDark : disabled ? "var(--c-ink-3)" : T.inkSoft,
                            fontSize: 12.5,
                            fontWeight: active ? 600 : 500,
                            fontFamily: "var(--font-sans)",
                            cursor: disabled ? "not-allowed" : "pointer",
                            marginBottom: -1
                        }}
                    >
                        <TabIcon size={13} />
                        {def.label}
                    </button>
                );
            })}
        </div>
    );
}

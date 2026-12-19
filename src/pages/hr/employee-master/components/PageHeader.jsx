import React from "react";
import { Plus, FolderOpen } from "lucide-react";
import { T } from "../constants/theme";
import { PrimaryButton } from "./ui/Buttons";

export default function PageHeader({ showNewButton, onNew }) {
    return (
        <div className="flex items-center justify-between" style={{ marginBottom: 22 }}>
            <div className="flex items-center gap-3">
                <div
                    style={{
                        width: 42, height: 42, borderRadius: 8, background: T.ink,
                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
                    }}
                >
                    <FolderOpen size={20} color={T.brassBg} />
                </div>
                <div>
                    <h1 style={{ margin: 0, fontFamily: "var(--font-serif)", fontWeight: 400, fontSize: "clamp(1.75rem, 3.2vw, 2.35rem)", lineHeight: 1.1, color: T.ink }}>
                        Personnel Records
                    </h1>
                    <p style={{ margin: "6px 0 0", fontSize: 14.5, color: T.inkSoft }}>
                        Personal details, address, bank, education, experience, documents and assets — one file per employee.
                    </p>
                </div>
            </div>

            {showNewButton && (
                <PrimaryButton onClick={onNew}>
                    <Plus size={15} />
                    New Employee
                </PrimaryButton>
            )}
        </div>
    );
}

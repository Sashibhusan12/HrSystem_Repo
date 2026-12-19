import React, { useState } from "react";
import { ImageIcon } from "lucide-react";
import { T } from "../../constants/theme";
import { inputStyle } from "../../utils/styles";
import Label from "../ui/Label";
import FieldError from "../ui/FieldError";

/* Photo is stored as a link (HR_EMPLOYEE.PhotoPath, max 300 chars). The API has
   no file-upload endpoint yet, so an image URL is entered instead of a file. */
export default function PhotoUpload({ form, readOnly, onChange, error }) {
    const [broken, setBroken] = useState(false);
    const src = form.PhotoPath && /^(https?:|\/)/i.test(form.PhotoPath) ? form.PhotoPath : "";

    return (
        <div style={{ gridColumn: "1 / -1" }}>
            <Label>Photo link</Label>
            <div className="flex items-center gap-3">
                {src && !broken ? (
                    <img
                        src={src}
                        alt="Employee"
                        onError={() => setBroken(true)}
                        style={{ width: 48, height: 48, borderRadius: 6, objectFit: "cover", border: `1px solid ${T.line}`, flexShrink: 0 }}
                    />
                ) : (
                    <div
                        style={{
                            width: 48, height: 48, borderRadius: 6, border: `1px dashed ${T.line}`, flexShrink: 0,
                            display: "flex", alignItems: "center", justifyContent: "center", color: T.muted
                        }}
                    >
                        <ImageIcon size={16} />
                    </div>
                )}
                <input
                    value={form.PhotoPath}
                    onChange={(e) => { setBroken(false); onChange(e); }}
                    disabled={readOnly}
                    maxLength={300}
                    placeholder="https://… link to the employee photo (optional)"
                    style={inputStyle(error)}
                />
            </div>
            <FieldError>{error}</FieldError>
        </div>
    );
}

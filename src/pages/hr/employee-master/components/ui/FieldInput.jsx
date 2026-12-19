import React from "react";
import { Paperclip, FileText, Eye, Download, X } from "lucide-react";
import { T } from "../../constants/theme";
import Label from "./Label";
import FieldError from "./FieldError";
import { inputStyle } from "../../utils/styles";
import { readFileAsDataUrl } from "../../utils/files";

/* Config-driven input used by RepeatableSection (text / number / date / select / file). */

function FileField({ field, value, onChange, error, formValues }) {
    const inputId = `file-${field.name}-${Math.random().toString(36).slice(2, 8)}`;
    const dataUrl = formValues?.[`${field.name}Data`];
    const isImage = value && /\.(png|jpe?g|gif|webp)$/i.test(value);

    const handleFile = async (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            onChange(field.name, "");
            onChange(`${field.name}Data`, "");
            return;
        }
        onChange(field.name, file.name);
        try {
            onChange(`${field.name}Data`, await readFileAsDataUrl(file));
        } catch {
            onChange(`${field.name}Data`, "");
        }
    };

    const clearFile = () => {
        onChange(field.name, "");
        onChange(`${field.name}Data`, "");
    };

    return (
        <div style={{ gridColumn: field.span === 2 ? "1 / -1" : undefined }}>
            <Label required={field.required}>{field.label}</Label>
            <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                <label
                    htmlFor={inputId}
                    className="flex items-center gap-2"
                    style={{
                        border: `1px dashed ${error ? T.danger : T.brass}`,
                        borderRadius: 6, padding: "8px 13px", fontSize: 12.5, color: T.brass,
                        fontFamily: "var(--font-sans)", cursor: "pointer", background: "color-mix(in srgb, var(--c-jade-soft) 40%, transparent)"
                    }}
                >
                    <Paperclip size={13} />
                    {value ? "Replace file" : "Choose file"}
                </label>
                <input id={inputId} type="file" onChange={handleFile} style={{ display: "none" }} />

                {value ? (
                    <span className="flex items-center gap-2" style={{ fontSize: 12, color: T.inkSoft, fontFamily: "var(--font-mono)" }}>
                        {isImage && dataUrl ? (
                            <img
                                src={dataUrl}
                                alt={value}
                                style={{ width: 26, height: 26, borderRadius: 4, objectFit: "cover", border: `1px solid ${T.line}` }}
                            />
                        ) : (
                            <FileText size={13} />
                        )}
                        {value}
                        {dataUrl && (
                            <>
                                <a href={dataUrl} target="_blank" rel="noreferrer" title="View" style={{ color: T.brass, display: "flex" }}>
                                    <Eye size={13} />
                                </a>
                                <a href={dataUrl} download={value} title="Download" style={{ color: T.brass, display: "flex" }}>
                                    <Download size={13} />
                                </a>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={clearFile}
                            style={{ background: "none", border: "none", cursor: "pointer", color: T.muted, display: "flex", padding: 0, marginLeft: 2 }}
                            aria-label="Remove file"
                        >
                            <X size={12} />
                        </button>
                    </span>
                ) : (
                    <span style={{ fontSize: 12, color: T.muted }}>No file selected</span>
                )}
            </div>
            <FieldError>{error}</FieldError>
        </div>
    );
}

export default function FieldInput({ field, value, onChange, error, formValues }) {
    if (field.type === "file") {
        return <FileField field={field} value={value} onChange={onChange} error={error} formValues={formValues} />;
    }

    const handle = (e) => onChange(field.name, e.target.type === "checkbox" ? e.target.checked : e.target.value);
    const baseOptions = (field.optionsFn ? field.optionsFn(formValues || {}) : field.options) || [];
    // Keep a stored value that is not in the preset list (e.g. a city added elsewhere).
    const options = value && !baseOptions.includes(value) ? [value, ...baseOptions] : baseOptions;
    const isDisabled = field.disabledIf ? field.disabledIf(formValues || {}) : false;

    return (
        <div style={{ gridColumn: field.span === 2 ? "1 / -1" : undefined }}>
            <Label required={field.required}>{field.label}</Label>
            {field.type === "select" ? (
                <select
                    value={value ?? ""}
                    onChange={handle}
                    disabled={isDisabled}
                    style={{ ...inputStyle(error), ...(isDisabled ? { background: T.paper, color: T.muted, cursor: "not-allowed" } : {}) }}
                >
                    <option value="">{isDisabled ? field.disabledPlaceholder || `Select ${field.label}` : `Select ${field.label}`}</option>
                    {options.map((o) => (
                        <option key={o} value={o}>{o}</option>
                    ))}
                </select>
            ) : (
                <input
                    type={field.type}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    maxLength={field.maxLength}
                    placeholder={field.placeholder}
                    value={value ?? ""}
                    onChange={handle}
                    style={inputStyle(error)}
                />
            )}
            <FieldError>{error}</FieldError>
        </div>
    );
}

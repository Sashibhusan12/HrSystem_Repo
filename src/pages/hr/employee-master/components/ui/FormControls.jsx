import React from "react";
import Label from "./Label";
import FieldError from "./FieldError";
import { inputStyle } from "../../utils/styles";
import { T } from "../../constants/theme";

/* Simple labelled controls used by the personal-details form. */

const disabledStyle = { background: T.paper, color: T.inkSoft, cursor: "not-allowed" };

export function TextField({ label, required, value, onChange, error, type = "text", disabled, placeholder, maxLength, children }) {
    return (
        <div>
            <Label required={required}>{label}</Label>
            <input
                type={type}
                value={value}
                onChange={onChange}
                disabled={disabled}
                placeholder={placeholder}
                maxLength={maxLength}
                style={{ ...inputStyle(error), ...(disabled ? disabledStyle : {}) }}
            />
            <FieldError>{error}</FieldError>
            {children}
        </div>
    );
}

/* options: array of strings, or array of { id, name } */
export function SelectField({ label, required, value, onChange, options, placeholder, error, disabled }) {
    return (
        <div>
            <Label required={required}>{label}</Label>
            <select value={value} onChange={onChange} disabled={disabled} style={{ ...inputStyle(error), ...(disabled ? disabledStyle : {}) }}>
                {placeholder && <option value="">{placeholder}</option>}
                {options.map((o) =>
                    typeof o === "string" ? (
                        <option key={o} value={o}>{o}</option>
                    ) : (
                        <option key={o.id} value={o.id}>{o.name}</option>
                    )
                )}
            </select>
            <FieldError>{error}</FieldError>
        </div>
    );
}

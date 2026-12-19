import React, { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Trash2, Check, X, Loader2 } from "lucide-react";
import { T } from "../constants/theme";
import { SECTION_DEFS } from "../constants/sectionDefs";
import FieldInput from "./ui/FieldInput";
import { PrimaryButton, SecondaryButton } from "./ui/Buttons";

/* Generic repeatable sub-record manager — drives Address / Bank / Emergency /
   Education / Experience / Document / Asset (anything keyed off EmployeeId). */

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const readKey = (item, key) => item[key] ?? item[lowerFirst(key)];

export default function RepeatableSection({ sectionKey, employeeId, api, onToast, readOnly }) {
    const def = SECTION_DEFS[sectionKey];
    const Icon = def.icon;

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState({});
    const [errors, setErrors] = useState({});
    const [editingId, setEditingId] = useState(null);
    const [confirmRemove, setConfirmRemove] = useState(null);

    const load = useCallback(async () => {
        if (!employeeId || !api.list) return;
        setLoading(true);
        const res = await api.list(employeeId);
        if (res?.success) setItems(res.data?.items || res.data || []);
        setLoading(false);
    }, [employeeId, api]);

    useEffect(() => {
        load();
    }, [load]);

    const openAdd = () => {
        setForm({});
        setErrors({});
        setEditingId(null);
        setFormOpen(true);
    };

    const openEdit = (item) => {
        const next = {};
        def.fields.forEach((f) => {
            next[f.name] = readKey(item, f.name) ?? "";
            if (f.type === "file") next[`${f.name}Data`] = item[`${f.name}Data`] ?? "";
        });
        setForm(next);
        setErrors({});
        setEditingId(readKey(item, def.idField));
        setFormOpen(true);
    };

    const cancel = () => {
        setFormOpen(false);
        setForm({});
        setErrors({});
        setEditingId(null);
    };

    const change = (name, value) => {
        setForm((prev) => {
            const next = { ...prev, [name]: value };
            const fieldDef = def.fields.find((f) => f.name === name);
            fieldDef?.resetOn?.forEach((dep) => {
                next[dep] = "";
            });
            return next;
        });
    };

    const validate = () => {
        const next = {};
        def.fields.forEach((f) => {
            if (f.required && (form[f.name] === undefined || form[f.name] === "")) {
                next[f.name] = `${f.label} is required`;
            }
        });
        Object.entries(def.validate?.(form) || {}).forEach(([k, msg]) => {
            if (!next[k]) next[k] = msg;
        });
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const save = async (e) => {
        e.preventDefault();
        if (!validate()) return;
        setSaving(true);
        const payload = { [def.idField]: editingId, EmployeeId: employeeId, ...form };
        const result = editingId ? await api.update(payload) : await api.create(payload);
        setSaving(false);

        if (result?.success) {
            onToast({ type: "success", message: `${def.label} ${editingId ? "updated" : "added"} successfully` });
            cancel();
            load();
        } else {
            onToast({ type: "error", message: result?.message || `Could not save ${def.label.toLowerCase()}` });
        }
    };

    const remove = async (item) => {
        const result = await api.remove(readKey(item, def.idField), employeeId);
        setConfirmRemove(null);
        if (result?.success) {
            onToast({ type: "success", message: `${def.label} removed` });
            load();
        } else {
            onToast({ type: "error", message: result?.message || `Could not remove ${def.label.toLowerCase()}` });
        }
    };

    if (!employeeId) {
        return (
            <div style={{ padding: "40px 4px", textAlign: "center", fontSize: 13, color: T.muted, fontFamily: "var(--font-sans)" }}>
                Save the employee's personal details first to add {def.label.toLowerCase()}.
            </div>
        );
    }

    return (
        <div>
            <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
                <div className="flex items-center gap-2" style={{ color: T.ink, fontSize: 15.5, fontWeight: 600 }}>
                    <Icon size={17} color={T.brass} />
                    {def.label}
                </div>
                {!formOpen && !readOnly && (
                    <PrimaryButton type="button" onClick={openAdd}>
                        <Plus size={14} />
                        Add {def.label}
                    </PrimaryButton>
                )}
            </div>

            {formOpen && (
                <form onSubmit={save} style={{ marginBottom: 18, padding: 18, border: `1px solid ${T.line}`, borderRadius: 8, background: T.paper }}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {def.fields.map((f) => (
                            <FieldInput key={f.name} field={f} value={form[f.name]} onChange={change} error={errors[f.name]} formValues={form} />
                        ))}
                    </div>
                    <div className="flex justify-end gap-2" style={{ marginTop: 16 }}>
                        <SecondaryButton type="button" onClick={cancel}>
                            <X size={14} />
                            Cancel
                        </SecondaryButton>
                        <PrimaryButton type="submit" disabled={saving}>
                            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                            {editingId ? "Update" : "Save"}
                        </PrimaryButton>
                    </div>
                </form>
            )}

            {items.length > 0 && (
                <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: 8, overflow: "hidden" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-sans)", fontSize: 13 }}>
                        <thead>
                            <tr style={{ background: T.paper }}>
                                {def.columns.map((c) => (
                                    <th
                                        key={c.key}
                                        style={{ textAlign: "left", padding: "10px 14px", color: T.inkSoft, fontWeight: 500, fontSize: 11.5, borderBottom: `1px solid ${T.line}` }}
                                    >
                                        {c.label}
                                    </th>
                                ))}
                                <th style={{ borderBottom: `1px solid ${T.line}`, width: 96 }} />
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, idx) => (
                                <tr key={item[def.idField] ?? idx} style={{ borderBottom: idx < items.length - 1 ? `1px solid ${T.lineSoft}` : "none" }}>
                                    {def.columns.map((c) => (
                                        <td key={c.key} style={{ padding: "10px 14px", color: T.ink }}>
                                            {c.render ? c.render(item) : readKey(item, c.key) ?? "—"}
                                        </td>
                                    ))}
                                    <td style={{ padding: "8px 14px" }}>
                                        {!readOnly && (
                                            <div className="flex items-center justify-end gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => openEdit(item)}
                                                    style={{ background: "none", border: "none", cursor: "pointer", color: T.brass, display: "flex" }}
                                                    aria-label="Edit"
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                                {confirmRemove === idx ? (
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => remove(item)}
                                                            style={{ fontSize: 11.5, color: T.danger, background: "none", border: "none", cursor: "pointer", fontFamily: "var(--font-sans)" }}
                                                        >
                                                            Confirm
                                                        </button>
                                                        <span style={{ color: T.muted, fontSize: 11 }}>/</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmRemove(null)}
                                                            style={{ fontSize: 11.5, color: T.muted, background: "none", border: "none", cursor: "pointer", fontFamily: "var(--font-sans)" }}
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmRemove(idx)}
                                                        style={{ background: "none", border: "none", cursor: "pointer", color: T.muted, display: "flex" }}
                                                        aria-label="Remove"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {loading && (
                <div className="flex items-center gap-2" style={{ padding: "14px 4px", fontSize: 13, color: T.muted, fontFamily: "var(--font-sans)" }}>
                    <Loader2 size={15} className="animate-spin" />
                    Loading {def.label.toLowerCase()}...
                </div>
            )}

            {!loading && items.length === 0 && !formOpen && (
                <div
                    style={{
                        padding: "32px 4px", textAlign: "center", fontSize: 13, color: T.muted,
                        fontFamily: "var(--font-sans)", border: `1px dashed ${T.line}`, borderRadius: 8
                    }}
                >
                    {def.emptyText}
                </div>
            )}
        </div>
    );
}

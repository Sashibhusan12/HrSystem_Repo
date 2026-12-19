import React, { useEffect, useState } from "react";
import { Loader2, Trash2, KeyRound, ShieldCheck } from "lucide-react";
import { T } from "../../constants/theme";
import { LOGIN_ROLE_OPTIONS } from "../../constants/options";
import { fullName } from "../../utils/employee";
import Dialog from "../ui/Dialog";
import { TextField, SelectField } from "../ui/FormControls";
import { PrimaryButton, SecondaryButton } from "../ui/Buttons";

export function DeleteEmployeeDialog({ employee, onCancel, onConfirm }) {
    const [busy, setBusy] = useState(false);
    useEffect(() => setBusy(false), [employee]);

    const confirm = async () => {
        setBusy(true);
        await onConfirm(employee);
        setBusy(false);
    };

    return (
        <Dialog
            open={!!employee}
            title="Delete employee"
            onClose={onCancel}
            footer={
                <>
                    <SecondaryButton type="button" onClick={onCancel}>Cancel</SecondaryButton>
                    <PrimaryButton type="button" onClick={confirm} disabled={busy} style={{ background: busy ? T.muted : T.danger }}>
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        Delete
                    </PrimaryButton>
                </>
            }
        >
            {employee && (
                <p style={{ margin: 0, lineHeight: 1.55 }}>
                    Delete <strong>{fullName(employee)}</strong> ({employee.employeeCode})? The record is hidden from all lists;
                    attendance, leave and payroll history is kept.
                </p>
            )}
        </Dialog>
    );
}

const ROLE_HELP = {
    "4": "Own attendance, leave and payslips.",
    "5": "Everything an employee has, plus approving their team's leave.",
    "3": "Full HR access: employees, attendance, leave, payroll and reports."
};

export function ChangeRoleDialog({ employee, onCancel, onSubmit }) {
    const [roleId, setRoleId] = useState("4");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        setRoleId(employee?.loginRoleId ? String(employee.loginRoleId) : "4");
        setBusy(false);
    }, [employee]);

    const unchanged = employee && String(employee.loginRoleId) === roleId;

    const submit = async (e) => {
        e.preventDefault();
        if (unchanged) return onCancel();
        setBusy(true);
        await onSubmit({ employeeId: employee.employeeId, roleId: Number(roleId) });
        setBusy(false);
    };

    return (
        <Dialog open={!!employee} title="Change login role" onClose={onCancel}>
            {employee && (
                <form onSubmit={submit} noValidate>
                    <p style={{ margin: "0 0 14px", color: T.inkSoft, lineHeight: 1.5 }}>
                        <strong style={{ color: T.ink }}>{fullName(employee)}</strong> signs in as{" "}
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{employee.officialEmail || "—"}</span>.
                        The new role applies the next time they sign in.
                    </p>
                    <SelectField label="Role" required value={roleId} onChange={(e) => setRoleId(e.target.value)} options={LOGIN_ROLE_OPTIONS} />
                    <p style={{ margin: "8px 0 0", fontSize: 12.5, color: T.muted }}>{ROLE_HELP[roleId]}</p>
                    <div className="flex justify-end gap-2" style={{ marginTop: 18 }}>
                        <SecondaryButton type="button" onClick={onCancel}>Cancel</SecondaryButton>
                        <PrimaryButton type="submit" disabled={busy || unchanged}>
                            {busy ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                            Save role
                        </PrimaryButton>
                    </div>
                </form>
            )}
        </Dialog>
    );
}

const EMPTY = { roleId: "4", password: "", confirm: "" };

export function CreateLoginDialog({ employee, onCancel, onSubmit }) {
    const [form, setForm] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        setForm(EMPTY);
        setErrors({});
        setBusy(false);
    }, [employee]);

    const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!employee?.officialEmail) next.email = "Add an official email to this employee first — it is the login user name.";
        if (form.password.length < 8) next.password = "Password must be at least 8 characters";
        if (form.confirm !== form.password) next.confirm = "Passwords do not match";
        setErrors(next);
        if (Object.keys(next).length) return;

        setBusy(true);
        await onSubmit({ employeeId: employee.employeeId, roleId: Number(form.roleId), password: form.password });
        setBusy(false);
    };

    return (
        <Dialog open={!!employee} title="Create login" onClose={onCancel}>
            {employee && (
                <form onSubmit={submit} noValidate>
                    <p style={{ margin: "0 0 14px", color: T.inkSoft, lineHeight: 1.5 }}>
                        <strong style={{ color: T.ink }}>{fullName(employee)}</strong> will sign in with{" "}
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{employee.officialEmail || "—"}</span>.
                    </p>
                    {errors.email && (
                        <div style={{ background: T.dangerBg, color: T.danger, borderRadius: 6, padding: "8px 10px", fontSize: 12.5, marginBottom: 12 }}>
                            {errors.email}
                        </div>
                    )}
                    <div className="grid gap-3">
                        <SelectField label="Role" required value={form.roleId} onChange={set("roleId")} options={LOGIN_ROLE_OPTIONS} />
                        <TextField label="Password" required type="password" value={form.password} onChange={set("password")} error={errors.password} />
                        <TextField label="Confirm password" required type="password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} />
                    </div>
                    <div className="flex justify-end gap-2" style={{ marginTop: 18 }}>
                        <SecondaryButton type="button" onClick={onCancel}>Cancel</SecondaryButton>
                        <PrimaryButton type="submit" disabled={busy}>
                            {busy ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                            Create login
                        </PrimaryButton>
                    </div>
                </form>
            )}
        </Dialog>
    );
}

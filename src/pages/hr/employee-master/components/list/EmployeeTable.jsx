import React from "react";
import { User, Eye, Pencil, Trash2, KeyRound, CheckCircle2, FileText } from "lucide-react";
import { T } from "../../constants/theme";
import { fullName, toDateInput } from "../../utils/employee";

export const LOGIN_ROLE_NAMES = { 1: "Super Admin", 2: "Admin", 3: "HR", 4: "Employee", 5: "Manager" };

const HEADERS = ["Employee", "Department", "Contact", "Joining Date", "Status", "Login", ""];

const pill = (bg, color) => ({ fontSize: 11.5, padding: "3px 9px", borderRadius: 999, background: bg, color, fontWeight: 500, whiteSpace: "nowrap" });
const linkBtn = (color) => ({ background: "none", border: "none", cursor: "pointer", color, fontSize: 12.5, fontFamily: "var(--font-sans)", padding: 0 });

const STATUS_TONE = {
    Active: [T.successBg, T.success],
    Relieved: [T.dangerBg, T.danger],
    Terminated: [T.dangerBg, T.danger]
};

export default function EmployeeTable({ employees, onView, onEdit, onDelete, onCreateLogin, onChangeRole, onExit }) {
    return (
        <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: 8, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                <thead>
                    <tr style={{ background: T.paper }}>
                        {HEADERS.map((h, i) => (
                            <th
                                key={h || i}
                                style={{ textAlign: "left", padding: "10px 14px", color: T.inkSoft, fontWeight: 500, fontSize: 11.5, borderBottom: `1px solid ${T.line}`, whiteSpace: "nowrap" }}
                            >
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {employees.map((e, idx) => {
                        const [statusBg, statusFg] = STATUS_TONE[e.status] || [T.brassBg, T.brassDark];
                        return (
                            <tr
                                key={e.employeeId ?? idx}
                                className="pm-row"
                                style={{ borderBottom: idx < employees.length - 1 ? `1px solid ${T.lineSoft}` : "none" }}
                            >
                                <td style={{ padding: "12px 14px" }}>
                                    <div className="flex items-center gap-2">
                                        {e.photoPath && /^(https?:|\/)/i.test(e.photoPath) ? (
                                            <img
                                                src={e.photoPath}
                                                alt=""
                                                style={{ width: 30, height: 30, borderRadius: "50%", objectFit: "cover", border: `1px solid ${T.line}` }}
                                            />
                                        ) : (
                                            <div
                                                style={{
                                                    width: 30, height: 30, borderRadius: "50%", background: T.brassBg,
                                                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
                                                }}
                                            >
                                                <User size={14} color={T.brassDark} />
                                            </div>
                                        )}
                                        <div>
                                            <div style={{ fontWeight: 600, color: T.ink }}>{fullName(e)}</div>
                                            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11.5, color: T.muted, marginTop: 2 }}>{e.employeeCode}</div>
                                        </div>
                                    </div>
                                </td>
                                <td style={{ padding: "12px 14px", color: T.ink }}>
                                    {e.departmentName || "—"}
                                    <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{e.designationName || ""}</div>
                                </td>
                                <td style={{ padding: "12px 14px", color: T.ink }}>
                                    {e.mobile || "—"}
                                    <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{e.officialEmail}</div>
                                </td>
                                <td style={{ padding: "12px 14px", color: T.ink, whiteSpace: "nowrap" }}>{toDateInput(e.joiningDate) || "—"}</td>
                                <td style={{ padding: "12px 14px" }}>
                                    <span style={pill(statusBg, statusFg)}>{e.status || "—"}</span>
                                    {e.isActive === false && (
                                        <div style={{ fontSize: 11, color: T.danger, marginTop: 4 }}>Inactive</div>
                                    )}
                                </td>
                                <td style={{ padding: "12px 14px" }}>
                                    {e.hasLogin ? (
                                        <div>
                                            <span className="flex items-center gap-1" style={{ ...pill(T.successBg, T.success), display: "inline-flex" }}>
                                                <CheckCircle2 size={12} />
                                                Enabled
                                            </span>
                                            <div className="flex items-center gap-2" style={{ marginTop: 5, fontSize: 12, color: T.inkSoft, whiteSpace: "nowrap" }}>
                                                {LOGIN_ROLE_NAMES[e.loginRoleId] || "Role unknown"}
                                                {onChangeRole && [3, 4, 5].includes(Number(e.loginRoleId)) && (
                                                    <button onClick={() => onChangeRole(e)} style={linkBtn(T.brass)} title="Change the role on this login">
                                                        Change
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <button onClick={() => onCreateLogin(e)} className="flex items-center gap-1" style={linkBtn(T.brass)} title="Create a login for this employee">
                                            <KeyRound size={13} />
                                            Create
                                        </button>
                                    )}
                                </td>
                                <td style={{ padding: "12px 14px" }}>
                                    <div style={{ display: "grid", gridTemplateColumns: "auto auto", justifyContent: "end", gap: "8px 16px" }}>
                                        <button onClick={() => onView(e)} className="flex items-center gap-1" style={linkBtn(T.inkSoft)}>
                                            <Eye size={13} />
                                            View
                                        </button>
                                        <button onClick={() => onEdit(e)} className="flex items-center gap-1" style={linkBtn(T.brass)}>
                                            <Pencil size={13} />
                                            Edit
                                        </button>
                                        <button onClick={() => onExit(e)} className="flex items-center gap-1" style={linkBtn(T.inkSoft)} title="Exit details, relieving and experience letters">
                                            <FileText size={13} />
                                            Exit
                                        </button>
                                        <button onClick={() => onDelete(e)} className="flex items-center gap-1" style={linkBtn(T.danger)} aria-label="Delete">
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

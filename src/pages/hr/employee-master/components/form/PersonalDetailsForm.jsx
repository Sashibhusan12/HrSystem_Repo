import React, { useMemo } from "react";
import { X, Check, Loader2 } from "lucide-react";
import { T } from "../../constants/theme";
import { GENDER_OPTIONS, STATUS_OPTIONS } from "../../constants/options";
import { filterDepartments, filterDesignations, filterAttendanceRules } from "../../hooks/useMasters";
import { TextField, SelectField } from "../ui/FormControls";
import { PrimaryButton, SecondaryButton } from "../ui/Buttons";
import PhotoUpload from "./PhotoUpload";
import CodeSuggestions from "./CodeSuggestions";

const toOptions = (list) => list.map((x) => ({ id: x.id, name: x.name }));

export default function PersonalDetailsForm({
    form, errors, readOnly, loading, masters, mastersLoading, employees, codeSuggestion,
    onChange, onSubmit, onCancel
}) {
    const departments = useMemo(() => toOptions(filterDepartments(masters, form.BranchId)), [masters, form.BranchId]);
    const designations = useMemo(() => toOptions(filterDesignations(masters, form.DepartmentId)), [masters, form.DepartmentId]);
    const rules = useMemo(() => toOptions(filterAttendanceRules(masters, form.ShiftId)), [masters, form.ShiftId]);
    const shifts = useMemo(
        () => masters.shifts.map((s) => ({
            id: s.id,
            name: s.startTime && s.endTime ? `${s.name} (${String(s.startTime).slice(0, 5)}–${String(s.endTime).slice(0, 5)})` : s.name
        })),
        [masters.shifts]
    );
    const managerOptions = useMemo(
        () => employees
            .filter((e) => String(e.employeeId) !== String(form.EmployeeId))
            .map((e) => ({ id: e.employeeId, name: `${e.fullName} · ${e.employeeCode}` })),
        [employees, form.EmployeeId]
    );

    const masterPlaceholder = (what) => (mastersLoading ? "Loading…" : `Select ${what}`);

    return (
        <form onSubmit={onSubmit} noValidate>
            <fieldset disabled={readOnly} style={{ border: "none", padding: 0, margin: 0 }}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <TextField label="Employee Code" required value={form.EmployeeCode} onChange={onChange("EmployeeCode")} error={errors.EmployeeCode} maxLength={20} placeholder="e.g. EMP0001">
                        {!form.EmployeeId && !readOnly && (
                            <CodeSuggestions
                                suggestion={codeSuggestion}
                                value={form.EmployeeCode}
                                onPick={(code) => onChange("EmployeeCode")({ target: { value: code } })}
                            />
                        )}
                    </TextField>
                    <SelectField label="Gender" value={form.Gender} onChange={onChange("Gender")} options={GENDER_OPTIONS} />

                    <TextField label="First Name" required value={form.FirstName} onChange={onChange("FirstName")} error={errors.FirstName} maxLength={100} />
                    <TextField label="Middle Name" value={form.MiddleName} onChange={onChange("MiddleName")} maxLength={100} />

                    <TextField label="Last Name" required value={form.LastName} onChange={onChange("LastName")} error={errors.LastName} maxLength={100} />
                    <TextField label="Date of Birth" type="date" value={form.DOB} onChange={onChange("DOB")} error={errors.DOB} />

                    <TextField label="Mobile" required value={form.Mobile} onChange={onChange("Mobile")} error={errors.Mobile} maxLength={20} />
                    <TextField label="Official Email" value={form.OfficialEmail} onChange={onChange("OfficialEmail")} error={errors.OfficialEmail} maxLength={150} />

                    <TextField label="Personal Email" value={form.PersonalEmail} onChange={onChange("PersonalEmail")} error={errors.PersonalEmail} maxLength={150} />
                    <SelectField label="Status" value={form.Status} onChange={onChange("Status")} options={STATUS_OPTIONS} />

                    <TextField label="Joining Date" required type="date" value={form.JoiningDate} onChange={onChange("JoiningDate")} error={errors.JoiningDate} />
                    <TextField label="Confirmation Date" type="date" value={form.ConfirmationDate} onChange={onChange("ConfirmationDate")} error={errors.ConfirmationDate} />

                    <SelectField label="Branch" value={form.BranchId} onChange={onChange("BranchId")} options={toOptions(masters.branches)} placeholder={masterPlaceholder("Branch")} />
                    <SelectField label="Department" value={form.DepartmentId} onChange={onChange("DepartmentId")} options={departments} placeholder={masterPlaceholder("Department")} />
                    <SelectField label="Designation" value={form.DesignationId} onChange={onChange("DesignationId")} options={designations} placeholder={masterPlaceholder("Designation")} />
                    <SelectField label="Category" value={form.CategoryId} onChange={onChange("CategoryId")} options={toOptions(masters.categories)} placeholder={masterPlaceholder("Category")} />
                    <SelectField label="Employment Type" value={form.EmploymentTypeId} onChange={onChange("EmploymentTypeId")} options={toOptions(masters.employmentTypes)} placeholder={masterPlaceholder("Employment Type")} />
                    <SelectField label="Shift" value={form.ShiftId} onChange={onChange("ShiftId")} options={shifts} placeholder={masterPlaceholder("Shift")} />
                    <SelectField label="Attendance Rule" value={form.AttendanceRuleId} onChange={onChange("AttendanceRuleId")} options={rules} placeholder={masterPlaceholder("Attendance Rule")} />
                    <SelectField
                        label="Reporting Manager" value={form.ReportingManagerId} onChange={onChange("ReportingManagerId")}
                        options={managerOptions} placeholder={masterPlaceholder("Reporting Manager")} error={errors.ReportingManagerId}
                    />

                    <PhotoUpload form={form} readOnly={readOnly} onChange={onChange("PhotoPath")} error={errors.PhotoPath} />
                </div>

                <label
                    style={{ marginTop: 18, fontSize: 13, color: T.inkSoft, display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", width: "auto" }}
                >
                    <input
                        type="checkbox"
                        checked={form.IsActive}
                        onChange={onChange("IsActive")}
                        style={{
                            width: 16, height: 16, minWidth: 16, minHeight: 16, maxWidth: 16, maxHeight: 16,
                            flexShrink: 0, accentColor: T.brass, margin: 0
                        }}
                    />
                    Active employee
                </label>
            </fieldset>

            <div className="flex justify-end gap-2" style={{ marginTop: 22, borderTop: `1px solid ${T.lineSoft}`, paddingTop: 18 }}>
                {readOnly ? (
                    <SecondaryButton type="button" onClick={onCancel}>
                        <X size={14} />
                        Close
                    </SecondaryButton>
                ) : (
                    <>
                        <SecondaryButton type="button" onClick={onCancel}>
                            <X size={14} />
                            Cancel
                        </SecondaryButton>
                        <PrimaryButton type="submit" disabled={loading}>
                            {loading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                            {form.EmployeeId ? "Update & Continue" : "Save & Continue"}
                        </PrimaryButton>
                    </>
                )}
            </div>
        </form>
    );
}

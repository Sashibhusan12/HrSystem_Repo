/* Pure helpers for mapping between API records and form state. */

export const fullName = (item) =>
    item?.fullName || [item?.firstName, item?.middleName, item?.lastName].filter(Boolean).join(" ");

const resolveId = (obj, ...keys) => {
    if (!obj) return null;
    for (const k of keys) {
        if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
    }
    return null;
};

/* "2026-01-15T00:00:00" → "2026-01-15" (date inputs need the bare date). */
export const toDateInput = (v) => (typeof v === "string" && v.length >= 10 ? v.substring(0, 10) : "");

const str = (v) => (v === null || v === undefined ? "" : String(v));

export const buildFormFromEmployee = (item) => ({
    EmployeeId: resolveId(item, "employeeId", "EmployeeId", "id", "Id"),
    EmployeeCode: item.employeeCode || "",
    FirstName: item.firstName || "",
    MiddleName: item.middleName || "",
    LastName: item.lastName || "",
    Gender: item.gender || "Male",
    DOB: toDateInput(item.dob),
    Mobile: item.mobile || "",
    OfficialEmail: item.officialEmail || "",
    PersonalEmail: item.personalEmail || "",
    BranchId: str(item.branchId),
    DepartmentId: str(item.departmentId),
    DesignationId: str(item.designationId),
    CategoryId: str(item.categoryId),
    EmploymentTypeId: str(item.employmentTypeId),
    ShiftId: str(item.shiftId),
    AttendanceRuleId: str(item.attendanceRuleId),
    ReportingManagerId: str(item.reportingManagerId),
    JoiningDate: toDateInput(item.joiningDate),
    ConfirmationDate: toDateInput(item.confirmationDate),
    Status: item.status || "Active",
    PhotoPath: item.photoPath || "",
    IsActive: item.isActive !== false,
    HasLogin: !!item.hasLogin
});

const orNull = (v) => (v === "" || v === undefined ? null : v);

export const buildEmployeePayload = (form) => ({
    ...(form.EmployeeId ? { employeeId: form.EmployeeId } : {}),
    employeeCode: form.EmployeeCode.trim(),
    firstName: form.FirstName.trim(),
    middleName: orNull(form.MiddleName.trim()),
    lastName: form.LastName.trim(),
    gender: form.Gender,
    dob: orNull(form.DOB),
    mobile: form.Mobile.trim(),
    officialEmail: orNull(form.OfficialEmail.trim()),
    personalEmail: orNull(form.PersonalEmail.trim()),
    branchId: orNull(form.BranchId),
    departmentId: orNull(form.DepartmentId),
    designationId: orNull(form.DesignationId),
    categoryId: orNull(form.CategoryId),
    employmentTypeId: orNull(form.EmploymentTypeId),
    shiftId: orNull(form.ShiftId),
    attendanceRuleId: orNull(form.AttendanceRuleId),
    reportingManagerId: orNull(form.ReportingManagerId),
    joiningDate: orNull(form.JoiningDate),
    confirmationDate: orNull(form.ConfirmationDate),
    status: form.Status,
    photoPath: orNull(form.PhotoPath.trim()),
    isActive: form.IsActive
});

export const extractNewEmployeeId = (data) => {
    if (data === null || data === undefined) return null;
    if (typeof data === "number" || typeof data === "string") return data;
    if (typeof data === "object") {
        const direct = data.employeeId ?? data.EmployeeId ?? data.id ?? data.Id ?? null;
        if (direct !== null && direct !== undefined) return direct;
        if (data.data && typeof data.data === "object") return extractNewEmployeeId(data.data);
    }
    return null;
};

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export const validateEmployeeForm = (form) => {
    const errors = {};
    const today = new Date().toISOString().substring(0, 10);

    if (!form.EmployeeCode.trim()) errors.EmployeeCode = "Employee code is required";
    else if (form.EmployeeCode.trim().length > 20) errors.EmployeeCode = "Employee code can be at most 20 characters";
    if (!form.FirstName.trim()) errors.FirstName = "First name is required";
    if (!form.LastName.trim()) errors.LastName = "Last name is required";
    if (!form.Mobile.trim()) errors.Mobile = "Mobile number is required";
    else if (!/^[0-9+\-\s]{6,20}$/.test(form.Mobile.trim())) errors.Mobile = "Enter a valid mobile number";
    if (!form.JoiningDate) errors.JoiningDate = "Joining date is required";
    if (form.DOB && form.DOB >= today) errors.DOB = "Date of birth must be in the past";
    if (form.ConfirmationDate && form.JoiningDate && form.ConfirmationDate < form.JoiningDate)
        errors.ConfirmationDate = "Confirmation date cannot be before joining date";
    if (form.OfficialEmail && !EMAIL_RE.test(form.OfficialEmail.trim())) errors.OfficialEmail = "Enter a valid email";
    if (form.PersonalEmail && !EMAIL_RE.test(form.PersonalEmail.trim())) errors.PersonalEmail = "Enter a valid email";
    if (form.PhotoPath && form.PhotoPath.length > 300) errors.PhotoPath = "Photo link can be at most 300 characters";
    if (form.ReportingManagerId && String(form.ReportingManagerId) === String(form.EmployeeId))
        errors.ReportingManagerId = "An employee cannot report to themselves";
    return errors;
};

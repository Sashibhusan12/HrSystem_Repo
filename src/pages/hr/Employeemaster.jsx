import React, { useEffect, useState, useCallback } from "react";
import {
    Sparkles,
    Check,
    AlertCircle,
    Loader2,
    X,
    Plus,
    Edit3,
    Trash2,
    ChevronLeft,
    ChevronRight,
    User,
    MapPin,
    Landmark,
    HeartPulse,
    GraduationCap,
    Briefcase,
    FileText,
    Laptop,
    Search
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "../../styles/tenant.css";

/* ------------------------------------------------------------------ */
/* Static option lists                                                 */
/* ------------------------------------------------------------------ */

const GENDER_OPTIONS = ["Male", "Female", "Other"];
const STATUS_OPTIONS = ["Active", "On Leave", "Notice Period", "Relieved", "Terminated"];
const ADDRESS_TYPE_OPTIONS = ["Current", "Permanent", "Other"];
const DOCUMENT_TYPE_OPTIONS = ["Aadhaar", "PAN", "Passport", "Driving License", "Voter ID", "Other"];
const ASSET_STATUS_OPTIONS = ["Assigned", "Returned", "Damaged", "Lost"];

const INITIAL_EMPLOYEE_FORM = {
    EmployeeId: null,

    EmployeeCode: "",
    FirstName: "",
    MiddleName: "",
    LastName: "",
    Gender: "Male",
    DOB: "",

    Mobile: "",
    OfficialEmail: "",
    PersonalEmail: "",

    BranchId: "",
    DepartmentId: "",
    DesignationId: "",
    CategoryId: "",
    EmploymentTypeId: "",
    ShiftId: "",
    AttendanceRuleId: "",
    ReportingManagerId: "",

    JoiningDate: "",
    ConfirmationDate: "",
    Status: "Active",
    PhotoPath: "",

    IsActive: true
};

/* ------------------------------------------------------------------ */
/* Sub-record field configuration (one entry per child table)          */
/* ------------------------------------------------------------------ */

const SECTION_DEFS = {
    address: {
        label: "Address",
        icon: MapPin,
        idField: "AddressId",
        emptyText: "No addresses added yet",
        columns: [
            { key: "AddressType", label: "Type" },
            { key: "Address1", label: "Address" },
            { key: "City", label: "City" },
            { key: "State", label: "State" },
            { key: "Pincode", label: "Pincode" }
        ],
        fields: [
            { name: "AddressType", label: "Address Type", type: "select", options: ADDRESS_TYPE_OPTIONS, required: true },
            { name: "Address1", label: "Address Line 1", type: "text", required: true, span: 2 },
            { name: "Address2", label: "Address Line 2", type: "text", span: 2 },
            { name: "City", label: "City", type: "text", required: true },
            { name: "State", label: "State", type: "text", required: true },
            { name: "Country", label: "Country", type: "text", required: true },
            { name: "Pincode", label: "Pincode", type: "text" }
        ]
    },

    bank: {
        label: "Bank Details",
        icon: Landmark,
        idField: "BankId",
        emptyText: "No bank accounts added yet",
        columns: [
            { key: "BankName", label: "Bank" },
            { key: "AccountHolder", label: "Account Holder" },
            { key: "AccountNumber", label: "Account No." },
            { key: "IFSC", label: "IFSC" }
        ],
        fields: [
            { name: "BankName", label: "Bank Name", type: "text", required: true },
            { name: "BranchName", label: "Branch Name", type: "text" },
            { name: "AccountHolder", label: "Account Holder Name", type: "text", required: true, span: 2 },
            { name: "AccountNumber", label: "Account Number", type: "text", required: true },
            { name: "IFSC", label: "IFSC Code", type: "text", required: true },
            { name: "UPI", label: "UPI ID", type: "text" }
        ]
    },

    emergency: {
        label: "Emergency Contact",
        icon: HeartPulse,
        idField: "EmergencyContactId",
        emptyText: "No emergency contacts added yet",
        columns: [
            { key: "ContactName", label: "Name" },
            { key: "Relationship", label: "Relationship" },
            { key: "Mobile", label: "Mobile" },
            { key: "Email", label: "Email" }
        ],
        fields: [
            { name: "ContactName", label: "Contact Name", type: "text", required: true },
            { name: "Relationship", label: "Relationship", type: "text", required: true },
            { name: "Mobile", label: "Mobile", type: "text", required: true },
            { name: "Email", label: "Email", type: "text" }
        ]
    },

    education: {
        label: "Education",
        icon: GraduationCap,
        idField: "EducationId",
        emptyText: "No education records added yet",
        columns: [
            { key: "Qualification", label: "Qualification" },
            { key: "Institute", label: "Institute" },
            { key: "PassingYear", label: "Year" },
            { key: "Percentage", label: "%" }
        ],
        fields: [
            { name: "Qualification", label: "Qualification", type: "text", required: true },
            { name: "Institute", label: "Institute", type: "text", required: true },
            { name: "University", label: "University / Board", type: "text" },
            { name: "PassingYear", label: "Passing Year", type: "number", min: 1950, max: 2100 },
            { name: "Percentage", label: "Percentage / CGPA", type: "number", step: "0.01", min: 0, max: 100 }
        ]
    },

    experience: {
        label: "Experience",
        icon: Briefcase,
        idField: "ExperienceId",
        emptyText: "No prior experience added yet",
        columns: [
            { key: "CompanyName", label: "Company" },
            { key: "Designation", label: "Designation" },
            { key: "FromDate", label: "From" },
            { key: "ToDate", label: "To" },
            { key: "CTC", label: "CTC" }
        ],
        fields: [
            { name: "CompanyName", label: "Company Name", type: "text", required: true, span: 2 },
            { name: "Designation", label: "Designation", type: "text", required: true },
            { name: "FromDate", label: "From Date", type: "date", required: true },
            { name: "ToDate", label: "To Date", type: "date" },
            { name: "CTC", label: "Last Drawn CTC (Annual)", type: "number", step: "0.01", min: 0 }
        ]
    },

    document: {
        label: "Documents",
        icon: FileText,
        idField: "DocumentId",
        emptyText: "No documents uploaded yet",
        columns: [
            { key: "DocumentType", label: "Type" },
            { key: "DocumentNumber", label: "Number" },
            { key: "ExpiryDate", label: "Expiry" }
        ],
        fields: [
            { name: "DocumentType", label: "Document Type", type: "select", options: DOCUMENT_TYPE_OPTIONS, required: true },
            { name: "DocumentNumber", label: "Document Number", type: "text", required: true },
            { name: "FilePath", label: "File Path / URL", type: "text", span: 2 },
            { name: "ExpiryDate", label: "Expiry Date", type: "date" }
        ]
    },

    asset: {
        label: "Assets",
        icon: Laptop,
        idField: "AssetId",
        emptyText: "No assets assigned yet",
        columns: [
            { key: "AssetName", label: "Asset" },
            { key: "AssetCode", label: "Code" },
            { key: "AssignedDate", label: "Assigned" },
            { key: "Status", label: "Status" }
        ],
        fields: [
            { name: "AssetName", label: "Asset Name", type: "text", required: true },
            { name: "AssetCode", label: "Asset Code", type: "text", required: true },
            { name: "AssignedDate", label: "Assigned Date", type: "date", required: true },
            { name: "ReturnDate", label: "Return Date", type: "date" },
            { name: "Status", label: "Status", type: "select", options: ASSET_STATUS_OPTIONS, required: true }
        ]
    }
};

const TAB_ORDER = ["personal", "address", "bank", "emergency", "education", "experience", "document", "asset"];

/* ------------------------------------------------------------------ */
/* Small shared UI pieces                                              */
/* ------------------------------------------------------------------ */

function Toast({ type, message, onClose }) {
    if (!message) return null;
    return (
        <div className={`toast ${type}`}>
            {type === "success" ? <Check size={15} /> : <AlertCircle size={15} />}
            <span>{message}</span>
            <button onClick={onClose}>
                <X size={12} />
            </button>
        </div>
    );
}

function FieldInput({ field, value, onChange, error }) {
    const commonProps = {
        value: value ?? "",
        onChange: (e) =>
            onChange(field.name, e.target.type === "checkbox" ? e.target.checked : e.target.value),
        className: error ? "error-input" : ""
    };

    return (
        <div className="field" style={field.span === 2 ? { gridColumn: "span 2" } : undefined}>
            <label>
                {field.label}
                {field.required && <span style={{ color: "#c0392b" }}> *</span>}
            </label>

            {field.type === "select" ? (
                <select {...commonProps}>
                    <option value="">Select {field.label}</option>
                    {field.options.map((o) => (
                        <option key={o} value={o}>
                            {o}
                        </option>
                    ))}
                </select>
            ) : (
                <input
                    type={field.type}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    {...commonProps}
                />
            )}

            {error && <small className="error-text">{error}</small>}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Generic repeatable sub-record manager                               */
/* (drives Address / Bank / Emergency / Education / Experience /       */
/*  Document / Asset — anything keyed off EmployeeId)                  */
/* ------------------------------------------------------------------ */

function RepeatableSection({ sectionKey, employeeId, api, onToast }) {
    const def = SECTION_DEFS[sectionKey];
    const Icon = def.icon;

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState({});
    const [errors, setErrors] = useState({});
    const [editingId, setEditingId] = useState(null);

    const load = useCallback(async () => {
        if (!employeeId || !api.list) return;
        setLoading(true);
        const res = await api.list(employeeId);
        if (res?.success) {
            setItems(res.data?.items || res.data || []);
        }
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
            next[f.name] = item[f.name] ?? item[f.name.charAt(0).toLowerCase() + f.name.slice(1)] ?? "";
        });
        setForm(next);
        setErrors({});
        setEditingId(item[def.idField] ?? item[def.idField.charAt(0).toLowerCase() + def.idField.slice(1)]);
        setFormOpen(true);
    };

    const cancel = () => {
        setFormOpen(false);
        setForm({});
        setErrors({});
        setEditingId(null);
    };

    const change = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

    const validate = () => {
        const next = {};
        def.fields.forEach((f) => {
            if (f.required && (form[f.name] === undefined || form[f.name] === "")) {
                next[f.name] = `${f.label} is required`;
            }
        });
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const save = async (e) => {
        e.preventDefault();
        if (!validate()) return;

        setSaving(true);

        const payload = {
            [def.idField]: editingId,
            EmployeeId: employeeId,
            ...form
        };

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
        const id = item[def.idField] ?? item[def.idField.charAt(0).toLowerCase() + def.idField.slice(1)];
        if (!window.confirm(`Remove this ${def.label.toLowerCase()} entry?`)) return;

        const result = await api.remove(id, employeeId);

        if (result?.success) {
            onToast({ type: "success", message: `${def.label} removed` });
            load();
        } else {
            onToast({ type: "error", message: result?.message || `Could not remove ${def.label.toLowerCase()}` });
        }
    };

    if (!employeeId) {
        return (
            <div style={{ padding: "32px 4px", textAlign: "center", fontSize: 13, color: "#888" }}>
                Save the employee's personal details first to add {def.label.toLowerCase()}.
            </div>
        );
    }

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                    <Icon size={16} />
                    {def.label}
                </div>

                {!formOpen && (
                    <button type="button" className="tenant-btn" onClick={openAdd}>
                        <Plus size={14} />
                        Add {def.label}
                    </button>
                )}
            </div>

            {formOpen && (
                <form onSubmit={save} className="sub-form" style={{ marginBottom: 16, padding: 16, border: "1px solid #eee", borderRadius: 10 }}>
                    <div className="fields" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        {def.fields.map((f) => (
                            <FieldInput key={f.name} field={f} value={form[f.name]} onChange={change} error={errors[f.name]} />
                        ))}
                    </div>

                    <div className="form-actions" style={{ marginTop: 14 }}>
                        <button type="button" className="cancel-btn" onClick={cancel}>
                            <X size={15} />
                            Cancel
                        </button>
                        <button type="submit" className="save-btn" disabled={saving}>
                            {saving ? <Loader2 className="spin" /> : <Sparkles />}
                            {editingId ? "Update" : "Save"}
                        </button>
                    </div>
                </form>
            )}

            <table>
                <thead>
                    <tr>
                        {def.columns.map((c) => (
                            <th key={c.key}>{c.label}</th>
                        ))}
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((item, idx) => (
                        <tr key={item[def.idField] ?? idx}>
                            {def.columns.map((c) => (
                                <td key={c.key}>{item[c.key] ?? item[c.key.charAt(0).toLowerCase() + c.key.slice(1)] ?? "-"}</td>
                            ))}
                            <td style={{ display: "flex", gap: 8 }}>
                                <button className="edit" type="button" onClick={() => openEdit(item)}>
                                    <Edit3 size={14} />
                                    Edit
                                </button>
                                <button
                                    className="cancel-btn"
                                    type="button"
                                    onClick={() => remove(item)}
                                    style={{ padding: "6px 10px" }}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {loading && (
                <div style={{ padding: "12px 4px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#666" }}>
                    <Loader2 className="spin" size={16} />
                    Loading {def.label.toLowerCase()}...
                </div>
            )}

            {!loading && items.length === 0 && !formOpen && (
                <div style={{ padding: "24px 4px", textAlign: "center", fontSize: 13, color: "#888" }}>{def.emptyText}</div>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Main page                                                           */
/* ------------------------------------------------------------------ */

export default function EmployeeMaster() {
    const auth = useAuth();

    const {
        getEmployees,
        createEmployee,
        updateEmployee,

        getEmployeeAddresses,
        createEmployeeAddress,
        updateEmployeeAddress,
        deleteEmployeeAddress,

        getEmployeeBankDetails,
        createEmployeeBankDetail,
        updateEmployeeBankDetail,
        deleteEmployeeBankDetail,

        getEmployeeEmergencyContacts,
        createEmployeeEmergencyContact,
        updateEmployeeEmergencyContact,
        deleteEmployeeEmergencyContact,

        getEmployeeEducation,
        createEmployeeEducation,
        updateEmployeeEducation,
        deleteEmployeeEducation,

        getEmployeeExperience,
        createEmployeeExperience,
        updateEmployeeExperience,
        deleteEmployeeExperience,

        getEmployeeDocuments,
        createEmployeeDocument,
        updateEmployeeDocument,
        deleteEmployeeDocument,

        getEmployeeAssets,
        createEmployeeAsset,
        updateEmployeeAsset,
        deleteEmployeeAsset
    } = auth;

    const sectionApis = {
        address: { list: getEmployeeAddresses, create: createEmployeeAddress, update: updateEmployeeAddress, remove: deleteEmployeeAddress },
        bank: { list: getEmployeeBankDetails, create: createEmployeeBankDetail, update: updateEmployeeBankDetail, remove: deleteEmployeeBankDetail },
        emergency: { list: getEmployeeEmergencyContacts, create: createEmployeeEmergencyContact, update: updateEmployeeEmergencyContact, remove: deleteEmployeeEmergencyContact },
        education: { list: getEmployeeEducation, create: createEmployeeEducation, update: updateEmployeeEducation, remove: deleteEmployeeEducation },
        experience: { list: getEmployeeExperience, create: createEmployeeExperience, update: updateEmployeeExperience, remove: deleteEmployeeExperience },
        document: { list: getEmployeeDocuments, create: createEmployeeDocument, update: updateEmployeeDocument, remove: deleteEmployeeDocument },
        asset: { list: getEmployeeAssets, create: createEmployeeAsset, update: updateEmployeeAsset, remove: deleteEmployeeAsset }
    };

    const [employees, setEmployees] = useState([]);
    const [mode, setMode] = useState("list");
    const [activeTab, setActiveTab] = useState("personal");

    const [form, setForm] = useState(INITIAL_EMPLOYEE_FORM);
    const [errors, setErrors] = useState({});

    const [loading, setLoading] = useState(false);
    const [listLoading, setListLoading] = useState(false);
    const [toast, setToast] = useState(null);

    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize] = useState(10);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    useEffect(() => {
        loadEmployees(page);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page]);

    const loadEmployees = async (pageToLoad = page) => {
        setListLoading(true);
        const res = await getEmployees({ page: pageToLoad, pageSize, search });

        if (res?.success) {
            const payload = res.data;
            if (Array.isArray(payload)) {
                setEmployees(payload);
                setTotalCount(payload.length);
                setTotalPages(1);
            } else {
                setEmployees(payload?.items || payload?.data || []);
                setTotalCount(payload?.totalCount ?? 0);
                setTotalPages(payload?.totalPages ?? Math.max(1, Math.ceil((payload?.totalCount ?? 0) / pageSize)));
            }
        } else if (res?.message) {
            setToast({ type: "error", message: res.message });
        }
        setListLoading(false);
    };

    const runSearch = (e) => {
        e.preventDefault();
        setPage(1);
        loadEmployees(1);
    };

    const change = (field) => (e) => {
        const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const openAdd = () => {
        setForm(INITIAL_EMPLOYEE_FORM);
        setErrors({});
        setActiveTab("personal");
        setMode("form");
    };

    const openEdit = (item) => {
        setForm({
            EmployeeId: item.employeeId,
            EmployeeCode: item.employeeCode || "",
            FirstName: item.firstName || "",
            MiddleName: item.middleName || "",
            LastName: item.lastName || "",
            Gender: item.gender || "Male",
            DOB: item.dob ? item.dob.substring(0, 10) : "",

            Mobile: item.mobile || "",
            OfficialEmail: item.officialEmail || "",
            PersonalEmail: item.personalEmail || "",

            BranchId: item.branchId ?? "",
            DepartmentId: item.departmentId ?? "",
            DesignationId: item.designationId ?? "",
            CategoryId: item.categoryId ?? "",
            EmploymentTypeId: item.employmentTypeId ?? "",
            ShiftId: item.shiftId ?? "",
            AttendanceRuleId: item.attendanceRuleId ?? "",
            ReportingManagerId: item.reportingManagerId ?? "",

            JoiningDate: item.joiningDate ? item.joiningDate.substring(0, 10) : "",
            ConfirmationDate: item.confirmationDate ? item.confirmationDate.substring(0, 10) : "",
            Status: item.status || "Active",
            PhotoPath: item.photoPath || "",

            IsActive: item.isActive
        });
        setErrors({});
        setActiveTab("personal");
        setMode("form");
    };

    const cancelForm = () => {
        setForm(INITIAL_EMPLOYEE_FORM);
        setMode("list");
    };

    const validate = () => {
        const next = {};
        if (!form.EmployeeCode.trim()) next.EmployeeCode = "Employee code is required";
        if (!form.FirstName.trim()) next.FirstName = "First name is required";
        if (!form.LastName.trim()) next.LastName = "Last name is required";
        if (!form.Mobile.trim()) next.Mobile = "Mobile number is required";
        if (!form.JoiningDate) next.JoiningDate = "Joining date is required";
        if (form.OfficialEmail && !/^\S+@\S+\.\S+$/.test(form.OfficialEmail)) next.OfficialEmail = "Enter a valid email";
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    /**
     * Pull the newly-created employee id out of the CreateEmployee response,
     * regardless of the exact shape the backend returns it in. Handles:
     *   - a raw id:            result.data === 5  (or "5", or a GUID string)
     *   - camelCase object:    result.data === { employeeId: 5, ... }
     *   - PascalCase object:   result.data === { EmployeeId: 5, ... }
     *   - generic id field:    result.data === { id: 5 } / { Id: 5 }
     *   - nested payload:      result.data === { data: { employeeId: 5 } }
     */
    const extractNewEmployeeId = (data) => {
        if (data === null || data === undefined) return null;

        if (typeof data === "number" || typeof data === "string") {
            return data;
        }

        if (typeof data === "object") {
            const direct =
                data.employeeId ?? data.EmployeeId ?? data.id ?? data.Id ?? null;
            if (direct !== null && direct !== undefined) return direct;

            if (data.data && typeof data.data === "object") {
                return extractNewEmployeeId(data.data);
            }
        }

        return null;
    };

    const savePersonal = async (e) => {
        e.preventDefault();
        if (!validate()) return;

        setLoading(true);

        const payload = {
            EmployeeId: form.EmployeeId,
            employeeCode: form.EmployeeCode,
            firstName: form.FirstName,
            middleName: form.MiddleName,
            lastName: form.LastName,
            gender: form.Gender,
            dob: form.DOB || null,

            mobile: form.Mobile,
            officialEmail: form.OfficialEmail,
            personalEmail: form.PersonalEmail,

            branchId: form.BranchId || null,
            departmentId: form.DepartmentId || null,
            designationId: form.DesignationId || null,
            categoryId: form.CategoryId || null,
            employmentTypeId: form.EmploymentTypeId || null,
            shiftId: form.ShiftId || null,
            attendanceRuleId: form.AttendanceRuleId || null,
            reportingManagerId: form.ReportingManagerId || null,

            joiningDate: form.JoiningDate,
            confirmationDate: form.ConfirmationDate || null,
            status: form.Status,
            photoPath: form.PhotoPath,

            isActive: form.IsActive
        };

        const result = form.EmployeeId ? await updateEmployee(payload) : await createEmployee(payload);

        setLoading(false);

        if (result?.success) {
            setToast({
                type: "success",
                message: form.EmployeeId ? "Employee updated successfully" : "Employee created successfully"
            });

            // Debug aid: uncomment while diagnosing backend response shape.
            // console.log("CreateEmployee raw response:", result.data);

            const newId = !form.EmployeeId ? extractNewEmployeeId(result.data) : null;

            if (newId) {
                // Stay on the form so address/bank/etc. can be added right away
                setForm((prev) => ({ ...prev, EmployeeId: newId }));
                setActiveTab("address");
            } else if (!form.EmployeeId) {
                // Created OK, but we couldn't determine the new id from the
                // response shape — surface this instead of failing silently,
                // since every sub-tab (address/bank/etc.) depends on it.
                setToast({
                    type: "error",
                    message: "Employee created, but no employee id was returned by the server. Sub-record tabs will not work until this is fixed."
                });
                setMode("list");
                loadEmployees(page);
            } else {
                setMode("list");
                loadEmployees(page);
            }
        } else {
            setToast({ type: "error", message: result?.message || "Could not save employee" });
        }
    };

    const fullName = (item) => [item.firstName, item.middleName, item.lastName].filter(Boolean).join(" ");

    return (
        <div>
            {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

            <div className="tenant-header">
                <div>
                    <div className="tenant-eyebrow">
                        <Sparkles size={12} />
                        Employees
                    </div>

                    <h1>
                        Manage <span>Employee Records</span>
                    </h1>

                    <p>Personal details, address, bank, education, experience, documents and assets in one place</p>
                </div>

                <button className="tenant-btn" onClick={openAdd}>
                    <Plus size={15} />
                    Add Employee
                </button>
            </div>

            {mode === "list" ? (
                <div className="tenant-card">
                    <form onSubmit={runSearch} style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by name, code, email or mobile"
                            style={{ flex: 1 }}
                        />
                        <button type="submit" className="tenant-btn">
                            <Search size={14} />
                            Search
                        </button>
                    </form>

                    <table>
                        <thead>
                            <tr>
                                <th>Employee</th>
                                <th>Contact</th>
                                <th>Joining Date</th>
                                <th>Status</th>
                                <th>Active</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {employees.map((e) => (
                                <tr key={e.employeeId}>
                                    <td>
                                        <strong>{fullName(e)}</strong>
                                        <br />
                                        <small>{e.employeeCode}</small>
                                    </td>
                                    <td>
                                        {e.mobile}
                                        <br />
                                        <small>{e.officialEmail}</small>
                                    </td>
                                    <td>{e.joiningDate ? e.joiningDate.substring(0, 10) : "-"}</td>
                                    <td>
                                        <span className="plan">{e.status}</span>
                                    </td>
                                    <td>
                                        <span className={e.isActive ? "active" : "inactive"}>{e.isActive ? "Active" : "Inactive"}</span>
                                    </td>
                                    <td>
                                        <button className="edit" onClick={() => openEdit(e)}>
                                            <Edit3 size={14} />
                                            Edit
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {listLoading && (
                        <div style={{ padding: "12px 4px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#666" }}>
                            <Loader2 className="spin" size={16} />
                            Loading employees...
                        </div>
                    )}

                    {!listLoading && employees.length === 0 && (
                        <div style={{ padding: "24px 4px", textAlign: "center", fontSize: 13, color: "#888" }}>No employees found</div>
                    )}

                    <div
                        className="pagination"
                        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 16, paddingTop: 12, borderTop: "1px solid #eee" }}
                    >
                        <span style={{ fontSize: 13, color: "#666" }}>
                            Page {page} of {totalPages}
                            {totalCount > 0 && ` · ${totalCount} employees`}
                        </span>

                        <div style={{ display: "flex", gap: 8 }}>
                            <button
                                type="button"
                                className="tenant-btn"
                                disabled={page <= 1 || listLoading}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                style={{ opacity: page <= 1 || listLoading ? 0.5 : 1 }}
                            >
                                <ChevronLeft size={15} />
                                Prev
                            </button>

                            <button
                                type="button"
                                className="tenant-btn"
                                disabled={page >= totalPages || listLoading}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                style={{ opacity: page >= totalPages || listLoading ? 0.5 : 1 }}
                            >
                                Next
                                <ChevronRight size={15} />
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="tenant-form-card">
                    <h2>{form.EmployeeId ? `Edit ${fullName({ firstName: form.FirstName, middleName: form.MiddleName, lastName: form.LastName }) || "Employee"}` : "Create Employee"}</h2>

                    <div
                        className="tabs"
                        style={{ display: "flex", gap: 4, flexWrap: "wrap", borderBottom: "1px solid #eee", marginBottom: 20, paddingBottom: 4 }}
                    >
                        {TAB_ORDER.map((key) => {
                            const isPersonal = key === "personal";
                            const def = isPersonal ? { label: "Personal Details", icon: User } : SECTION_DEFS[key];
                            const TabIcon = def.icon;
                            const active = activeTab === key;
                            const disabled = !isPersonal && !form.EmployeeId;

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => setActiveTab(key)}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "8px 12px",
                                        borderRadius: 8,
                                        border: "none",
                                        background: active ? "#111" : "transparent",
                                        color: active ? "#fff" : disabled ? "#bbb" : "#333",
                                        fontSize: 13,
                                        cursor: disabled ? "not-allowed" : "pointer"
                                    }}
                                >
                                    <TabIcon size={14} />
                                    {def.label}
                                </button>
                            );
                        })}
                    </div>

                    {activeTab === "personal" ? (
                        <form onSubmit={savePersonal}>
                            <div className="fields" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                                <div className="field">
                                    <label>Employee Code *</label>
                                    <input value={form.EmployeeCode} onChange={change("EmployeeCode")} className={errors.EmployeeCode ? "error-input" : ""} />
                                    {errors.EmployeeCode && <small className="error-text">{errors.EmployeeCode}</small>}
                                </div>

                                <div className="field">
                                    <label>Gender</label>
                                    <select value={form.Gender} onChange={change("Gender")}>
                                        {GENDER_OPTIONS.map((g) => (
                                            <option key={g} value={g}>
                                                {g}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="field">
                                    <label>First Name *</label>
                                    <input value={form.FirstName} onChange={change("FirstName")} className={errors.FirstName ? "error-input" : ""} />
                                    {errors.FirstName && <small className="error-text">{errors.FirstName}</small>}
                                </div>

                                <div className="field">
                                    <label>Middle Name</label>
                                    <input value={form.MiddleName} onChange={change("MiddleName")} />
                                </div>

                                <div className="field">
                                    <label>Last Name *</label>
                                    <input value={form.LastName} onChange={change("LastName")} className={errors.LastName ? "error-input" : ""} />
                                    {errors.LastName && <small className="error-text">{errors.LastName}</small>}
                                </div>

                                <div className="field">
                                    <label>Date of Birth</label>
                                    <input type="date" value={form.DOB} onChange={change("DOB")} />
                                </div>

                                <div className="field">
                                    <label>Mobile *</label>
                                    <input value={form.Mobile} onChange={change("Mobile")} className={errors.Mobile ? "error-input" : ""} />
                                    {errors.Mobile && <small className="error-text">{errors.Mobile}</small>}
                                </div>

                                <div className="field">
                                    <label>Official Email</label>
                                    <input value={form.OfficialEmail} onChange={change("OfficialEmail")} className={errors.OfficialEmail ? "error-input" : ""} />
                                    {errors.OfficialEmail && <small className="error-text">{errors.OfficialEmail}</small>}
                                </div>

                                <div className="field">
                                    <label>Personal Email</label>
                                    <input value={form.PersonalEmail} onChange={change("PersonalEmail")} />
                                </div>

                                <div className="field">
                                    <label>Status</label>
                                    <select value={form.Status} onChange={change("Status")}>
                                        {STATUS_OPTIONS.map((s) => (
                                            <option key={s} value={s}>
                                                {s}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="field">
                                    <label>Joining Date *</label>
                                    <input type="date" value={form.JoiningDate} onChange={change("JoiningDate")} className={errors.JoiningDate ? "error-input" : ""} />
                                    {errors.JoiningDate && <small className="error-text">{errors.JoiningDate}</small>}
                                </div>

                                <div className="field">
                                    <label>Confirmation Date</label>
                                    <input type="date" value={form.ConfirmationDate} onChange={change("ConfirmationDate")} />
                                </div>

                                <div className="field">
                                    <label>Branch ID</label>
                                    <input value={form.BranchId} onChange={change("BranchId")} />
                                </div>

                                <div className="field">
                                    <label>Department ID</label>
                                    <input value={form.DepartmentId} onChange={change("DepartmentId")} />
                                </div>

                                <div className="field">
                                    <label>Designation ID</label>
                                    <input value={form.DesignationId} onChange={change("DesignationId")} />
                                </div>

                                <div className="field">
                                    <label>Category ID</label>
                                    <input value={form.CategoryId} onChange={change("CategoryId")} />
                                </div>

                                <div className="field">
                                    <label>Employment Type ID</label>
                                    <input value={form.EmploymentTypeId} onChange={change("EmploymentTypeId")} />
                                </div>

                                <div className="field">
                                    <label>Shift ID</label>
                                    <input value={form.ShiftId} onChange={change("ShiftId")} />
                                </div>

                                <div className="field">
                                    <label>Attendance Rule ID</label>
                                    <input value={form.AttendanceRuleId} onChange={change("AttendanceRuleId")} />
                                </div>

                                <div className="field">
                                    <label>Reporting Manager ID</label>
                                    <input value={form.ReportingManagerId} onChange={change("ReportingManagerId")} />
                                </div>

                                <div className="field" style={{ gridColumn: "span 2" }}>
                                    <label>Photo Path / URL</label>
                                    <input value={form.PhotoPath} onChange={change("PhotoPath")} />
                                </div>
                            </div>

                            <div className="switch">
                                <label>
                                    <input type="checkbox" checked={form.IsActive} onChange={change("IsActive")} />
                                    Active
                                </label>
                            </div>

                            <div className="form-actions">
                                <button type="button" className="cancel-btn" onClick={cancelForm}>
                                    <X size={15} />
                                    Cancel
                                </button>
                                <button type="submit" className="save-btn" disabled={loading}>
                                    {loading ? <Loader2 className="spin" /> : <Sparkles />}
                                    {form.EmployeeId ? "Update & Continue" : "Save & Continue"}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <RepeatableSection
                            sectionKey={activeTab}
                            employeeId={form.EmployeeId}
                            api={sectionApis[activeTab]}
                            onToast={setToast}
                        />
                    )}

                    {form.EmployeeId && activeTab !== "personal" && (
                        <div className="form-actions" style={{ marginTop: 20, borderTop: "1px solid #eee", paddingTop: 16 }}>
                            <button
                                type="button"
                                className="save-btn"
                                onClick={() => {
                                    setMode("list");
                                    loadEmployees(page);
                                }}
                            >
                                <Check size={15} />
                                Done
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
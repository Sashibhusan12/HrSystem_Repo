import {
    MapPin, Landmark, HeartPulse, GraduationCap, Briefcase, FileText, Laptop
} from "lucide-react";
import {
    ADDRESS_TYPE_OPTIONS, DOCUMENT_TYPE_OPTIONS, ASSET_STATUS_OPTIONS,
    COUNTRY_OPTIONS, STATES_BY_COUNTRY, CITIES_BY_STATE
} from "./options";

/* One entry per child table: columns for the list, fields for the form.
   maxLength values mirror the column sizes of the HR_EMPLOYEE_* tables. */

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const dateOrder = (from, to, toKey, message) => (from && to && to < from ? { [toKey]: message } : {});

export const SECTION_DEFS = {
    address: {
        label: "Address",
        icon: MapPin,
        idField: "AddressId",
        emptyText: "No addresses added yet",
        columns: [
            { key: "AddressType", label: "Type" },
            { key: "Address1", label: "Address" },
            { key: "Country", label: "Country" },
            { key: "State", label: "State" },
            { key: "City", label: "City" },
            { key: "Pincode", label: "Pincode" }
        ],
        fields: [
            { name: "AddressType", label: "Address Type", type: "select", options: ADDRESS_TYPE_OPTIONS, required: true },
            { name: "Address1", label: "Address Line 1", type: "text", maxLength: 200, required: true, span: 2 },
            { name: "Address2", label: "Address Line 2", type: "text", maxLength: 200, span: 2 },
            { name: "Country", label: "Country", type: "select", options: COUNTRY_OPTIONS, required: true, resetOn: ["State", "City"] },
            {
                name: "State", label: "State", type: "select",
                optionsFn: (form) => STATES_BY_COUNTRY[form.Country] || [],
                disabledIf: (form) => !form.Country,
                disabledPlaceholder: "Select country first",
                required: true, resetOn: ["City"]
            },
            {
                name: "City", label: "City", type: "select",
                optionsFn: (form) => CITIES_BY_STATE[form.State] || [],
                disabledIf: (form) => !form.State,
                disabledPlaceholder: "Select state first",
                required: true
            },
            { name: "Pincode", label: "Pincode", type: "text", maxLength: 20 }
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
        validate: (f) => (f.IFSC && !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(f.IFSC) ? { IFSC: "Enter a valid 11-character IFSC (e.g. SBIN0001234)" } : {}),
        fields: [
            { name: "BankName", label: "Bank Name", type: "text", maxLength: 150, required: true },
            { name: "BranchName", label: "Branch Name", type: "text", maxLength: 150 },
            { name: "AccountHolder", label: "Account Holder Name", type: "text", maxLength: 150, required: true, span: 2 },
            { name: "AccountNumber", label: "Account Number", type: "text", maxLength: 50, required: true },
            { name: "IFSC", label: "IFSC Code", type: "text", maxLength: 20, required: true },
            { name: "UPI", label: "UPI ID", type: "text", maxLength: 100 }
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
        validate: (f) => ({
            ...(f.Email && !EMAIL_RE.test(f.Email) ? { Email: "Enter a valid email" } : {}),
            ...(f.Mobile && !/^[0-9+\-\s]{6,20}$/.test(f.Mobile) ? { Mobile: "Enter a valid phone number" } : {})
        }),
        fields: [
            { name: "ContactName", label: "Contact Name", type: "text", maxLength: 150, required: true },
            { name: "Relationship", label: "Relationship", type: "text", maxLength: 100, required: true },
            { name: "Mobile", label: "Mobile", type: "text", maxLength: 20, required: true },
            { name: "Email", label: "Email", type: "text", maxLength: 150 }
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
        validate: (f) => ({
            ...(f.PassingYear !== undefined && f.PassingYear !== "" && (f.PassingYear < 1950 || f.PassingYear > 2100) ? { PassingYear: "Enter a year between 1950 and 2100" } : {}),
            ...(f.Percentage !== undefined && f.Percentage !== "" && (Number(f.Percentage) < 0 || Number(f.Percentage) > 100) ? { Percentage: "Enter a value between 0 and 100" } : {})
        }),
        fields: [
            { name: "Qualification", label: "Qualification", type: "text", maxLength: 150, required: true },
            { name: "Institute", label: "Institute", type: "text", maxLength: 200, required: true },
            { name: "University", label: "University / Board", type: "text", maxLength: 200 },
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
        validate: (f) => ({
            ...dateOrder(f.FromDate, f.ToDate, "ToDate", "To date cannot be before from date"),
            ...(f.CTC !== undefined && f.CTC !== "" && Number(f.CTC) < 0 ? { CTC: "CTC cannot be negative" } : {})
        }),
        fields: [
            { name: "CompanyName", label: "Company Name", type: "text", maxLength: 200, required: true, span: 2 },
            { name: "Designation", label: "Designation", type: "text", maxLength: 150, required: true },
            { name: "FromDate", label: "From Date", type: "date", required: true },
            { name: "ToDate", label: "To Date", type: "date" },
            { name: "CTC", label: "Last Drawn CTC (Annual)", type: "number", step: "0.01", min: 0 }
        ]
    },
    document: {
        label: "Documents",
        icon: FileText,
        idField: "DocumentId",
        emptyText: "No documents recorded yet",
        columns: [
            { key: "DocumentType", label: "Type" },
            { key: "DocumentNumber", label: "Number" },
            { key: "ExpiryDate", label: "Expiry" },
            { key: "FilePath", label: "File reference" }
        ],
        fields: [
            { name: "DocumentType", label: "Document Type", type: "select", options: DOCUMENT_TYPE_OPTIONS, required: true },
            { name: "DocumentNumber", label: "Document Number", type: "text", required: true, maxLength: 100 },
            { name: "ExpiryDate", label: "Expiry Date", type: "date" },
            {
                name: "FilePath", label: "File reference", type: "text", maxLength: 500,
                placeholder: "Path or link to the stored copy (file upload is not supported yet)"
            }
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
        validate: (f) => dateOrder(f.AssignedDate, f.ReturnDate, "ReturnDate", "Return date cannot be before assigned date"),
        fields: [
            { name: "AssetName", label: "Asset Name", type: "text", maxLength: 150, required: true },
            { name: "AssetCode", label: "Asset Code", type: "text", maxLength: 100, required: true },
            { name: "AssignedDate", label: "Assigned Date", type: "date", required: true },
            { name: "ReturnDate", label: "Return Date", type: "date" },
            { name: "Status", label: "Status", type: "select", options: ASSET_STATUS_OPTIONS, required: true }
        ]
    }
};

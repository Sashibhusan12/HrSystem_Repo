import { employeeApi, lookupsApi } from "../../../../services/hrmsApi";
import { errorMessage } from "../../../../services/http";
import { toPaged } from "../../../../services/paging";

/* Adapter: real HRMS API → the { success, data, message } shape this module uses.
   The EmployeeMaster endpoints answer some logical failures with HTTP 200 and
   { success: false, message }, so that case is treated as an error too. */

const call = async (fn, fallback) => {
    try {
        const data = await fn();
        if (data && typeof data === "object" && data.success === false) {
            return { success: false, message: data.message || fallback };
        }
        return { success: true, data };
    } catch (err) {
        return { success: false, message: errorMessage(err, fallback) };
    }
};

/* Date-only fields per section: API returns "2026-01-15T00:00:00", inputs need "2026-01-15". */
const DATE_FIELDS = ["FromDate", "ToDate", "AssignedDate", "ReturnDate", "ExpiryDate"];
const NUMBER_FIELDS = ["PassingYear", "Percentage", "CTC"];

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

const normaliseRecord = (item) => {
    const out = { ...item };
    DATE_FIELDS.forEach((f) => {
        const k = lowerFirst(f);
        if (typeof out[k] === "string") out[k] = out[k].substring(0, 10);
        if (typeof out[f] === "string") out[f] = out[f].substring(0, 10);
    });
    return out;
};

/* Empty strings → null; numeric strings → numbers; strip UI-only keys. */
const buildSubPayload = (payload) => {
    const out = {};
    Object.entries(payload).forEach(([k, v]) => {
        if (k.endsWith("Data")) return; // UI-only file previews
        if (v === "" || v === undefined) out[k] = null;
        else if (NUMBER_FIELDS.includes(k)) out[k] = Number(v);
        else out[k] = v;
    });
    return out;
};

const sectionApi = (sub, idField, label) => ({
    list: async (employeeId) => {
        const res = await call(() => sub.list(employeeId), `Could not load ${label}.`);
        if (res.success) {
            const rows = Array.isArray(res.data) ? res.data : res.data?.items || res.data?.data || [];
            res.data = rows.map(normaliseRecord);
        }
        return res;
    },
    create: (payload) => {
        const body = buildSubPayload(payload);
        delete body[idField]; // ids are identity columns
        return call(() => sub.create(body), `Could not add ${label}.`);
    },
    update: (payload) => call(() => sub.update(buildSubPayload(payload)), `Could not update ${label}.`),
    remove: (id) => call(() => sub.remove(id), `Could not remove ${label}.`)
});

export const realSectionApis = {
    address: sectionApi(employeeApi.address, "AddressId", "address"),
    bank: sectionApi(employeeApi.bank, "BankId", "bank details"),
    emergency: sectionApi(employeeApi.emergency, "EmergencyContactId", "emergency contact"),
    education: sectionApi(employeeApi.education, "EducationId", "education"),
    experience: sectionApi(employeeApi.experience, "ExperienceId", "experience"),
    document: sectionApi(employeeApi.documents, "DocumentId", "document"),
    asset: sectionApi(employeeApi.assets, "AssetId", "asset")
};

/* GetById may return the employee directly or wrapped. */
const unwrapEmployee = (data) => {
    if (!data || typeof data !== "object") return null;
    if (data.employeeId || data.EmployeeId) return data;
    return unwrapEmployee(data.data) || unwrapEmployee(data.employee) || null;
};

export const realEmployeeApi = {
    /* params: { pageNumber, pageSize (≤100), search, departmentId, branchId, status, joiningYear }
       → data: { data, pageNumber, pageSize, totalRecords, totalPages } */
    getEmployees: async (params = {}) => {
        const res = await call(() => employeeApi.search(params), "Could not load employees.");
        if (res.success) res.data = toPaged(res.data, { pageNumber: params.pageNumber, pageSize: params.pageSize });
        return res;
    },
    getEmployee: async (employeeId) => {
        const res = await call(() => employeeApi.getById(employeeId), "Could not load employee.");
        if (res.success) res.data = unwrapEmployee(res.data);
        return res;
    },
    suggestCode: () => call(() => employeeApi.suggestCode(), "Could not suggest an employee code."),
    createEmployee: (payload) => call(() => employeeApi.create(payload), "Could not create employee."),
    updateEmployee: (payload) => call(() => employeeApi.update(payload), "Could not update employee."),
    deleteEmployee: (employeeId) => call(() => employeeApi.remove(employeeId), "Could not delete employee."),
    createLogin: (payload) => call(() => employeeApi.createLogin(payload), "Could not create login."),
    changeLoginRole: (payload) => call(() => employeeApi.changeLoginRole(payload), "Could not change the login role.")
};

export const realLookupApi = {
    masters: () => call(() => lookupsApi.masters(), "Could not load master data."),
    employees: () => call(() => lookupsApi.employees(true), "Could not load employees.")
};

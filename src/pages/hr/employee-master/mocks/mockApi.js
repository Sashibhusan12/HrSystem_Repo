import { useMemo, useRef } from "react";
import { SECTION_DEFS } from "../constants/sectionDefs";

/* In-memory sample data. Swap useMockApi() for your real API hook later —
   the object it returns (getEmployees / createEmployee / updateEmployee plus
   the per-section functions named in SECTION_API_NAMES) is the contract. */

let mockEmployeeSeq = 100;
let mockSubRecordSeq = 1000;

const MOCK_EMPLOYEES = [
    {
        employeeId: 1, employeeCode: "EMP001", firstName: "Ravi", middleName: "", lastName: "Kumar",
        gender: "Male", dob: "1990-05-12", mobile: "9876543210", officialEmail: "ravi.kumar@company.com",
        personalEmail: "ravi.k90@gmail.com", branchId: "1", departmentId: "1", designationId: "2", categoryId: "1",
        employmentTypeId: "1", shiftId: "1", attendanceRuleId: "1", reportingManagerId: "",
        joiningDate: "2020-01-15", confirmationDate: "2020-07-15", status: "Active", photoPath: "", isActive: true
    },
    {
        employeeId: 2, employeeCode: "EMP002", firstName: "Priya", middleName: "S", lastName: "Nair",
        gender: "Female", dob: "1993-11-02", mobile: "9123456780", officialEmail: "priya.nair@company.com",
        personalEmail: "priya.nair93@gmail.com", branchId: "1", departmentId: "2", designationId: "3", categoryId: "1",
        employmentTypeId: "1", shiftId: "2", attendanceRuleId: "1", reportingManagerId: "1",
        joiningDate: "2021-03-01", confirmationDate: "", status: "Active", photoPath: "", isActive: true
    },
    {
        employeeId: 3, employeeCode: "EMP003", firstName: "Arjun", middleName: "", lastName: "Mehta",
        gender: "Male", dob: "1988-02-20", mobile: "9012345678", officialEmail: "arjun.mehta@company.com",
        personalEmail: "arjun.m88@gmail.com", branchId: "2", departmentId: "1", designationId: "4", categoryId: "2",
        employmentTypeId: "2", shiftId: "1", attendanceRuleId: "1", reportingManagerId: "1",
        joiningDate: "2019-06-10", confirmationDate: "2019-12-10", status: "On Leave", photoPath: "", isActive: true
    }
];

const MOCK_SUB_RECORDS = {
    address: {
        1: [{ AddressId: 1, AddressType: "Current", Address1: "12 MG Road", Address2: "Flat 4B", City: "Bengaluru", State: "Karnataka", Country: "India", Pincode: "560001" }],
        2: [],
        3: [{ AddressId: 2, AddressType: "Permanent", Address1: "45 Park Street", Address2: "", City: "Kolkata", State: "West Bengal", Country: "India", Pincode: "700016" }]
    },
    bank: {
        1: [{ BankId: 1, BankName: "HDFC Bank", BranchName: "MG Road", AccountHolder: "Ravi Kumar", AccountNumber: "50100123456789", IFSC: "HDFC0000123", UPI: "ravi.k@okhdfcbank" }],
        2: [], 3: []
    },
    emergency: {
        1: [{ EmergencyContactId: 1, ContactName: "Sunita Kumar", Relationship: "Spouse", Mobile: "9988776655", Email: "" }],
        2: [], 3: []
    },
    education: {
        1: [{ EducationId: 1, Qualification: "B.Tech", Institute: "NIT Trichy", University: "Anna University", PassingYear: 2012, Percentage: 78.4 }],
        2: [{ EducationId: 2, Qualification: "MBA", Institute: "IIM Kozhikode", University: "IIM Kozhikode", PassingYear: 2016, Percentage: 82 }],
        3: []
    },
    experience: {
        1: [{ ExperienceId: 1, CompanyName: "Infosys", Designation: "Software Engineer", FromDate: "2012-07-01", ToDate: "2019-12-31", CTC: 850000 }],
        2: [], 3: []
    },
    document: {
        1: [{ DocumentId: 1, DocumentType: "Aadhaar", DocumentNumber: "XXXX-XXXX-1234", FileName: "aadhaar_ravi_kumar.pdf", FileData: "" }],
        2: [], 3: []
    },
    asset: {
        1: [{ AssetId: 1, AssetName: "Laptop - Dell Latitude", AssetCode: "AST-1001", AssignedDate: "2020-01-16", ReturnDate: "", Status: "Assigned" }],
        2: [], 3: []
    }
};

/* Maps each section key to its function names on the api object. */
export const SECTION_API_NAMES = {
    address: { list: "getEmployeeAddresses", create: "createEmployeeAddress", update: "updateEmployeeAddress", remove: "deleteEmployeeAddress" },
    bank: { list: "getEmployeeBankDetails", create: "createEmployeeBankDetail", update: "updateEmployeeBankDetail", remove: "deleteEmployeeBankDetail" },
    emergency: { list: "getEmployeeEmergencyContacts", create: "createEmployeeEmergencyContact", update: "updateEmployeeEmergencyContact", remove: "deleteEmployeeEmergencyContact" },
    education: { list: "getEmployeeEducation", create: "createEmployeeEducation", update: "updateEmployeeEducation", remove: "deleteEmployeeEducation" },
    experience: { list: "getEmployeeExperience", create: "createEmployeeExperience", update: "updateEmployeeExperience", remove: "deleteEmployeeExperience" },
    document: { list: "getEmployeeDocuments", create: "createEmployeeDocument", update: "updateEmployeeDocument", remove: "deleteEmployeeDocument" },
    asset: { list: "getEmployeeAssets", create: "createEmployeeAsset", update: "updateEmployeeAsset", remove: "deleteEmployeeAsset" }
};

/* Turns the flat api object into { address: {list, create, update, remove}, ... } */
export function buildSectionApis(api) {
    return Object.fromEntries(
        Object.entries(SECTION_API_NAMES).map(([section, n]) => [
            section,
            { list: api[n.list], create: api[n.create], update: api[n.update], remove: api[n.remove] }
        ])
    );
}

const mockDelay = (ms = 260) => new Promise((resolve) => setTimeout(resolve, ms));

function cloneMockSubRecords() {
    const clone = {};
    Object.entries(MOCK_SUB_RECORDS).forEach(([section, byEmployee]) => {
        clone[section] = {};
        Object.entries(byEmployee).forEach(([empId, list]) => {
            clone[section][empId] = list.map((item) => ({ ...item }));
        });
    });
    return clone;
}

export function useMockApi() {
    const employeesRef = useRef(MOCK_EMPLOYEES.map((e) => ({ ...e })));
    const subRecordsRef = useRef(cloneMockSubRecords());

    // Stable identity across renders (child effects depend on it).
    return useMemo(() => {
        // Mirrors POST /EmployeeMaster/GetEmployees: { pageNumber, pageSize ≤ 100, search, departmentId, status, joiningYear }
        // → { data, pageNumber, pageSize, totalRecords, totalPages }. Legacy page/department/year params still accepted.
        const getEmployees = async ({
            pageNumber, page, pageSize: rawPageSize = 20, search = "", departmentId, department = "",
            status = "", joiningYear, year = "", employeeId = ""
        } = {}) => {
            await mockDelay();
            const pageSize = Math.min(Math.max(1, Number(rawPageSize) || 20), 100);
            const currentPage = Math.max(1, Number(pageNumber ?? page) || 1);
            department = departmentId ?? department;
            year = joiningYear ?? year;
            let items = employeesRef.current;
            if (search) {
                const q = search.toLowerCase();
                items = items.filter((e) =>
                    [e.firstName, e.lastName, e.employeeCode, e.officialEmail, e.mobile]
                        .filter(Boolean)
                        .some((v) => String(v).toLowerCase().includes(q))
                );
            }
            if (department) items = items.filter((e) => String(e.departmentId) === String(department));
            if (year) items = items.filter((e) => e.joiningDate && e.joiningDate.substring(0, 4) === String(year));
            if (status) items = items.filter((e) => String(e.status) === String(status));
            if (employeeId) items = items.filter((e) => String(e.employeeId) === String(employeeId));

            const totalRecords = items.length;
            const start = (currentPage - 1) * pageSize;
            return {
                success: true,
                data: {
                    data: items.slice(start, start + pageSize),
                    pageNumber: currentPage,
                    pageSize,
                    totalRecords,
                    totalPages: Math.max(1, Math.ceil(totalRecords / pageSize))
                }
            };
        };

        const createEmployee = async (payload) => {
            await mockDelay();
            const employeeId = ++mockEmployeeSeq;
            const maxNum = employeesRef.current.reduce((m, e) => Math.max(m, parseInt(String(e.employeeCode).replace(/\D/g, ""), 10) || 0), 0);
            const employeeCode = `EMP${String(maxNum + 1).padStart(3, "0")}`;
            const record = { ...payload, employeeId, employeeCode };
            delete record.EmployeeId;
            employeesRef.current = [record, ...employeesRef.current];
            Object.keys(subRecordsRef.current).forEach((section) => {
                subRecordsRef.current[section][employeeId] = [];
            });
            return { success: true, data: { employeeId, employeeCode } };
        };

        const updateEmployee = async (payload) => {
            await mockDelay();
            employeesRef.current = employeesRef.current.map((e) =>
                e.employeeId === payload.EmployeeId ? { ...e, ...payload, employeeId: payload.EmployeeId } : e
            );
            return { success: true, data: { employeeId: payload.EmployeeId } };
        };

        const makeSectionApi = (section) => {
            const idField = SECTION_DEFS[section].idField;
            const store = subRecordsRef.current[section];
            return {
                list: async (employeeId) => {
                    await mockDelay(180);
                    return { success: true, data: store[employeeId] || [] };
                },
                create: async (payload) => {
                    await mockDelay();
                    const record = { ...payload, [idField]: ++mockSubRecordSeq };
                    store[payload.EmployeeId] = [...(store[payload.EmployeeId] || []), record];
                    return { success: true, data: record };
                },
                update: async (payload) => {
                    await mockDelay();
                    store[payload.EmployeeId] = (store[payload.EmployeeId] || []).map((item) =>
                        item[idField] === payload[idField] ? { ...item, ...payload } : item
                    );
                    return { success: true, data: payload };
                },
                remove: async (id, employeeId) => {
                    await mockDelay();
                    store[employeeId] = (store[employeeId] || []).filter((item) => item[idField] !== id);
                    return { success: true };
                }
            };
        };

        const api = { getEmployees, createEmployee, updateEmployee };
        Object.entries(SECTION_API_NAMES).forEach(([section, names]) => {
            const s = makeSectionApi(section);
            api[names.list] = s.list;
            api[names.create] = s.create;
            api[names.update] = s.update;
            api[names.remove] = s.remove;
        });
        return api;
    }, []);
}

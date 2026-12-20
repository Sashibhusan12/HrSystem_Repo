import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { T, FONT_IMPORT } from "./constants/theme";
import { INITIAL_EMPLOYEE_FORM, TAB_ORDER } from "./constants/options";
import { realEmployeeApi, realSectionApis } from "./api/realApi";
import { toPaged } from "../../../services/paging";
import useMasters, { filterDepartments, filterDesignations, filterAttendanceRules, idInList } from "./hooks/useMasters";
import useToast from "./hooks/useToast";
import {
    fullName, buildFormFromEmployee, buildEmployeePayload, extractNewEmployeeId, validateEmployeeForm
} from "./utils/employee";
import Toast from "./components/ui/Toast";
import PageHeader from "./components/PageHeader";
import EmployeeList from "./components/list/EmployeeList";
import { DeleteEmployeeDialog, CreateLoginDialog, ChangeRoleDialog } from "./components/list/EmployeeDialogs";
import { LOGIN_ROLE_NAMES } from "./components/list/EmployeeTable";
import { useAiTools } from "../../ai/shared";
import ResumeReader from "../../ai/ResumeReader";
import EmployeeFormView from "./components/form/EmployeeFormView";

/* Employee Master — personnel file per employee, backed by api/EmployeeMaster.
   (mocks/mockApi.js is kept for offline demos but is no longer wired in.) */

const EMPTY_FILTERS = { search: "", year: "", departmentId: "", status: "" };
const PAGE_SIZE = 10;
const LAST_STEP = TAB_ORDER.length - 1;

export default function EmployeeMaster() {
    const api = realEmployeeApi;
    const navigate = useNavigate();
    const [toast, setToast] = useToast();
    const showError = useCallback((message) => message && setToast({ type: "error", message }), [setToast]);
    const { masters, employees: activeEmployees, loading: mastersLoading, reloadEmployees } = useMasters(showError);

    /* ---------- list state ---------- */
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [listLoading, setListLoading] = useState(false);
    const [deleting, setDeleting] = useState(null);
    const [loginFor, setLoginFor] = useState(null);
    const [roleFor, setRoleFor] = useState(null);
    const listSeq = useRef(0);

    /* ---------- form state ---------- */
    const [mode, setMode] = useState("list"); // "list" | "form" | "view"
    const [activeTab, setActiveTab] = useState("personal");
    const [unlockedStep, setUnlockedStep] = useState(0);
    const [form, setForm] = useState(INITIAL_EMPLOYEE_FORM);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [formLoading, setFormLoading] = useState(false);
    const [codeSuggestion, setCodeSuggestion] = useState(null); // { code, options, continuesSeries }
    const codeSeq = useRef(0);
    const aiTools = useAiTools();
    const [isNew, setIsNew] = useState(false); // adding a new employee, also after the first save

    /* ---------- data loading ---------- */
    const loadEmployees = async (pageToLoad = page, f = filters) => {
        const seq = ++listSeq.current;
        setListLoading(true);
        const res = await api.getEmployees({
            pageNumber: pageToLoad,
            pageSize: PAGE_SIZE,
            search: f.search.trim(),
            departmentId: f.departmentId,
            status: f.status,
            joiningYear: f.year ? Number(f.year) : ""
        });
        if (seq !== listSeq.current) return; // a newer request superseded this one
        if (res.success) {
            // { data, pageNumber, pageSize, totalRecords, totalPages } — a plain array is treated as one page.
            const paged = toPaged(res.data, { pageNumber: pageToLoad, pageSize: PAGE_SIZE });
            setEmployees(paged.data);
            setTotalCount(paged.totalRecords);
            setTotalPages(Math.max(1, paged.totalPages));
        } else {
            setEmployees([]);
            showError(res.message);
        }
        setListLoading(false);
    };

    useEffect(() => {
        loadEmployees(page);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page]);

    /* Reload page 1 with the given filters (page change triggers the effect otherwise). */
    const reloadFromFirstPage = (nextFilters) => {
        if (page === 1) loadEmployees(1, nextFilters);
        else setPage(1);
    };

    /* ---------- list handlers ---------- */
    const handleSearchSubmit = (e) => {
        e.preventDefault();
        reloadFromFirstPage(filters);
    };

    const handleFilterChange = (key, value) => {
        const next = { ...filters, [key]: value };
        setFilters(next);
        reloadFromFirstPage(next);
    };

    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        reloadFromFirstPage(EMPTY_FILTERS);
    };

    const confirmDelete = async (employee) => {
        const res = await api.deleteEmployee(employee.employeeId);
        if (!res.success) return showError(res.message);
        setToast({ type: "success", message: `${fullName(employee)} deleted` });
        setDeleting(null);
        reloadEmployees();
        // step back a page if we just removed the last row on it
        if (employees.length === 1 && page > 1) setPage(page - 1);
        else loadEmployees(page);
    };

    const submitLogin = async (payload) => {
        const res = await api.createLogin(payload);
        if (!res.success) return showError(res.message);
        setToast({ type: "success", message: `Login created for ${fullName(loginFor)}` });
        setLoginFor(null);
        loadEmployees(page);
    };

    const submitRole = async (payload) => {
        const res = await api.changeLoginRole(payload);
        if (!res.success) return showError(res.message);
        setToast({ type: "success", message: `${fullName(roleFor)} is now ${LOGIN_ROLE_NAMES[payload.roleId]}. It applies at their next sign-in.` });
        setRoleFor(null);
        loadEmployees(page);
    };

    /* ---------- form handlers ---------- */
    /* Suggest a code for a new employee. Never replaces something already typed.
       If it fails, the code is simply typed by hand. */
    const loadCodeSuggestion = async () => {
        const seq = ++codeSeq.current;
        const res = await api.suggestCode();
        if (seq !== codeSeq.current || !res.success || !res.data?.code) return;
        setCodeSuggestion(res.data);
        setForm((prev) => (prev.EmployeeId || prev.EmployeeCode ? prev : { ...prev, EmployeeCode: res.data.code }));
    };

    const openForm = async (nextMode, item) => {
        setErrors({});
        setActiveTab("personal");
        setMode(nextMode);
        setIsNew(!item);
        codeSeq.current++; // drop a suggestion still loading for an earlier form
        setCodeSuggestion(null);

        if (!item) {
            setForm(INITIAL_EMPLOYEE_FORM);
            setUnlockedStep(0);
            loadCodeSuggestion();
            return;
        }

        // Existing employee: every tab is reachable; refresh from the server.
        setForm(buildFormFromEmployee(item));
        setUnlockedStep(LAST_STEP);
        setFormLoading(true);
        const res = await api.getEmployee(item.employeeId);
        if (res.success && res.data) setForm(buildFormFromEmployee(res.data));
        else if (!res.success) showError(res.message);
        setFormLoading(false);
    };

    const openAdd = () => openForm("form", null);
    const openEdit = (item) => openForm("form", item);
    const openView = (item) => openForm("view", item);

    const cancelForm = () => {
        setForm(INITIAL_EMPLOYEE_FORM);
        setActiveTab("personal");
        setUnlockedStep(0);
        setMode("list");
        loadEmployees(page);
    };

    /* Field change with cascading resets: branch → department → designation, shift → attendance rule. */
    const handleFieldChange = (field) => (e) => {
        const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
        setForm((prev) => {
            const next = { ...prev, [field]: value };
            if (field === "BranchId" && !idInList(filterDepartments(masters, value), next.DepartmentId)) {
                next.DepartmentId = "";
            }
            if ((field === "BranchId" || field === "DepartmentId")
                && !idInList(filterDesignations(masters, next.DepartmentId), next.DesignationId)) {
                next.DesignationId = "";
            }
            if (field === "ShiftId" && !idInList(filterAttendanceRules(masters, value), next.AttendanceRuleId)) {
                next.AttendanceRuleId = "";
            }
            return next;
        });
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    /* Details read from a resume. The person checks and saves them. */
    const fillFromResume = (found) => {
        setForm((prev) => ({ ...prev, ...found }));
        setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in found))));
    };

    const savePersonal = async (e) => {
        e.preventDefault();
        const nextErrors = validateEmployeeForm(form);
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) {
            showError("Please fix the highlighted fields");
            return;
        }

        setSaving(true);
        const payload = buildEmployeePayload(form);
        // Suggested code left as it is: let the server number it, in case someone else just took it.
        if (!form.EmployeeId && codeSuggestion && payload.employeeCode === codeSuggestion.code) payload.employeeCode = null;
        const result = form.EmployeeId ? await api.updateEmployee(payload) : await api.createEmployee(payload);
        setSaving(false);

        if (!result.success) {
            showError(result.message || "Could not save employee");
            if (!form.EmployeeId) loadCodeSuggestion();
            return;
        }

        const savedCode = result.data?.employeeCode || form.EmployeeCode;
        setToast({ type: "success", message: form.EmployeeId ? "Employee updated" : `Employee ${savedCode} created` });
        reloadEmployees();

        const empId = form.EmployeeId || extractNewEmployeeId(result.data);
        if (empId) {
            setForm((prev) => ({ ...prev, EmployeeId: empId, EmployeeCode: savedCode }));
            setActiveTab("address");
            setUnlockedStep((prev) => Math.max(prev, 1));
        } else {
            showError("Saved, but the server did not return the new employee id. Open the employee from the list to add details.");
            setMode("list");
            loadEmployees(page);
        }
    };

    /* ---------- step navigation ---------- */
    const currentIndex = TAB_ORDER.indexOf(activeTab);
    const isLastStep = currentIndex === LAST_STEP;
    const readOnly = mode === "view";

    const goBack = () => {
        if (currentIndex > 0) setActiveTab(TAB_ORDER[currentIndex - 1]);
    };

    const goNext = () => {
        if (isLastStep) {
            if (!readOnly) setToast({ type: "success", message: "Employee file saved" });
            cancelForm();
            return;
        }
        setActiveTab(TAB_ORDER[currentIndex + 1]);
        setUnlockedStep((prev) => Math.max(prev, currentIndex + 1));
    };

    /* ---------- render ---------- */
    return (
        <div style={{ fontFamily: "var(--font-sans)" }}>
            <style>{`
                ${FONT_IMPORT}
                .pm-tab-btn:hover:not(:disabled) { background: ${T.brassBg} !important; }
                .pm-row:hover { background: var(--c-hover); }
                @keyframes pm-spin { to { transform: rotate(360deg); } }
                .animate-spin { animation: pm-spin 0.9s linear infinite; }
                .pm-root input:focus, .pm-root select:focus { border-color: ${T.brass} !important; box-shadow: 0 0 0 3px ${T.brassBg}; }
            `}</style>

            {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

            <div className="pm-root" style={{ maxWidth: 1100, margin: "0 auto" }}>
                <PageHeader showNewButton={mode === "list"} onNew={openAdd} />

                {mode === "form" && isNew && aiTools && <ResumeReader canFill={!form.EmployeeId} onFill={fillFromResume} />}

                {mode === "list" ? (
                    <EmployeeList
                        employees={employees}
                        listLoading={listLoading}
                        departments={masters.departments}
                        filters={filters}
                        onSearchChange={(value) => setFilters((prev) => ({ ...prev, search: value }))}
                        onFilterChange={handleFilterChange}
                        onSearchSubmit={handleSearchSubmit}
                        onClearFilters={handleClearFilters}
                        onView={openView}
                        onEdit={openEdit}
                        onDelete={setDeleting}
                        onCreateLogin={setLoginFor}
                        onChangeRole={setRoleFor}
                        onExit={(e) => navigate(`/app/employees/${e.employeeId}/exit`)}
                        page={page}
                        totalPages={totalPages}
                        totalCount={totalCount}
                        onPrev={() => setPage((p) => Math.max(1, p - 1))}
                        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
                    />
                ) : (
                    <EmployeeFormView
                        form={form}
                        errors={errors}
                        readOnly={readOnly}
                        loading={saving}
                        formLoading={formLoading}
                        masters={masters}
                        mastersLoading={mastersLoading}
                        employees={activeEmployees}
                        codeSuggestion={codeSuggestion}
                        sectionApis={realSectionApis}
                        activeTab={activeTab}
                        unlockedStep={unlockedStep}
                        currentIndex={currentIndex}
                        isLastStep={isLastStep}
                        onSelectTab={setActiveTab}
                        onFieldChange={handleFieldChange}
                        onSubmitPersonal={savePersonal}
                        onCancel={cancelForm}
                        onBack={goBack}
                        onNext={goNext}
                        onToast={setToast}
                    />
                )}
            </div>

            <DeleteEmployeeDialog employee={deleting} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />
            <CreateLoginDialog employee={loginFor} onCancel={() => setLoginFor(null)} onSubmit={submitLogin} />
            <ChangeRoleDialog employee={roleFor} onCancel={() => setRoleFor(null)} onSubmit={submitRole} />
        </div>
    );
}

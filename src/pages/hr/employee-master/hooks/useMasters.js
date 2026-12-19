import { useCallback, useEffect, useState } from "react";
import { realLookupApi } from "../api/realApi";

const EMPTY_MASTERS = {
    branches: [], departments: [], designations: [], categories: [],
    employmentTypes: [], shifts: [], attendanceRules: []
};

/* Master dropdown data (GUID ids) + active employees for the reporting-manager list. */
export default function useMasters(onError) {
    const [masters, setMasters] = useState(EMPTY_MASTERS);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);

    const reloadEmployees = useCallback(async () => {
        const res = await realLookupApi.employees();
        if (res.success) setEmployees(Array.isArray(res.data) ? res.data : []);
        else onError?.(res.message);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let alive = true;
        (async () => {
            const [m] = await Promise.all([realLookupApi.masters(), reloadEmployees()]);
            if (!alive) return;
            if (m.success) setMasters({ ...EMPTY_MASTERS, ...(m.data || {}) });
            else onError?.(m.message);
            setLoading(false);
        })();
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return { masters, employees, loading, reloadEmployees };
}

const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

/* Cascading option lists for the personal-details form. Children with no parent
   link (e.g. a department without a branch) are always offered. */
export const filterDepartments = (masters, branchId) =>
    masters.departments.filter((d) => !branchId || !d.branchId || same(d.branchId, branchId));

export const filterDesignations = (masters, departmentId) =>
    masters.designations.filter((d) => !departmentId || !d.departmentId || same(d.departmentId, departmentId));

export const filterAttendanceRules = (masters, shiftId) =>
    masters.attendanceRules.filter((r) => !shiftId || !r.shiftId || same(r.shiftId, shiftId));

export const idInList = (list, id) => !id || list.some((x) => same(x.id, id));

import { useEffect, useState } from "react";
import { lookupsApi } from "../../services/hrmsApi";
import { notifyError } from "../../components/hrms";

const EMPTY_MASTERS = {
  branches: [], departments: [], designations: [], categories: [], employmentTypes: [],
  shifts: [], attendanceRules: [], leaveTypes: [], salaryComponents: [],
};

/** Masters (departments, leave types, …) and optionally the employee list, loaded once. */
export default function useLookups({ employees: withEmployees = false } = {}) {
  const [masters, setMasters] = useState(EMPTY_MASTERS);
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    let alive = true;
    lookupsApi
      .masters()
      .then((m) => alive && setMasters({ ...EMPTY_MASTERS, ...m }))
      .catch((err) => notifyError(err, "Failed to load masters."));
    if (withEmployees) {
      lookupsApi
        .employees(true)
        .then((list) => alive && setEmployees(list || []))
        .catch((err) => notifyError(err, "Failed to load employees."));
    }
    return () => { alive = false; };
  }, [withEmployees]);

  return { masters, employees };
}

export const employeeOptions = (employees) =>
  employees.map((e) => ({ value: e.employeeId, label: `${e.fullName} (${e.employeeCode})` }));

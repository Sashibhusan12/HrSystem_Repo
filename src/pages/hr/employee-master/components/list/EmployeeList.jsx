import React from "react";
import { Loader2 } from "lucide-react";
import { T } from "../../constants/theme";
import EmployeeFilters from "./EmployeeFilters";
import EmployeeTable from "./EmployeeTable";
import Pagination from "./Pagination";

export default function EmployeeList({
    employees, listLoading, departments, filters,
    onSearchChange, onFilterChange, onSearchSubmit, onClearFilters,
    onView, onEdit, onDelete, onCreateLogin, onChangeRole, onExit, page, totalPages, totalCount, onPrev, onNext
}) {
    return (
        <div style={{ background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, padding: 22 }}>
            <EmployeeFilters
                filters={filters}
                departments={departments}
                onSearchChange={onSearchChange}
                onFilterChange={onFilterChange}
                onSubmit={onSearchSubmit}
                onClear={onClearFilters}
            />

            {employees.length > 0 && (
                <div style={{ opacity: listLoading ? 0.55 : 1, transition: "opacity .15s" }}>
                    <EmployeeTable employees={employees} onView={onView} onEdit={onEdit} onDelete={onDelete} onCreateLogin={onCreateLogin} onChangeRole={onChangeRole} onExit={onExit} />
                </div>
            )}

            {listLoading && (
                <div className="flex items-center gap-2" style={{ padding: "16px 4px", fontSize: 13, color: T.muted }}>
                    <Loader2 size={16} className="animate-spin" />
                    Loading employees...
                </div>
            )}

            {!listLoading && employees.length === 0 && (
                <div style={{ padding: "36px 4px", textAlign: "center", fontSize: 13, color: T.muted, border: `1px dashed ${T.line}`, borderRadius: 8 }}>
                    No employees found
                </div>
            )}

            <Pagination page={page} totalPages={totalPages} totalCount={totalCount} loading={listLoading} onPrev={onPrev} onNext={onNext} />
        </div>
    );
}

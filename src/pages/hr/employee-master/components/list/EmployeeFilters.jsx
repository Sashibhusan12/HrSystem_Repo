import React from "react";
import { Search, X } from "lucide-react";
import { inputStyle } from "../../utils/styles";
import { T } from "../../constants/theme";
import { STATUS_OPTIONS, YEAR_OPTIONS } from "../../constants/options";
import { SecondaryButton } from "../ui/Buttons";

export default function EmployeeFilters({ filters, departments, onSearchChange, onFilterChange, onSubmit, onClear }) {
    const { search, year, departmentId, status } = filters;
    const hasFilters = search || year || departmentId || status;

    return (
        <form onSubmit={onSubmit} className="flex flex-wrap gap-2" style={{ marginBottom: 16 }}>
            <div style={{ position: "relative", flex: "1 1 220px" }}>
                <Search size={14} color={T.muted} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)" }} />
                <input
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search by name, code, email or mobile"
                    style={{ ...inputStyle(false), paddingLeft: 32 }}
                />
            </div>

            <select value={departmentId} onChange={(e) => onFilterChange("departmentId", e.target.value)} style={{ ...inputStyle(false), flex: "0 1 190px" }}>
                <option value="">All departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>

            <select value={status} onChange={(e) => onFilterChange("status", e.target.value)} style={{ ...inputStyle(false), flex: "0 1 160px" }}>
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            <select value={year} onChange={(e) => onFilterChange("year", e.target.value)} style={{ ...inputStyle(false), flex: "0 1 150px" }}>
                <option value="">Joining year</option>
                {YEAR_OPTIONS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>

            <SecondaryButton type="submit">Search</SecondaryButton>
            {hasFilters && (
                <SecondaryButton type="button" onClick={onClear}>
                    <X size={14} />
                    Clear
                </SecondaryButton>
            )}
        </form>
    );
}

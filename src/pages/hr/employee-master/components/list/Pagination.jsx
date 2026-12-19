import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { T } from "../../constants/theme";
import { SecondaryButton } from "../ui/Buttons";

export default function Pagination({ page, totalPages, totalCount, loading, onPrev, onNext }) {
    const prevDisabled = page <= 1 || loading;
    const nextDisabled = page >= totalPages || loading;
    return (
        <div className="flex items-center justify-between" style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${T.lineSoft}` }}>
            <span style={{ fontSize: 12.5, color: T.muted }}>
                Page {page} of {totalPages}
                {totalCount > 0 && ` · ${totalCount} employees`}
            </span>
            <div className="flex gap-2">
                <SecondaryButton disabled={prevDisabled} onClick={onPrev} style={{ opacity: prevDisabled ? 0.5 : 1 }}>
                    <ChevronLeft size={14} />
                    Prev
                </SecondaryButton>
                <SecondaryButton disabled={nextDisabled} onClick={onNext} style={{ opacity: nextDisabled ? 0.5 : 1 }}>
                    Next
                    <ChevronRight size={14} />
                </SecondaryButton>
            </div>
        </div>
    );
}

import React from "react";
import { Eye, Loader2 } from "lucide-react";
import { T } from "../../constants/theme";
import { fullName } from "../../utils/employee";
import RepeatableSection from "../RepeatableSection";
import TabNav from "./TabNav";
import PersonalDetailsForm from "./PersonalDetailsForm";
import StepFooter from "./StepFooter";

/* The multi-step "file" view: header + folder tabs + current step. */
export default function EmployeeFormView({
    form, errors, readOnly, loading, formLoading, masters, mastersLoading, employees, codeSuggestion, sectionApis,
    activeTab, unlockedStep, currentIndex, isLastStep,
    onSelectTab, onFieldChange,
    onSubmitPersonal, onCancel, onBack, onNext, onToast
}) {
    const title = form.EmployeeId
        ? `${fullName({ firstName: form.FirstName, middleName: form.MiddleName, lastName: form.LastName }) || "Employee"}${form.EmployeeCode ? ` — ${form.EmployeeCode}` : ""}`
        : "New Employee File";

    return (
        <div style={{ background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, padding: 26 }}>
            <div className="flex items-center justify-between" style={{ marginBottom: 18 }}>
                <h2 style={{ margin: 0, fontFamily: "var(--font-serif)", fontWeight: 400, fontSize: 26, color: T.ink }}>{title}</h2>
                {readOnly && (
                    <span
                        className="flex items-center gap-1"
                        style={{ fontSize: 11.5, padding: "3px 10px", borderRadius: 999, background: T.lineSoft, color: T.inkSoft, fontWeight: 500 }}
                    >
                        <Eye size={12} />
                        Viewing — read only
                    </span>
                )}
            </div>

            <TabNav activeTab={activeTab} unlockedStep={unlockedStep} readOnly={readOnly} onSelect={onSelectTab} />

            {formLoading ? (
                <div className="flex items-center gap-2" style={{ padding: "32px 4px", fontSize: 13, color: T.muted }}>
                    <Loader2 size={16} className="animate-spin" />
                    Loading employee file...
                </div>
            ) : activeTab === "personal" ? (
                <PersonalDetailsForm
                    form={form}
                    errors={errors}
                    readOnly={readOnly}
                    loading={loading}
                    masters={masters}
                    mastersLoading={mastersLoading}
                    employees={employees}
                    codeSuggestion={codeSuggestion}
                    onChange={onFieldChange}
                    onSubmit={onSubmitPersonal}
                    onCancel={onCancel}
                />
            ) : (
                <>
                    <RepeatableSection
                        sectionKey={activeTab}
                        employeeId={form.EmployeeId}
                        api={sectionApis[activeTab]}
                        onToast={onToast}
                        readOnly={readOnly}
                    />
                    {form.EmployeeId && (
                        <StepFooter
                            isFirstStep={currentIndex === 0}
                            isLastStep={isLastStep}
                            readOnly={readOnly}
                            onBack={onBack}
                            onNext={onNext}
                        />
                    )}
                </>
            )}
        </div>
    );
}

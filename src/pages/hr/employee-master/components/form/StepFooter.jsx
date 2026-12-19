import React from "react";
import { ChevronLeft, ChevronRight, Check } from "lucide-react";
import { T } from "../../constants/theme";
import { PrimaryButton, SecondaryButton } from "../ui/Buttons";

export default function StepFooter({ isFirstStep, isLastStep, readOnly, onBack, onNext }) {
    return (
        <div className="flex items-center justify-between" style={{ marginTop: 22, borderTop: `1px solid ${T.lineSoft}`, paddingTop: 18 }}>
            <SecondaryButton type="button" onClick={onBack} disabled={isFirstStep} style={{ opacity: isFirstStep ? 0.5 : 1 }}>
                <ChevronLeft size={14} />
                Back
            </SecondaryButton>
            <PrimaryButton type="button" onClick={onNext}>
                {isLastStep ? (
                    <>
                        <Check size={14} />
                        {readOnly ? "Close" : "Finish"}
                    </>
                ) : (
                    <>
                        Next
                        <ChevronRight size={14} />
                    </>
                )}
            </PrimaryButton>
        </div>
    );
}

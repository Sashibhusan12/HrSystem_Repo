import React from "react";
import { Link } from "react-router-dom";
import { Badge, Card } from "../../components/hrms";
import { Notice } from "../settings/communication/shared";
import "../settings/communication/communication.css";
import "./ai.css";

const LEVEL = { High: ["red", "Check first"], Medium: ["amber", "Check"], Info: ["gray", "For information"] };

export default function PayrollCheck({ result }) {
  const n = result.findings.length;
  return (
    <Card title={`Payroll check: ${n === 0 ? "nothing unusual found" : `${n} ${n === 1 ? "employee" : "employees"} to look at`}`}>
      <div className="ai-stack">
        <p className="cs-lead">
          {result.employeesChecked} payslips checked{result.comparedWith ? ` against ${result.comparedWith}` : ". There is no earlier payroll to compare with"}.
          {" "}Nothing is changed. You decide whether to fix something or lock the payroll.
        </p>
        {result.note && <Notice tone="warn">{result.note}</Notice>}
        {n > 0 && (
          <ul className="ai-findings">
            {result.findings.map((f, i) => (
              <li key={f.payslipId || i}>
                <div className="hx-row">
                  <strong>{f.fullName}</strong><span className="cs-muted cs-small">{f.employeeCode}</span>
                  <Badge color={LEVEL[f.level][0]}>{LEVEL[f.level][1]}</Badge>
                  <span className="hx-spacer" />
                  {f.payslipId && <Link to={`/app/payroll/payslips/${f.payslipId}`} className="hx-btn hx-btn-ghost hx-btn-sm">Payslip</Link>}
                </div>
                <ul>{f.facts.map((x) => <li key={x}>{x}</li>)}</ul>
                {f.explanation && <p><span>AI:</span> {f.explanation}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

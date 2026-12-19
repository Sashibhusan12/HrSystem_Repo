import React from "react";
import { formatMoney, formatNumber, formatDate, monthName } from "./format";
import { amountInWords } from "../../pages/payroll/numberToWords";
import { Letterhead, Registrations } from "./Letterhead";
import "./payslip.css";

function AmountTable({ title, rows, totalLabel, total, emptyText }) {
  return (
    <table className="ps-table">
      <thead>
        <tr><th scope="col">{title}</th><th scope="col" className="ps-num">Amount</th></tr>
      </thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={2} className="ps-none">{emptyText}</td></tr>}
        {rows.map((r, i) => (
          <tr key={i}>
            <td>{r.componentName}</td>
            <td className="ps-num">{formatMoney(r.amount)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr><th scope="row">{totalLabel}</th><td className="ps-num">{formatMoney(total)}</td></tr>
      </tfoot>
    </table>
  );
}

function Details({ items }) {
  return (
    <dl className="ps-details">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Printable payslip. `payslip` is the GET /Payroll/payslips/{id} response.
 * Styled as a white paper sheet in both themes so screen and print match.
 */
export default function PayslipDocument({ payslip }) {
  if (!payslip) return null;
  const company = payslip.company || {};
  const employee = payslip.employee || {};
  const period = `${monthName(payslip.month)} ${payslip.year}`;
  const isDraft = payslip.runStatus && payslip.runStatus !== "Locked";

  return (
    <article className="ps-sheet" aria-label={`Payslip for ${period}`}>
      <header className="ps-head">
        <Letterhead company={company} />
        <div className="ps-title">
          <h2>Payslip</h2>
          <div className="ps-period">{period}</div>
          {isDraft && <div className="ps-draft">Draft, not final</div>}
        </div>
      </header>

      <section className="ps-summary">
        <div className="ps-person">
          <div className="ps-name">{employee.fullName || "—"}</div>
          <div className="ps-role">{[employee.designationName, employee.departmentName].filter(Boolean).join(", ")}</div>
        </div>
        <div className="ps-days">
          <div><span>Days in month</span><strong>{formatNumber(payslip.daysInMonth)}</strong></div>
          <div><span>Paid days</span><strong>{formatNumber(payslip.paidDays)}</strong></div>
          <div><span>Loss of pay</span><strong>{formatNumber(payslip.lopDays)}</strong></div>
        </div>
      </section>

      <section className="ps-columns">
        <Details items={[
          ["Employee code", employee.employeeCode],
          ["Date of joining", employee.joiningDate ? formatDate(employee.joiningDate) : null],
          ["Department", employee.departmentName],
        ]} />
        <Details items={[
          ["Bank", employee.bankName],
          ["Account number", employee.accountNumber],
          ["IFSC", employee.ifsc],
        ]} />
      </section>

      <section className="ps-columns ps-amounts">
        <AmountTable title="Earnings" rows={payslip.earnings || []} totalLabel="Gross earnings" total={payslip.gross} emptyText="No earnings this month" />
        <AmountTable title="Deductions" rows={payslip.deductions || []} totalLabel="Total deductions" total={payslip.totalDeductions} emptyText="No deductions this month" />
      </section>

      <section className="ps-net">
        <div>
          <div className="ps-net-label">Net pay</div>
          <div className="ps-net-sum">Gross earnings less total deductions</div>
        </div>
        <div className="ps-net-value">{formatMoney(payslip.net)}</div>
      </section>
      <p className="ps-words"><span>Amount in words</span>{amountInWords(payslip.net)}</p>

      <footer className="ps-foot">
        <Registrations items={[["CIN", company.cin], ["PF number", company.pfNumber], ["ESI number", company.esiNumber]]} />
        <div>This is a computer-generated payslip and does not require a signature. Please keep it confidential.</div>
      </footer>
    </article>
  );
}

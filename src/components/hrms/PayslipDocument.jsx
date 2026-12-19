import React from "react";
import { formatMoney, formatNumber, formatDate, monthName } from "./format";
import { amountInWords } from "../../pages/payroll/numberToWords";
import "./payslip.css";

/**
 * Printable payslip. `payslip` is the GET /Payroll/payslips/{id} response.
 * Styled as a white paper sheet in both themes so screen and print match.
 */
export default function PayslipDocument({ payslip }) {
  if (!payslip) return null;
  const { company = {}, employee = {} } = payslip;
  const earnings = payslip.earnings || [];
  const deductions = payslip.deductions || [];
  const rowCount = Math.max(earnings.length, deductions.length, 1);
  const period = `${monthName(payslip.month)} ${payslip.year}`;

  const info = [
    ["Employee code", employee.employeeCode],
    ["Employee name", employee.fullName],
    ["Department", employee.departmentName],
    ["Designation", employee.designationName],
    ["Date of joining", employee.joiningDate ? formatDate(employee.joiningDate) : null],
    ["Bank", employee.bankName],
    ["Account number", employee.accountNumber],
    ["IFSC", employee.ifsc],
  ];

  return (
    <article className="ps-sheet" aria-label={`Payslip for ${period}`}>
      <header className="ps-head">
        <div>
          <div className="ps-company">{company.name || "Company"}</div>
          {company.address && <div className="ps-address">{company.address}</div>}
        </div>
        <div className="ps-title">
          <div className="ps-title-main">Payslip</div>
          <div className="ps-period">{period}</div>
          {payslip.runStatus && payslip.runStatus !== "Locked" && <div className="ps-draft">DRAFT — not final</div>}
        </div>
      </header>

      <section className="ps-info">
        {info.map(([label, value]) => (
          <div key={label} className="ps-info-item">
            <span className="ps-info-label">{label}</span>
            <span className="ps-info-value">{value || "—"}</span>
          </div>
        ))}
      </section>

      <section className="ps-days">
        <div><span>Days in month</span><strong>{formatNumber(payslip.daysInMonth)}</strong></div>
        <div><span>Loss of pay days</span><strong>{formatNumber(payslip.lopDays)}</strong></div>
        <div><span>Paid days</span><strong>{formatNumber(payslip.paidDays)}</strong></div>
      </section>

      <table className="ps-table">
        <thead>
          <tr>
            <th>Earnings</th>
            <th className="ps-num">Amount</th>
            <th>Deductions</th>
            <th className="ps-num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rowCount }).map((_, i) => {
            const e = earnings[i];
            const d = deductions[i];
            return (
              <tr key={i}>
                <td>{e?.componentName || (i === 0 && !e ? "—" : "")}</td>
                <td className="ps-num">{e ? formatMoney(e.amount) : ""}</td>
                <td>{d?.componentName || (i === 0 && !d ? "—" : "")}</td>
                <td className="ps-num">{d ? formatMoney(d.amount) : ""}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td>Gross earnings</td>
            <td className="ps-num">{formatMoney(payslip.gross)}</td>
            <td>Total deductions</td>
            <td className="ps-num">{formatMoney(payslip.totalDeductions)}</td>
          </tr>
        </tfoot>
      </table>

      <section className="ps-net">
        <div>
          <div className="ps-net-label">Net pay</div>
          <div className="ps-net-words">{amountInWords(payslip.net)}</div>
        </div>
        <div className="ps-net-value">{formatMoney(payslip.net)}</div>
      </section>

      <footer className="ps-foot">This is a computer-generated payslip and does not require a signature.</footer>
    </article>
  );
}

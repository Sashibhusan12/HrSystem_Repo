import React from "react";
import "./payslip.css";

/** Logo, names, address and contact details for the top of a payslip or letter. */
export function Letterhead({ company = {} }) {
  const contact = [company.phone, company.email, (company.website || "").replace(/^https?:\/\/|\/$/gi, "")].filter(Boolean);
  const showLegalName = company.legalName && company.legalName.trim().toLowerCase() !== (company.name || "").trim().toLowerCase();
  return (
    <div className="ps-brand">
      {company.logo && <img className="ps-logo" src={company.logo} alt="" />}
      <div>
        <div className="ps-company">{company.name || "Company"}</div>
        {showLegalName && <div className="ps-legal">{company.legalName}</div>}
        {company.address && <div className="ps-small">{company.address}</div>}
        {contact.length > 0 && <div className="ps-small ps-contact">{contact.map((c) => <span key={c}>{c}</span>)}</div>}
      </div>
    </div>
  );
}

/** Registration numbers for the footer; blank ones are left out. */
export function Registrations({ items }) {
  const filled = items.filter(([, value]) => value);
  if (filled.length === 0) return null;
  return <div className="ps-reg">{filled.map(([label, value]) => <span key={label}>{label}: {value}</span>)}</div>;
}

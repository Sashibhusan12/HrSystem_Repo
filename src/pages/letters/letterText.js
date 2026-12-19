import { parseDate, toISODate, todayISO } from "../../components/hrms/format";

export const LETTERS = {
  Relieving: { title: "Relieving letter", about: "Confirms the employee has been released from their duties." },
  Experience: { title: "Experience letter", about: "Certifies the role held and the period worked." },
};

export const EXIT_TYPES = ["Resignation", "Retirement", "End of contract", "Termination"];

/** "20 December 2026" */
export const longDate = (v) =>
  parseDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) || "";

/** API date → value for a date input. */
export const dateInput = (v) => (v ? toISODate(parseDate(v)) : "");

/** A letter can't be dated before the last working day. */
export const canIssue = (exit) => !!exit && dateInput(exit.lastWorkingDay) <= todayISO();

const opening = (exit) => {
  switch (exit.exitType) {
    case "Resignation": return `With reference to your resignation dated ${longDate(exit.resignationDate)}, this is to confirm that`;
    case "Retirement": return "On your retirement, this is to confirm that";
    case "End of contract": return "On the completion of your contract, this is to confirm that";
    default: return "This is to confirm that";
  }
};

/** Starting text for HR to check and edit. Names are used instead of he/she. */
export const defaultBody = (type, { employee, exit, companyName }) => {
  const company = companyName || "the company";
  const from = longDate(employee.joiningDate);
  const to = longDate(exit.lastWorkingDay);
  const role = employee.designationName ? ` as ${employee.designationName}` : "";
  const dept = employee.departmentName ? ` in the ${employee.departmentName} department` : "";
  const terminated = exit.exitType === "Termination";

  if (type === "Relieving") {
    return [
      `Dear ${employee.fullName},`,
      `${opening(exit)} you are relieved from your duties at ${company} with effect from the close of working hours on ${to}.`,
      (from || role || dept) && `You worked with us${role}${dept}${from ? ` from ${from} to ${to}` : ` until ${to}`}.`,
      !terminated && "We thank you for your contribution and wish you success in your future work.",
    ].filter(Boolean).join("\n\n");
  }
  return [
    "To whom it may concern,",
    `This is to certify that ${employee.fullName}${employee.employeeCode ? ` (employee code ${employee.employeeCode})` : ""} worked with ${company}${role}${dept}${from ? ` from ${from} to ${to}` : ` until ${to}`}.`,
    !terminated && `We found ${employee.fullName} to be sincere and professional, and we wish them success in their future work.`,
  ].filter(Boolean).join("\n\n");
};

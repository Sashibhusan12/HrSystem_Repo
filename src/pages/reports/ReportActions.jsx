import React from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "../../components/hrms";

/** Export CSV + Print buttons shared by all reports. */
export default function ReportActions({ onExport, disabled }) {
  return (
    <>
      <Button variant="ghost" icon={Printer} onClick={() => window.print()} disabled={disabled}>Print</Button>
      <Button icon={Download} onClick={onExport} disabled={disabled}>Export CSV</Button>
    </>
  );
}

import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { payrollApi } from "../../services/hrmsApi";
import { Page, Button, Spinner, Empty, useApi, monthName } from "../../components/hrms";
import PayslipDocument from "../../components/hrms/PayslipDocument";

export default function PayslipPage() {
  const { payslipId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error } = useApi(() => payrollApi.payslip(payslipId), [payslipId]);

  // Browsers use the page title as the PDF file name.
  useEffect(() => {
    if (!data) return undefined;
    const before = document.title;
    document.title = ["Payslip", monthName(data.month), data.year, data.employee?.employeeCode].filter(Boolean).join(" ");
    return () => { document.title = before; };
  }, [data]);

  return (
    <Page
      eyebrow="Payroll"
      title="Payslip"
      subtitle={data ? `${data.employee?.fullName || ""} · ${monthName(data.month)} ${data.year}` : undefined}
      actions={
        <>
          <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>Back</Button>
          <Button icon={Printer} onClick={() => window.print()} disabled={!data}>Print / Save PDF</Button>
        </>
      }
    >
      {loading ? (
        <Spinner />
      ) : error || !data ? (
        <Empty>This payslip could not be loaded. It may not exist, or it is not published yet.</Empty>
      ) : (
        <div className="hx-print-area">
          <PayslipDocument payslip={data} />
        </div>
      )}
    </Page>
  );
}

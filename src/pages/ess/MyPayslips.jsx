import React from "react";
import { useNavigate } from "react-router-dom";
import { Eye } from "lucide-react";
import { Page, Card, Button, DataTable, formatMoney, monthName } from "../../components/hrms";
import { payrollApi } from "../../services/hrmsApi";
import { useEssApi, NotLinked } from "./essShared";

export default function MyPayslips() {
  const navigate = useNavigate();
  const { data, loading, notLinked } = useEssApi(() => payrollApi.myPayslips(), []);

  if (notLinked) return <NotLinked />;

  const open = (r) => navigate(`/app/payroll/payslips/${r.payslipId}`);

  const columns = [
    { key: "period", header: "Month", render: (r) => <strong>{monthName(r.month)} {r.year}</strong> },
    { key: "gross", header: "Gross", align: "right", render: (r) => formatMoney(r.gross) },
    { key: "totalDeductions", header: "Deductions", align: "right", render: (r) => formatMoney(r.totalDeductions) },
    { key: "net", header: "Net pay", align: "right", render: (r) => <strong>{formatMoney(r.net)}</strong> },
    { key: "view", header: "", render: (r) => (
      <Button size="sm" variant="ghost" icon={Eye} onClick={(e) => { e.stopPropagation(); open(r); }}>View</Button>
    ) },
  ];

  return (
    <Page eyebrow="My Workspace" title="My Payslips" subtitle="Monthly payslips from locked payroll runs.">
      <Card>
        <DataTable
          columns={columns}
          rows={data || []}
          rowKey="payslipId"
          loading={loading && !data}
          onRowClick={open}
          empty="No payslips yet. Your payslip appears here once HR locks that month's payroll."
        />
      </Card>
    </Page>
  );
}

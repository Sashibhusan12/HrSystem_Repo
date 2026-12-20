import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Lock, RefreshCw, Trash2, Download, Users, Wallet, MinusCircle, Banknote, Sparkles } from "lucide-react";
import { aiApi, payrollApi } from "../../services/hrmsApi";
import {
  Card, Grid, StatCard, Button, Badge, DataTable, ConfirmModal, Spinner, Empty,
  useApi, formatMoney, formatNumber, formatDateTime, monthName, exportCsv, notifyError, notifySuccess,
} from "../../components/hrms";
import { useAiTools } from "../ai/shared";
import PayrollCheck from "../ai/PayrollCheck";

const sum = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);

export default function PayrollRunDetail({ runId, onBack, onChanged }) {
  const { data, loading, reload } = useApi(() => payrollApi.run(runId), [runId]);
  const [confirm, setConfirm] = useState(null); // "lock" | "delete" | "reprocess"
  const aiTools = useAiTools();
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);

  const run = data?.run;
  const payslips = useMemo(() => data?.payslips || [], [data]);
  const isDraft = run?.status === "Draft";
  const period = run ? `${monthName(run.month)} ${run.year}` : "";

  const runCheck = async () => {
    setChecking(true);
    try { setCheck(await aiApi.payrollCheck(runId)); }
    catch (err) { notifyError(err, "Couldn't check the payroll."); }
    finally { setChecking(false); }
  };

  const act = async () => {
    try {
      if (confirm === "reprocess") setCheck(null); // it was about the old figures
      if (confirm === "lock") {
        await payrollApi.lock(runId);
        notifySuccess(`${period} payroll locked.`);
        await reload();
      } else if (confirm === "reprocess") {
        await payrollApi.process(run.year, run.month);
        notifySuccess(`${period} payroll recalculated.`);
        await reload();
      } else if (confirm === "delete") {
        await payrollApi.deleteRun(runId);
        notifySuccess(`${period} draft deleted.`);
        onChanged?.();
        onBack();
        return;
      }
      onChanged?.();
    } catch (err) {
      notifyError(err);
    } finally {
      setConfirm(null);
    }
  };

  const download = () =>
    exportCsv(`payroll-${run.year}-${String(run.month).padStart(2, "0")}`, [
      { header: "Code", value: (r) => r.employeeCode },
      { header: "Name", value: (r) => r.fullName },
      { header: "Department", value: (r) => r.departmentName },
      { header: "Designation", value: (r) => r.designationName },
      { header: "Days In Month", value: (r) => r.daysInMonth },
      { header: "LOP Days", value: (r) => r.lopDays },
      { header: "Paid Days", value: (r) => r.paidDays },
      { header: "Gross", value: (r) => r.gross },
      { header: "Deductions", value: (r) => r.deductions },
      { header: "Net", value: (r) => r.net },
    ], payslips);

  if (loading && !data) return <Spinner />;
  if (!run) return <Empty>Payroll run not found.</Empty>;

  const columns = [
    { key: "employee", header: "Employee", render: (r) => (<>{r.fullName}<span className="hx-sub">{r.employeeCode}</span></>) },
    { key: "department", header: "Department", render: (r) => (<>{r.departmentName || "—"}<span className="hx-sub">{r.designationName || ""}</span></>) },
    { key: "paidDays", header: "Paid days", align: "right", render: (r) => `${formatNumber(r.paidDays)} / ${formatNumber(r.daysInMonth)}` },
    { key: "lopDays", header: "LOP", align: "right", render: (r) => (Number(r.lopDays) ? formatNumber(r.lopDays) : "—") },
    { key: "gross", header: "Gross", align: "right", render: (r) => formatMoney(r.gross) },
    { key: "deductions", header: "Deductions", align: "right", render: (r) => formatMoney(r.deductions) },
    { key: "net", header: "Net pay", align: "right", render: (r) => <strong>{formatMoney(r.net)}</strong> },
    { key: "slip", header: "", align: "right", render: (r) => <Link to={`/app/payroll/payslips/${r.payslipId}`} className="hx-btn hx-btn-ghost hx-btn-sm">Payslip</Link> },
  ];

  const footer = ["Total", "", "", "", formatMoney(sum(payslips, "gross")), formatMoney(sum(payslips, "deductions")), formatMoney(sum(payslips, "net")), ""];

  const confirmText = {
    lock: {
      title: `Lock ${period} payroll?`,
      message: "Locking is final. Payslips become visible to employees in self-service, approved leave encashments in this run are marked Paid, and the run can no longer be recalculated or deleted.",
      label: "Lock payroll",
      variant: "primary",
    },
    reprocess: {
      title: `Recalculate ${period}?`,
      message: "All payslips in this draft are rebuilt from current salary structures, attendance and approved leave.",
      label: "Recalculate",
      variant: "primary",
    },
    delete: {
      title: `Delete ${period} draft?`,
      message: "The draft and its payslips are removed. Leave encashments attached to it become available for the next run.",
      label: "Delete draft",
      variant: "danger",
    },
  }[confirm];

  return (
    <>
      <div className="hx-row hx-no-print">
        <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>All runs</Button>
        <span className="hx-spacer" />
        <Button variant="ghost" icon={Download} onClick={download} disabled={!payslips.length}>Export CSV</Button>
        {isDraft && (
          <>
            {aiTools && <Button variant="ghost" icon={Sparkles} loading={checking} onClick={runCheck} disabled={!payslips.length}>Check with AI</Button>}
            <Button variant="ghost" icon={RefreshCw} onClick={() => setConfirm("reprocess")}>Recalculate</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm("delete")}>Delete draft</Button>
            <Button icon={Lock} onClick={() => setConfirm("lock")} disabled={!payslips.length}>Lock payroll</Button>
          </>
        )}
      </div>

      <Card
        title={<span className="hx-row">{period} <Badge status={run.status} /></span>}
        actions={
          <span className="hx-muted" style={{ fontSize: ".75rem", textTransform: "none", letterSpacing: 0 }}>
            Processed {formatDateTime(run.processedOn)}
            {run.lockedOn ? ` · locked ${formatDateTime(run.lockedOn)}` : ""}
          </span>
        }
      >
        <Grid cols={4}>
          <StatCard icon={Users} label="Employees" value={run.employeeCount} />
          <StatCard icon={Wallet} label="Gross" value={formatMoney(run.totalGross)} />
          <StatCard icon={MinusCircle} label="Deductions" value={formatMoney(run.totalDeductions)} />
          <StatCard icon={Banknote} label="Net pay" value={formatMoney(run.totalNet)} />
        </Grid>
      </Card>

      {check && <PayrollCheck result={check} />}

      <DataTable
        columns={columns}
        rows={payslips}
        rowKey="payslipId"
        loading={loading}
        footer={payslips.length ? footer : null}
        empty="No employees had a salary structure for this month."
      />

      <ConfirmModal
        open={!!confirm}
        title={confirmText?.title}
        message={confirmText?.message}
        confirmLabel={confirmText?.label}
        variant={confirmText?.variant}
        onConfirm={act}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}

import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Eye, FileText, Pencil, RotateCcw, Save, Trash2, Undo2 } from "lucide-react";
import {
  Page, Card, Grid, Button, Badge, Field, Input, Select, TextArea, Modal, ConfirmModal, Spinner, Empty,
  useApi, notifyError, notifySuccess, formatDate, todayISO,
} from "../../components/hrms";
import { exitApi } from "../../services/hrmsApi";
import { LETTERS, EXIT_TYPES, canIssue, dateInput, defaultBody, longDate } from "./letterText";

const toForm = (exit) => ({
  exitType: exit?.exitType || "Resignation",
  resignationDate: dateInput(exit?.resignationDate),
  lastWorkingDay: dateInput(exit?.lastWorkingDay),
  reason: exit?.reason || "",
});

function LetterEditor({ type, detail, onClose, onSaved }) {
  const existing = detail.letters.find((l) => l.letterType === type);
  const [form, setForm] = useState(() => ({
    issueDate: dateInput(existing?.issueDate) || todayISO(),
    signatoryName: existing?.signatoryName || detail.lastSignatoryName || "",
    signatoryTitle: existing?.signatoryTitle || detail.lastSignatoryTitle || "",
    body: existing?.body || defaultBody(type, detail),
  }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const ready = form.issueDate && form.signatoryName.trim() && form.signatoryTitle.trim() && form.body.trim();

  const save = async () => {
    setBusy(true);
    try {
      const letter = await exitApi.issueLetter(detail.employee.employeeId, { letterType: type, ...form });
      notifySuccess(`${LETTERS[type].title} ${existing ? "updated" : "issued"}`);
      await onSaved(letter);
    } catch (err) {
      notifyError(err, "Could not save the letter.");
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={`${existing ? "Edit" : "Issue"} ${LETTERS[type].title.toLowerCase()}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button icon={FileText} loading={busy} disabled={!ready} onClick={save}>{existing ? "Save letter" : "Issue letter"}</Button>
        </>
      }
    >
      <div style={{ display: "grid", gap: "1rem" }}>
        <Grid cols={3}>
          <Field label="Letter date" required>
            <Input type="date" value={form.issueDate} min={dateInput(detail.exit.lastWorkingDay)} max={todayISO()} onChange={set("issueDate")} />
          </Field>
          <Field label="Signed by" required><Input value={form.signatoryName} onChange={set("signatoryName")} maxLength={150} placeholder="Full name" /></Field>
          <Field label="Designation" required><Input value={form.signatoryTitle} onChange={set("signatoryTitle")} maxLength={150} placeholder="For example, HR Manager" /></Field>
        </Grid>
        <Field label="Letter text" required>
          <TextArea value={form.body} onChange={set("body")} rows={12} maxLength={4000} style={{ minHeight: 260, lineHeight: 1.6 }} />
        </Field>
        <div className="hx-row" style={{ justifyContent: "space-between" }}>
          <span className="hx-muted" style={{ fontSize: ".83rem" }}>
            Check the wording before you issue it. The employee can read and download this letter.
          </span>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setForm((f) => ({ ...f, body: defaultBody(type, detail) }))}>
            Use standard wording
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** HR: record how and when an employee is leaving, then issue their letters. */
export default function ExitPage() {
  const { employeeId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(() => exitApi.get(employeeId), [employeeId]);
  const [form, setForm] = useState(toForm());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null); // letter type
  const [withdrawing, setWithdrawing] = useState(null); // letter
  const [removing, setRemoving] = useState(false);

  useEffect(() => { if (data) setForm(toForm(data.exit)); }, [data]);

  if (loading && !data) return <Page eyebrow="Employee Master" title="Exit and letters"><Spinner /></Page>;
  if (error || !data) {
    return (
      <Page eyebrow="Employee Master" title="Exit and letters" actions={<Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>Back</Button>}>
        <Empty>{error?.response?.data?.message || "This employee could not be loaded."}</Empty>
      </Page>
    );
  }

  const { employee, exit, letters } = data;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const changed = JSON.stringify(form) !== JSON.stringify(toForm(exit));
  const needsResignation = form.exitType === "Resignation";
  const complete = form.lastWorkingDay && (!needsResignation || form.resignationDate);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await exitApi.save(employeeId, { ...form, resignationDate: form.resignationDate || null });
      notifySuccess("Exit details saved");
      await reload();
    } catch (err) {
      notifyError(err, "Could not save the exit details.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await exitApi.remove(employeeId);
      notifySuccess("Exit details removed");
      setRemoving(false);
      await reload();
    } catch (err) {
      notifyError(err, "Could not remove the exit details.");
    }
  };

  const withdraw = async () => {
    try {
      await exitApi.withdrawLetter(withdrawing.letterId);
      notifySuccess("Letter withdrawn");
      setWithdrawing(null);
      await reload();
    } catch (err) {
      notifyError(err, "Could not withdraw the letter.");
    }
  };

  const waiting = !exit
    ? "Save the exit details first."
    : changed
      ? "Save your changes to the exit details first."
      : !canIssue(exit)
        ? `You can issue letters from the last working day, ${longDate(exit.lastWorkingDay)}.`
        : null;

  return (
    <Page
      eyebrow="Employee Master"
      title="Exit and letters"
      subtitle={[employee.fullName, employee.employeeCode, employee.designationName].filter(Boolean).join(", ")}
      actions={<Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>Back</Button>}
    >
      <Card title="Exit details" actions={employee.status && <Badge status={employee.status} />}>
        <form onSubmit={save} style={{ display: "grid", gap: "1rem" }}>
          <Grid cols={3}>
            <Field label="How they are leaving" required><Select options={EXIT_TYPES} value={form.exitType} onChange={set("exitType")} /></Field>
            <Field label={needsResignation ? "Resignation date" : "Notice date"} required={needsResignation}>
              <Input type="date" value={form.resignationDate} max={form.lastWorkingDay || undefined} onChange={set("resignationDate")} />
            </Field>
            <Field label="Last working day" required>
              <Input type="date" value={form.lastWorkingDay} min={form.resignationDate || dateInput(employee.joiningDate) || undefined} onChange={set("lastWorkingDay")} />
            </Field>
          </Grid>
          <Field label="Reason (for HR only, not printed on letters)">
            <TextArea value={form.reason} onChange={set("reason")} rows={2} maxLength={500} />
          </Field>
          <div className="hx-row" style={{ justifyContent: "space-between" }}>
            <span className="hx-muted" style={{ fontSize: ".83rem" }}>
              {employee.joiningDate ? `Joined on ${formatDate(employee.joiningDate)}.` : "No joining date recorded. Add it in Employee Master so the letters can show it."}
            </span>
            <div className="hx-row">
              {exit && letters.length === 0 && (
                <Button variant="ghost" icon={Trash2} onClick={() => setRemoving(true)}>Remove exit details</Button>
              )}
              <Button type="submit" icon={Save} loading={busy} disabled={!complete || (!changed && !!exit)}>Save exit details</Button>
            </div>
          </div>
          <span className="hx-muted" style={{ fontSize: ".83rem" }}>
            Salary is paid up to the last working day. Days after it are unpaid, and later months have no payslip.
            If a month is already processed as a draft, process it again after changing this date.
          </span>
        </form>
      </Card>

      <Card title="Letters">
        <div style={{ display: "grid", gap: "1.1rem" }}>
          {waiting && <div className="hx-muted" style={{ fontSize: ".88rem" }}>{waiting}</div>}
          {Object.entries(LETTERS).map(([type, info]) => {
            const letter = letters.find((l) => l.letterType === type);
            return (
              <div key={type} className="hx-row" style={{ justifyContent: "space-between", gap: ".75rem 1.5rem" }} data-letter={type}>
                <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                  <strong>{info.title}</strong>
                  <div className="hx-muted" style={{ fontSize: ".84rem" }}>
                    {letter ? `Issued on ${formatDate(letter.issueDate)}, reference ${letter.referenceNo}` : info.about}
                  </div>
                </div>
                <div className="hx-row">
                  {letter ? (
                    <>
                      <Button size="sm" icon={Eye} onClick={() => navigate(`/app/letters/${letter.letterId}`)}>View and print</Button>
                      <Button size="sm" variant="ghost" icon={Pencil} disabled={!!waiting} onClick={() => setEditing(type)}>Edit</Button>
                      <Button size="sm" variant="ghost" icon={Undo2} onClick={() => setWithdrawing(letter)}>Withdraw</Button>
                    </>
                  ) : (
                    <Button size="sm" icon={FileText} disabled={!!waiting} onClick={() => setEditing(type)}>Issue letter</Button>
                  )}
                </div>
              </div>
            );
          })}
          <div className="hx-muted" style={{ fontSize: ".83rem" }}>
            Issuing the relieving letter changes the employee's status to Relieved. From then on, or after the last working day, they can't sign in, so print or save the letters as PDF and send them. Letters already issued keep their wording if you change the details above.
          </div>
        </div>
      </Card>

      {editing && (
        <LetterEditor
          type={editing}
          detail={data}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await reload(); }}
        />
      )}
      <ConfirmModal
        open={removing}
        title="Remove exit details"
        message="Use this when the employee is staying. Payroll will include them as usual again. Check their status in Employee Master too, because it stays as it is."
        confirmLabel="Remove exit details"
        variant="danger"
        onConfirm={remove}
        onClose={() => setRemoving(false)}
      />
      <ConfirmModal
        open={!!withdrawing}
        title="Withdraw letter"
        message="The employee will no longer see this letter. You can issue a new one, which gets a new reference number. The employee's status stays as it is."
        confirmLabel="Withdraw letter"
        variant="danger"
        onConfirm={withdraw}
        onClose={() => setWithdrawing(null)}
      />
    </Page>
  );
}

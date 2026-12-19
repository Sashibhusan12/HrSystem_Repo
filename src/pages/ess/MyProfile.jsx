import React from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Info } from "lucide-react";
import { Page, Card, Grid, Spinner, Empty, Badge, Button, useApi, formatDate, formatTime } from "../../components/hrms";
import { essApi, exitApi } from "../../services/hrmsApi";
import { LETTERS } from "../letters/letterText";
import { useEssApi, NotLinked } from "./essShared";

const fullNameOf = (e) =>
  e.fullName || [e.firstName, e.middleName, e.lastName].filter(Boolean).join(" ") || "—";

const Details = ({ items }) => (
  <dl className="hx-kv">
    {items.map(([label, value]) => (
      <React.Fragment key={label}>
        <dt>{label}</dt>
        <dd>{value === null || value === undefined || value === "" ? "—" : value}</dd>
      </React.Fragment>
    ))}
  </dl>
);

/** Relieving and experience letters; hidden until HR issues one. */
function MyLetters() {
  const navigate = useNavigate();
  const { data } = useApi(() => exitApi.myLetters(), [], { silent: true });
  if (!data?.length) return null;
  return (
    <Card title="My letters">
      <div style={{ display: "grid", gap: ".8rem" }}>
        {data.map((l) => (
          <div key={l.letterId} className="hx-row" style={{ justifyContent: "space-between" }}>
            <div>
              <strong>{LETTERS[l.letterType]?.title || l.letterType}</strong>
              <div className="hx-muted" style={{ fontSize: ".84rem" }}>Issued on {formatDate(l.issueDate)}, reference {l.referenceNo}</div>
            </div>
            <Button size="sm" variant="ghost" icon={Eye} onClick={() => navigate(`/app/letters/${l.letterId}`)}>View</Button>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function MyProfile() {
  const { data: e, loading, notLinked } = useEssApi(() => essApi.me(), []);

  if (notLinked) return <NotLinked />;
  if (loading && !e) return <Page eyebrow="My Workspace" title="My Profile"><Spinner /></Page>;
  if (!e) return <Page eyebrow="My Workspace" title="My Profile"><Empty>Could not load your profile.</Empty></Page>;

  const initials = fullNameOf(e).split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <Page eyebrow="My Workspace" title="My Profile">
      <Card>
        <div className="hx-row" style={{ gap: "1rem" }}>
          <div style={{
            width: 64, height: 64, borderRadius: 16, display: "grid", placeItems: "center",
            background: "rgba(201,168,76,.15)", color: "var(--gold-primary)", fontWeight: 700, fontSize: "1.3rem",
            overflow: "hidden", flexShrink: 0,
          }}>
            {e.photoPath && /^(data:|https?:)/.test(e.photoPath)
              ? <img src={e.photoPath} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : initials}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="hx-title" style={{ fontSize: "1.25rem" }}>{fullNameOf(e)}</div>
            <div className="hx-muted" style={{ fontSize: ".85rem" }}>
              {[e.designationName, e.departmentName].filter(Boolean).join(" · ") || "—"}
            </div>
            <div className="hx-row" style={{ marginTop: ".35rem" }}>
              <span className="hx-mono hx-muted">{e.employeeCode}</span>
              {e.status && <Badge status={e.status} />}
            </div>
          </div>
        </div>
      </Card>

      <Grid cols={3}>
        <Card title="Personal">
          <Details items={[
            ["Full name", fullNameOf(e)],
            ["Gender", e.gender],
            ["Date of birth", e.dob ? formatDate(e.dob) : null],
          ]} />
        </Card>
        <Card title="Job">
          <Details items={[
            ["Employee code", e.employeeCode],
            ["Department", e.departmentName],
            ["Designation", e.designationName],
            ["Branch", e.branchName],
            ["Category", e.categoryName],
            ["Employment type", e.employmentTypeName],
            ["Shift", e.shiftName ? `${e.shiftName}${e.shiftStart ? ` (${formatTime(e.shiftStart)} – ${formatTime(e.shiftEnd)})` : ""}` : null],
            ["Reporting manager", e.reportingManagerName],
            ["Joining date", e.joiningDate ? formatDate(e.joiningDate) : null],
            ["Confirmation date", e.confirmationDate ? formatDate(e.confirmationDate) : null],
          ]} />
        </Card>
        <Card title="Contact">
          <Details items={[
            ["Mobile", e.mobile],
            ["Official email", e.officialEmail || e.email],
            ["Personal email", e.personalEmail],
          ]} />
        </Card>
      </Grid>

      <MyLetters />

      <div className="hx-row hx-muted" style={{ fontSize: ".83rem" }}>
        <Info size={14} /> Contact HR to update your details.
      </div>
    </Page>
  );
}

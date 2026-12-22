import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Eye, Info, Camera, Pencil, MapPin, Phone, Lock, FileText, Building2, UserRound, CalendarDays, RefreshCw,
} from "lucide-react";
import {
  Page, Card, Spinner, Empty, Badge, Button, useApi, formatDate, formatTime, minutesToHm,
  monthName, formatNumber, notifyError, notifySuccess,
} from "../../components/hrms";
import { exitApi } from "../../services/hrmsApi";
import { profileApi } from "../../services/profileApi";
import { errorMessage } from "../../services/http";
import { LETTERS } from "../letters/letterText";
import { useEssApi, NotLinked, BalanceCard, CardLink } from "./essShared";
import usePhoto, { initialsOf } from "./profile/usePhoto";
import ProfileEditModal from "./profile/ProfileEditModal";
import PhotoCropper, { checkPhotoFile } from "./profile/PhotoCropper";
import "../../components/dashboard/dashboard.css";
import "./ess.css";
import "./profile/profile.css";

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

const Tag = ({ children, tone = "muted" }) => <span className={`pf-tag pf-tag-${tone}`}>{children}</span>;

const addressText = (a) =>
  [a.address1, a.address2, a.city, a.state, [a.country, a.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");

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
  const { data: p, loading, error, notLinked, reload, setData } = useEssApi(() => profileApi.get(), []);
  const [editing, setEditing] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const fileRef = useRef(null);
  const photoSrc = usePhoto(p?.photoUrl, p?.photoFromApi);

  if (notLinked) return <NotLinked />;
  if (loading && !p) return <Page eyebrow="My Workspace" title="My Profile"><Spinner /></Page>;
  if (!p) {
    return (
      <Page eyebrow="My Workspace" title="My Profile">
        <Empty>
          {error ? errorMessage(error, "Could not load your profile.") : "Could not load your profile."}
          <div style={{ marginTop: ".8rem" }}><Button variant="ghost" icon={RefreshCw} onClick={reload}>Try again</Button></div>
        </Empty>
      </Page>
    );
  }

  const editable = p.editable || [];
  const canPhoto = editable.includes("photo");
  const canEdit = editable.some((f) => f !== "photo");
  const name = fullNameOf(p);
  const addresses = p.addresses || [];
  const contacts = p.emergencyContacts || [];
  const bank = p.bank || [];
  const documents = p.documents || [];
  const summary = p.summary || {};
  const att = summary.attendance || {};
  const balances = summary.leaveBalances || [];
  const leaveLeft = balances.reduce((s, b) => s + (Number(b.available) || 0), 0);
  const choosePhoto = () => fileRef.current?.click();

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    if (!file) return;
    const problem = checkPhotoFile(file);
    if (problem) { notifyError(problem); return; }
    setPhotoFile(file);
  };

  const uploadPhoto = async (blob) => {
    try {
      const res = await profileApi.uploadPhoto(blob, "photo.jpg");
      notifySuccess(res?.message || "Profile photo updated.");
      setPhotoFile(null);
      reload();
    } catch (err) {
      notifyError(err, "Could not upload the photo.");
      throw err;
    }
  };

  return (
    <Page eyebrow="My Workspace" title="My Profile">
      {/* ── Header ── */}
      <section className="pf-hero">
        <div className="pf-hero-main">
          <div className="pf-avatar-wrap">
            <div className="pf-avatar">
              {photoSrc ? <img src={photoSrc} alt={name} /> : <span aria-hidden="true">{initialsOf(name)}</span>}
            </div>
            {canPhoto && (
              <button type="button" className="pf-avatar-btn" onClick={choosePhoto} aria-label="Change photo" title="Change photo">
                <Camera size={16} />
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={pickPhoto} />
          </div>
          <div className="pf-hero-text">
            <h2 className="pf-name">{name}</h2>
            <div className="pf-role">{[p.designationName, p.departmentName].filter(Boolean).join(" · ") || "—"}</div>
            <div className="pf-chips">
              {p.employeeCode && <span className="pf-chip pf-chip-gold">{p.employeeCode}</span>}
              {p.branchName && <span className="pf-chip"><Building2 size={13} aria-hidden="true" /> {p.branchName}</span>}
              {p.reportingManagerName && <span className="pf-chip"><UserRound size={13} aria-hidden="true" /> Manager: {p.reportingManagerName}</span>}
              {p.joiningDate && <span className="pf-chip"><CalendarDays size={13} aria-hidden="true" /> Joined {formatDate(p.joiningDate)}</span>}
            </div>
          </div>
        </div>
        {(canPhoto || canEdit) && (
          <div className="pf-hero-actions">
            {canPhoto && (
              <button type="button" className="dash-btn dash-btn--quiet" onClick={choosePhoto}>
                <Camera size={15} aria-hidden="true" /> Change photo
              </button>
            )}
            {canEdit && (
              <button type="button" className="dash-btn" onClick={() => setEditing(true)}>
                <Pencil size={15} aria-hidden="true" /> Edit my details
              </button>
            )}
          </div>
        )}
      </section>

      {/* ── This month ── */}
      <section className="pf-stats" aria-label="This month">
        <div className="pf-stat"><span className="pf-stat-v pf-c-green">{att.present ?? 0}</span><span className="pf-stat-l">Present</span></div>
        <div className="pf-stat"><span className="pf-stat-v pf-c-amber">{att.late ?? 0}</span><span className="pf-stat-l">Late</span></div>
        <div className="pf-stat"><span className="pf-stat-v pf-c-orange">{att.halfDay ?? 0}</span><span className="pf-stat-l">Half day</span></div>
        <div className="pf-stat"><span className="pf-stat-v pf-c-red">{att.absent ?? 0}</span><span className="pf-stat-l">Absent</span></div>
        <div className="pf-stat"><span className="pf-stat-v pf-c-blue">{att.leave ?? 0}</span><span className="pf-stat-l">On leave</span></div>
        <div className="pf-stat"><span className="pf-stat-v">{minutesToHm(att.workedMinutes)}</span><span className="pf-stat-l">Worked</span></div>
        <div className="pf-stat"><span className="pf-stat-v">{formatNumber(leaveLeft)}</span><span className="pf-stat-l">Leave left (days)</span></div>
      </section>
      <div className="pf-muted pf-stats-note">
        {summary.month ? `${monthName(summary.month)} ${summary.year}` : "This month"}, up to today.
      </div>

      <div className="pf-grid">
        <Card title="Personal" actions={canEdit ? <Tag tone="jade">You can edit</Tag> : null}>
          <Details items={[
            ["Full name", name],
            ["Gender", p.gender],
            ["Date of birth", p.dob ? formatDate(p.dob) : null],
            ["Blood group", p.bloodGroup],
          ]} />
        </Card>

        <Card title="Contact" actions={canEdit ? <Tag tone="jade">You can edit</Tag> : null}>
          <Details items={[
            ["Mobile", p.mobile],
            ["Official email", p.officialEmail || p.email],
            ["Personal email", p.personalEmail],
          ]} />
        </Card>

        <Card title="Job details" actions={<Tag>Set by HR</Tag>}>
          <Details items={[
            ["Employee code", p.employeeCode],
            ["Department", p.departmentName],
            ["Designation", p.designationName],
            ["Branch", p.branchName],
            ["Category", p.categoryName],
            ["Employment type", p.employmentTypeName],
            ["Shift", p.shiftName ? `${p.shiftName}${p.shiftStart ? ` (${formatTime(p.shiftStart)} – ${formatTime(p.shiftEnd)})` : ""}` : null],
            ["Reporting manager", p.reportingManagerName],
            ["Joining date", p.joiningDate ? formatDate(p.joiningDate) : null],
            ["Confirmation date", p.confirmationDate ? formatDate(p.confirmationDate) : null],
            ["Status", p.status ? <Badge status={p.status} /> : null],
          ]} />
        </Card>

        <Card title="Addresses" actions={editable.includes("addresses") ? <Tag tone="jade">{addresses.length} of 2</Tag> : null}>
          {addresses.length === 0 ? (
            <p className="pf-muted">No address added yet.</p>
          ) : (
            <ul className="pf-list">
              {addresses.map((a, i) => (
                <li key={a.addressId || i}>
                  <MapPin size={15} aria-hidden="true" />
                  <div>
                    <strong>{a.addressType || "Address"}</strong>
                    <div className="pf-sub">{addressText(a) || "—"}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Emergency contacts" actions={editable.includes("emergencyContacts") ? <Tag tone="jade">{contacts.length} of 3</Tag> : null}>
          {contacts.length === 0 ? (
            <p className="pf-muted">No emergency contact added yet. Please add one.</p>
          ) : (
            <ul className="pf-list">
              {contacts.map((c, i) => (
                <li key={c.emergencyContactId || i}>
                  <Phone size={15} aria-hidden="true" />
                  <div>
                    <strong>{c.contactName}</strong>{c.relationship && <span className="pf-sub-inline"> ({c.relationship})</span>}
                    <div className="pf-sub">{[c.mobile, c.email].filter(Boolean).join(" · ") || "—"}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Bank" actions={<Tag><Lock size={11} aria-hidden="true" /> Set by HR</Tag>}>
          {bank.length === 0 ? (
            <p className="pf-muted">No bank details yet. Contact HR.</p>
          ) : (
            <ul className="pf-list">
              {bank.map((b, i) => (
                <li key={b.bankId || i}>
                  <Building2 size={15} aria-hidden="true" />
                  <div>
                    <strong>{b.bankName || "Bank"}</strong>{b.branchName && <span className="pf-sub-inline"> · {b.branchName}</span>}
                    <div className="pf-sub">
                      {[b.accountHolder, b.accountNumberMasked && `Account ${b.accountNumberMasked}`, b.ifsc && `IFSC ${b.ifsc}`, b.upiMasked && `UPI ${b.upiMasked}`]
                        .filter(Boolean).join(" · ") || "—"}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Documents" actions={<Tag><Lock size={11} aria-hidden="true" /> Set by HR</Tag>}>
          {documents.length === 0 ? (
            <p className="pf-muted">No documents yet.</p>
          ) : (
            <ul className="pf-list">
              {documents.map((d, i) => (
                <li key={d.documentId || i}>
                  <FileText size={15} aria-hidden="true" />
                  <div>
                    <strong>{d.documentType || "Document"}</strong>
                    <div className="pf-sub">
                      {[d.documentNumberMasked, d.expiryDate && `Expires ${formatDate(d.expiryDate)}`, d.hasFile ? "File kept by HR" : null]
                        .filter(Boolean).join(" · ") || "—"}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Leave balances" actions={<CardLink to="/app/ess/leave">Apply leave</CardLink>}>
        {balances.length === 0 ? (
          <Empty>No leave balances for this year yet.</Empty>
        ) : (
          <div className="hx-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))" }}>
            {balances.map((b) => <BalanceCard key={b.leaveTypeId} balance={b} />)}
          </div>
        )}
      </Card>

      <MyLetters />

      <div className="hx-row hx-muted" style={{ fontSize: ".83rem" }}>
        <Info size={14} aria-hidden="true" /> {canEdit
          ? "You can change your mobile, personal email, blood group, addresses and emergency contacts. Contact HR for anything else."
          : "Contact HR to update your details."}
      </div>

      {canEdit && (
        <ProfileEditModal
          open={editing}
          profile={p}
          onClose={() => setEditing(false)}
          onSaved={(fresh) => { if (fresh) setData(fresh); else reload(); setEditing(false); }}
        />
      )}
      {canPhoto && (
        <PhotoCropper
          open={!!photoFile}
          file={photoFile}
          onClose={() => setPhotoFile(null)}
          onDone={uploadPhoto}
        />
      )}
    </Page>
  );
}

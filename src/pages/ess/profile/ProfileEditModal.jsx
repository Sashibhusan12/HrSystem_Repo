import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal, Button, Field, Input, Select, notifySuccess } from "../../../components/hrms";
import { profileApi, profileErrors } from "../../../services/profileApi";
import {
  BLOOD_GROUPS, ADDRESS_TYPES, MAX_ADDRESSES, MAX_CONTACTS,
  emptyAddress, emptyContact, formFromProfile, buildUpdate,
} from "./profileRules";

export const ErrorList = ({ errors }) =>
  errors && errors.length > 0 ? (
    <div className="pf-errors" role="alert">
      {errors.length === 1 ? errors[0] : (
        <>
          <strong>Please fix these:</strong>
          <ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </>
      )}
    </div>
  ) : null;

/**
 * Edit the fields the employee may change (the API's `editable` list):
 * mobile, personal email, blood group, addresses (max 2), emergency contacts (max 3).
 * onSaved(profile) gets the fresh profile the API returns.
 */
export default function ProfileEditModal({ open, profile, onClose, onSaved }) {
  const editable = profile?.editable || [];
  const can = (f) => editable.includes(f);
  const [form, setForm] = useState(() => formFromProfile(profile));
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setForm(formFromProfile(profile)); setErrors([]); }
  }, [open, profile]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setItem = (list, i, key, value) =>
    setForm((f) => ({ ...f, [list]: f[list].map((x, j) => (j === i ? { ...x, [key]: value } : x)) }));
  const addItem = (list, make) => setForm((f) => ({ ...f, [list]: [...f[list], make()] }));
  const removeItem = (list, i) => setForm((f) => ({ ...f, [list]: f[list].filter((_, j) => j !== i) }));

  const save = async (e) => {
    e?.preventDefault();
    const { errors: problems, body } = buildUpdate(form, formFromProfile(profile), editable);
    if (problems.length) { setErrors(problems); return; }
    if (!body) { setErrors(["Nothing changed yet."]); return; }
    setErrors([]);
    setSaving(true);
    try {
      const fresh = await profileApi.update(body);
      notifySuccess("Your details are saved.");
      onSaved?.(fresh);
    } catch (err) {
      setErrors(profileErrors(err, "Could not save your details. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      size="lg"
      title="Edit my details"
      onClose={saving ? undefined : onClose}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="pf-edit-form" loading={saving}>Save</Button>
        </>
      )}
    >
      <form id="pf-edit-form" className="pf-form" onSubmit={save} noValidate>
        <ErrorList errors={errors} />

        <fieldset className="pf-fieldset">
          <legend>Contact</legend>
          <div className="pf-form-grid">
            {can("mobile") && (
              <Field label="Mobile" required>
                <Input type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={form.mobile}
                  onChange={(e) => set("mobile", e.target.value)} placeholder="10 digits or +country code" />
              </Field>
            )}
            {can("personalEmail") && (
              <Field label="Personal email">
                <Input type="email" autoComplete="email" maxLength={150} value={form.personalEmail}
                  onChange={(e) => set("personalEmail", e.target.value)} placeholder="Optional" />
              </Field>
            )}
            {can("bloodGroup") && (
              <Field label="Blood group">
                <Select value={form.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)}
                  placeholder="Not set" options={BLOOD_GROUPS} />
              </Field>
            )}
          </div>
        </fieldset>

        {can("addresses") && (
          <fieldset className="pf-fieldset">
            <legend>Addresses <span className="pf-count">{form.addresses.length} of {MAX_ADDRESSES}</span></legend>
            {form.addresses.length === 0 && <p className="pf-muted">No address added.</p>}
            {form.addresses.map((a, i) => (
              <div key={i} className="pf-item">
                <div className="pf-item-head">
                  <strong>Address {i + 1}</strong>
                  <Button size="sm" variant="danger" icon={Trash2} onClick={() => removeItem("addresses", i)}>Remove</Button>
                </div>
                <div className="pf-form-grid">
                  <Field label="Type" required>
                    <Select value={a.addressType} options={ADDRESS_TYPES} onChange={(e) => setItem("addresses", i, "addressType", e.target.value)} />
                  </Field>
                  <Field label="Address line 1" required style={{ gridColumn: "span 2" }}>
                    <Input maxLength={200} value={a.address1} autoComplete="address-line1" onChange={(e) => setItem("addresses", i, "address1", e.target.value)} />
                  </Field>
                  <Field label="Address line 2" style={{ gridColumn: "span 3" }}>
                    <Input maxLength={200} value={a.address2} autoComplete="address-line2" onChange={(e) => setItem("addresses", i, "address2", e.target.value)} placeholder="Optional" />
                  </Field>
                  <Field label="City">
                    <Input maxLength={100} value={a.city} autoComplete="address-level2" onChange={(e) => setItem("addresses", i, "city", e.target.value)} />
                  </Field>
                  <Field label="State">
                    <Input maxLength={100} value={a.state} autoComplete="address-level1" onChange={(e) => setItem("addresses", i, "state", e.target.value)} />
                  </Field>
                  <Field label="Country">
                    <Input maxLength={100} value={a.country} autoComplete="country-name" onChange={(e) => setItem("addresses", i, "country", e.target.value)} />
                  </Field>
                  <Field label="PIN code">
                    <Input maxLength={10} value={a.pincode} autoComplete="postal-code" inputMode="text" onChange={(e) => setItem("addresses", i, "pincode", e.target.value)} placeholder="6 digits in India" />
                  </Field>
                </div>
              </div>
            ))}
            {form.addresses.length < MAX_ADDRESSES && (
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => addItem("addresses", emptyAddress)}>Add address</Button>
            )}
          </fieldset>
        )}

        {can("emergencyContacts") && (
          <fieldset className="pf-fieldset">
            <legend>Emergency contacts <span className="pf-count">{form.emergencyContacts.length} of {MAX_CONTACTS}</span></legend>
            {form.emergencyContacts.length === 0 && <p className="pf-muted">No emergency contact added.</p>}
            {form.emergencyContacts.map((c, i) => (
              <div key={i} className="pf-item">
                <div className="pf-item-head">
                  <strong>Contact {i + 1}</strong>
                  <Button size="sm" variant="danger" icon={Trash2} onClick={() => removeItem("emergencyContacts", i)}>Remove</Button>
                </div>
                <div className="pf-form-grid">
                  <Field label="Name" required>
                    <Input maxLength={150} value={c.contactName} onChange={(e) => setItem("emergencyContacts", i, "contactName", e.target.value)} />
                  </Field>
                  <Field label="Relationship">
                    <Input maxLength={100} value={c.relationship} onChange={(e) => setItem("emergencyContacts", i, "relationship", e.target.value)} placeholder="For example Father" />
                  </Field>
                  <Field label="Mobile" required>
                    <Input type="tel" inputMode="tel" maxLength={20} value={c.mobile} onChange={(e) => setItem("emergencyContacts", i, "mobile", e.target.value)} />
                  </Field>
                  <Field label="Email" style={{ gridColumn: "span 3" }}>
                    <Input type="email" maxLength={150} value={c.email} onChange={(e) => setItem("emergencyContacts", i, "email", e.target.value)} placeholder="Optional" />
                  </Field>
                </div>
              </div>
            ))}
            {form.emergencyContacts.length < MAX_CONTACTS && (
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => addItem("emergencyContacts", emptyContact)}>Add contact</Button>
            )}
          </fieldset>
        )}

        <p className="pf-muted">Name, job, bank and ID details are changed by HR.</p>
      </form>
    </Modal>
  );
}

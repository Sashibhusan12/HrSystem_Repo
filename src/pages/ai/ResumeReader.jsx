import React, { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Button, notifyError } from "../../components/hrms";
import { aiApi } from "../../services/hrmsApi";
import "../settings/communication/communication.css";
import "./ai.css";

const LABELS = { FirstName: "first name", MiddleName: "middle name", LastName: "last name", Gender: "gender", DOB: "date of birth", Mobile: "mobile", PersonalEmail: "email" };
const names = (keys) => keys.map((k) => LABELS[k]).join(", ");

/** Reads a resume into a new employee's form. Nothing is saved until HR saves the form. */
export default function ResumeReader({ canFill, onFill }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const picker = useRef(null);

  const read = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await aiApi.readResume(file);
      const values = { FirstName: r.firstName, MiddleName: r.middleName, LastName: r.lastName, Gender: r.gender, DOB: r.dateOfBirth, Mobile: r.mobile, PersonalEmail: r.email };
      const found = Object.fromEntries(Object.entries(values).filter(([, v]) => v));
      onFill(found);
      setResult({ found: Object.keys(found), missing: Object.keys(values).filter((k) => !values[k] && k !== "MiddleName"), education: r.education, experience: r.experience });
    } catch (err) {
      notifyError(err, "Couldn't read the resume.");
    } finally {
      setBusy(false);
      if (picker.current) picker.current.value = "";
    }
  };

  return (
    <section className="hx-card ai-resume" aria-label="Fill from a resume">
      <div className="hx-row">
        <div className="ai-resume-text">
          <strong>Fill from a resume</strong>
          <span>AI copies the details into this form. Check them before you save.</span>
        </div>
        {canFill && <Button variant="ghost" icon={FileUp} loading={busy} onClick={() => picker.current.click()}>{result ? "Choose another file" : "Choose resume"}</Button>}
        <input ref={picker} type="file" hidden accept=".pdf,.docx,.txt,.jpg,.jpeg,.png" aria-label="Resume file" onChange={(e) => read(e.target.files[0])} />
      </div>
      {result && (
        <div className="ai-resume-result" role="status">
          <p>{result.found.length ? `Filled: ${names(result.found)}.` : "No personal details were found in this file."}{result.missing.length > 0 && ` Not found: ${names(result.missing)}. Enter these yourself.`}</p>
          {[["Education", result.education], ["Experience", result.experience]].map(([label, list]) => list.length > 0 && (
            <div key={label}><strong>{label}</strong><ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></div>
          ))}
          {result.education.length + result.experience.length > 0 && <p className="cs-hint">Add these yourself in the Education and Experience tabs after you save the personal details.</p>}
        </div>
      )}
    </section>
  );
}

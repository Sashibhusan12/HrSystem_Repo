import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { Page, Button, Spinner, Empty, useApi } from "../../components/hrms";
import { Letterhead, Registrations } from "../../components/hrms/Letterhead";
import { exitApi } from "../../services/hrmsApi";
import { LETTERS, longDate } from "./letterText";

/** One relieving or experience letter, as issued. Opened by HR and by the employee it belongs to. */
export default function LetterPage() {
  const { letterId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error } = useApi(() => exitApi.letter(letterId), [letterId], { silent: true });
  const title = LETTERS[data?.letterType]?.title || "Letter";
  const company = data?.company || {};

  // Browsers use the page title as the PDF file name.
  useEffect(() => {
    if (!data) return undefined;
    const before = document.title;
    document.title = `${title} ${data.recipientName}`;
    return () => { document.title = before; };
  }, [data, title]);

  return (
    <Page
      title={title}
      subtitle={data?.recipientName}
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
        <Empty>This letter could not be loaded. It may have been withdrawn.</Empty>
      ) : (
        <div className="hx-print-area">
          <article className="ps-sheet ps-letter" aria-label={title}>
            <header className="ps-head"><Letterhead company={company} /></header>
            <div className="ps-letter-meta">
              <span>Reference: {data.referenceNo}</span>
              <span>Date: {longDate(data.issueDate)}</span>
            </div>
            <h2>{title}</h2>
            <div className="ps-letter-body">{data.body}</div>
            <div className="ps-sign">
              <span>For {company.legalName || company.name || "the company"}</span>
              <div className="ps-sign-space" />
              <strong>{data.signatoryName}</strong>
              <span>{data.signatoryTitle}</span>
            </div>
            {company.cin && <footer className="ps-foot"><Registrations items={[["CIN", company.cin]]} /></footer>}
          </article>
        </div>
      )}
    </Page>
  );
}

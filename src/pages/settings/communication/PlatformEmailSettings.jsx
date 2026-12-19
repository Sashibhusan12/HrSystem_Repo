import React from "react";
import { Page } from "../../../components/hrms";
import { platformMailApi } from "../../../services/hrmsApi";
import MailServerForm from "./MailServerForm";

export default function PlatformEmailSettings() {
  return (
    <Page
      eyebrow="Platform"
      title="Default mail server"
      subtitle="Companies that haven't set up their own mail server send email through this account. It also sends login codes and password-reset emails for everyone."
    >
      <MailServerForm
        api={platformMailApi}
        testHint="Check that the saved settings work. Login codes and password resets depend on this server, so test after every change."
      />
    </Page>
  );
}

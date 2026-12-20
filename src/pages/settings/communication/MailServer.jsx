import React from "react";
import { Page } from "../../../components/hrms";
import { commSettingsApi } from "../../../services/hrmsApi";
import MailServerForm from "./MailServerForm";

const companyMailApi = {
  get: commSettingsApi.mailServer,
  save: commSettingsApi.saveMailServer,
  test: commSettingsApi.testMailServer,
  queueStatus: commSettingsApi.queueStatus,
};

export default function MailServer() {
  return (
    <Page
      eyebrow="Communication"
      title="Mail server"
      subtitle="Your company's own mail account. Emails for leave, birthdays, announcements and meetings go out from it."
    >
      <MailServerForm api={companyMailApi} showPlatformNotice />
    </Page>
  );
}

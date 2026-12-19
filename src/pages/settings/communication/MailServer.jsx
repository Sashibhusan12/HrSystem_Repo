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
      subtitle="Emails for leave, birthdays and meetings go out from this account."
    >
      <MailServerForm api={companyMailApi} showPlatformNotice />
    </Page>
  );
}

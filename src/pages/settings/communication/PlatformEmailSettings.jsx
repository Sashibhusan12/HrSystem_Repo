import React, { useState } from "react";
import { Page, Tabs } from "../../../components/hrms";
import { platformMailApi } from "../../../services/hrmsApi";
import MailServerForm from "./MailServerForm";
import { TemplatesPanel } from "./EmailTemplates";
import EmailLog from "./EmailLog";
import "../../subscription/subscription.css";

const TABS = [
  { value: "server", label: "Mail server" },
  { value: "messages", label: "Subscription emails" },
  { value: "log", label: "Email log" },
];

export default function PlatformEmailSettings() {
  const [tab, setTab] = useState("server");
  return (
    <Page
      eyebrow="Platform"
      title="Platform email"
      subtitle="This account sends login codes, password-reset emails and subscription emails. Companies that haven't set up their own mail server also send through it."
    >
      <div className="sub-sms">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        {tab === "server" ? (
          <MailServerForm
            api={platformMailApi}
            testHint="Check that the saved settings work. Login codes and password resets depend on this server, so test after every change."
          />
        ) : tab === "messages" ? <TemplatesPanel api={platformMailApi} /> : <EmailLog platform />}
      </div>
    </Page>
  );
}

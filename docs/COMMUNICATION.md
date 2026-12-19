# Chat, meetings and email

How the realtime and email features fit together, and what to set up per environment.

## What's included

| Feature | Where | Notes |
| --- | --- | --- |
| Live notifications | Bell in the top bar | Pushed over SignalR (`/hubs/realtime`); falls back to polling when disconnected. |
| Chat | `/app/chat` (menu 59) | 1:1 and group chats with any colleague in the same company, plus files, read receipts, typing and online status. |
| Meetings | `/app/meetings` (menu 60) | Auto video room (Jitsi), or paste your own Meet/Zoom/Teams link. Invites carry an `.ics` calendar file. |
| Mail server | `/app/settings/mail-server` (menu 62) | SMTP per company. The password is stored encrypted. |
| Email templates | `/app/settings/email-templates` (menu 63) | Turn each email on/off, edit the text with `{{Placeholders}}`, preview, reset. |
| Email log | `/app/settings/email-log` (menu 64) | Every email with its status, plus resend. |
| Meetings & chat settings | `/app/settings/communication` (menu 65) | App address used in links, time zone, video server, chat file size limit. |
| Platform email | `/app/superadmin/email-settings` | SuperAdmin's default SMTP account, used by companies without their own. Has no menu entry yet; add one from the Menus screen if wanted. |

Menus 61–65 are granted to Admin (role 2). Chat and Meetings are granted to roles 2–5. Access can be changed from Menu Permissions; the settings APIs follow the same grants.

## Who gets which email

- **Leave applied:** the reporting manager (with a link to approvals), and HR with Admin in CC. If there's no HR, Admin is the recipient.
- **Leave cancelled:** the manager, HR, and the employee if someone else cancelled it. Admin is in CC and the person who cancelled is left out.
- **Leave approved/rejected:** the employee, with the manager in CC.
- **Birthday:** a wish to the employee, and an announcement to everyone else in BCC. Sent once a day after each company's chosen hour.
- **Meetings:** invite, update and cancellation emails to participants, and a reminder 10 minutes before.

## How email is sent

1. The app writes the email to `HR_MAIL_LOG` (the outbox) and puts its id on the RabbitMQ queue `hrms.mail`.
2. A background consumer sends it with the company's SMTP server. If the company has none, it uses the platform server, then `SmtpSettings` in appsettings.
3. Failures retry 3 times (after 1, then 5 minutes). If RabbitMQ is down, a once-a-minute sweep sends due emails directly, so nothing is lost.

## Setup checklist

- **Database:** run `HRMS.API/Database/005_realtime_chat_mail_meetings.sql` (idempotent). It's already applied on the local `HRMS` database.
- **RabbitMQ:** needs a broker on `localhost:5672` (see the `RabbitMq` section in appsettings). Set `"Enabled": false` to run without it; the sweep then sends emails directly.
- **Mail server:** each company should enter its own SMTP account under Communication Settings → Mail Server and press **Send test email**. Gmail and Outlook need an app password.
- **App address:** set it under Meetings & Chat so links in emails point at the real site, not `localhost`.
- **Video rooms:** on the public `meet.jit.si`, the first person to join may have to sign in to start the room. Point the video server at your own Jitsi install to avoid that.
- **Chat files:** stored under `Storage:ChatRoot`, or `%LOCALAPPDATA%/HRMS/chat-files` if that isn't set. Include this folder in backups.
- **Dev proxy:** `src/setupProxy.js` forwards `/hubs` with WebSockets enabled.

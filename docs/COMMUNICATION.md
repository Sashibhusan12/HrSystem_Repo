# Chat, meetings, email, SMS and subscriptions

How these features fit together, and what to set up per environment.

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
| SMS settings | `/app/settings/sms` | SMS account per company, message texts and SMS log. The key is stored encrypted. |
| Subscription | `/app/subscription` | Company Admin only: plan, last day, buy, renew or ask the SuperAdmin. Shows only when the SuperAdmin ticks **My Subscription** for the company's Admin under Menu Permissions. |
| Platform email | `/app/superadmin/email-settings` | SuperAdmin only: platform SMTP account, subscription email texts and their log. Also used by companies without their own account. |
| Platform SMS | `/app/superadmin/sms-settings` | SuperAdmin only: sends subscription messages. Companies never use it. |
| Subscriptions | `/app/superadmin/subscriptions` | SuperAdmin only: plan and last day of each company, plan requests, payments. |
| Payment settings | `/app/superadmin/payment-settings` | SuperAdmin only: demo payment, Razorpay, or no online payment. |

Menus 61–65 are granted to Admin (role 2). Chat and Meetings are granted to roles 2–5. Access can be changed from Menu Permissions; the settings APIs follow the same grants.

## Who gets which email

- **Leave applied:** the reporting manager (with a link to approvals), and HR with Admin in CC. If there's no HR, Admin is the recipient.
- **Leave cancelled:** the manager, HR, and the employee if someone else cancelled it. Admin is in CC and the person who cancelled is left out.
- **Leave approved/rejected:** the employee, with the manager in CC.
- **Birthday:** a wish to the employee, and an announcement to everyone else in BCC. Sent once a day after each company's chosen hour.
- **Meetings:** invite, update and cancellation emails to participants, and a reminder 10 minutes before.
- **Subscription (from the platform account):** to the company's Admin logins, or the company email if there are none. One reminder a day from 7 days before the last day until one month after it, stopping when the plan is renewed. Also a confirmation after a payment or approval, and a note when a request is rejected. New requests go to the SuperAdmin.

## Who gets which SMS

Nothing is sent until an account is saved and switched on.

- **From the company's account:** leave applied (manager and HR), leave approved or rejected (employee), birthday wish (employee), announcement (off by default).
- **From the platform's account:** subscription ending, ended and confirmed (company Admin).
- Birthday and announcement SMS go out from 09:00 to 21:00 in the company's time zone. An SMS that may already have gone out is never sent again.
- Providers: Demo (log only), Fast2SMS, MSG91, Twilio, or a custom HTTPS address. In India each text needs a registered DLT template ID.

## Subscription rules

- The price, length and employee limit are copied from the plan on the server. The browser only sends the plan id.
- A new period starts the day after the current last day, or today if the plan has ended or has no end date.
- Companies that existed before this feature have no end date, so they get no reminders until the SuperAdmin sets one or they buy a plan.
- An ended plan does not block sign-in or any feature.
- **Demo payment is the default and adds the plan without money.** Switch to Razorpay or no online payment before real customers use the system.
- Razorpay payments are accepted only after the signature and amount are checked on the server. If the window closes early, the Admin can press Check payment.

## How email is sent

1. The app writes the email to `HR_MAIL_LOG` (the outbox) and puts its id on the RabbitMQ queue `hrms.mail`.
2. A background consumer sends it with the company's SMTP server. If the company has none, it uses the platform server, then `SmtpSettings` in appsettings.
3. Failures retry 3 times (after 1, then 5 minutes). If RabbitMQ is down, a once-a-minute sweep sends due emails directly, so nothing is lost.

## Setup checklist

- **Database:** run `HRMS.API/Database/005_realtime_chat_mail_meetings.sql` (idempotent). It's already applied on the local `HRMS` database.
- **Database, subscriptions and SMS:** run `HRMS.API/Database/010_subscriptions_sms.sql` (idempotent) **before** starting this version of the API. Then run `011_subscription_menu.sql`, which adds the My Subscription menu without granting it. `010_subscriptions_sms_rollback.sql` undoes 010 and deletes the subscription, payment and SMS records.
- **RabbitMQ:** needs a broker on `localhost:5672` (see the `RabbitMq` section in appsettings). Set `"Enabled": false` to run without it; the sweep then sends emails directly.
- **Mail server:** each company should enter its own SMTP account under Communication Settings → Mail Server and press **Send test email**. Gmail and Outlook need an app password.
- **App address:** set it under Meetings & Chat so links in emails point at the real site, not `localhost`.
- **Video rooms:** on the public `meet.jit.si`, the first person to join may have to sign in to start the room. Point the video server at your own Jitsi install to avoid that.
- **Chat files:** stored under `Storage:ChatRoot`, or `%LOCALAPPDATA%/HRMS/chat-files` if that isn't set. Include this folder in backups.
- **Dev proxy:** `src/setupProxy.js` forwards `/hubs` with WebSockets enabled.

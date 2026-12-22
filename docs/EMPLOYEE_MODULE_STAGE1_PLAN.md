# Employee module — Stage 1 plan

Status: **waiting for approval**. No code, no SQL, nothing run.
Screen demo: https://claude.ai/artifact/7v7Tm375KXUVD3tr2ZTzEp (private to you).

## 1. What I found in the project

| Part | What it is |
|---|---|
| Backend | .NET 8 Web API + **Dapper** (not EF Core), SQL Server. Projects HRMS.API, HRMS.Dal, HRMS.Modal. |
| Website | React (Create React App), jade/pine green theme with light and dark mode. |
| Phone app | Expo React Native (Staffique APK), green and gold. |
| Tenants | Every table has `TenantId`. TenantId, UserId and role always come from the JWT, never from the client (`HrmsControllerBase`). |
| Roles | 1 SuperAdmin, 2 Admin, 3 HR, 4 Employee, 5 Manager. Manager = role 5 or anyone with direct reports (`ReportingManagerId`). |
| Audit columns | `CreatedBy`, `CreatedOn`, `ModifiedBy`, `ModifiedOn` (+ `IsActive`, `IsDeleted`). Keys are GUIDs. |
| SQL scripts | `HRMS.API/Database/NNN_name.sql`, idempotent, with `NNN_name_rollback.sql` from 006 on. Next number: **013**. |
| Tests | No test project yet. |

### What already exists for each feature

| Feature | Already there | Missing |
|---|---|---|
| A. Login | Password login, email code (OTP), forgot/reset password, change password, JWT with expiry, "left the company" block, sign-in screens on web and app | Lockout after wrong tries, rate limit on OTP, forgot-password says "email not found" (shows which emails exist), OTP uses a weak random number, no "session about to end" warning |
| B. Check-in/out | Check-in and check-out with face check + geo-fence, server time, today card, late/half-day rules | **Only one check-in and one check-out per day** (unique row per day). No sessions, no auto-close of a forgotten check-out, no correction request. Time is the server's clock, not the company time zone. Face check cannot be turned off. `AutoCheckout`, `AbsentAfterMinutes`, `EarlyExitMinutes` are saved but never used. |
| C. History | Month calendar codes (P, L, HD, A, LV, H, WO) and summary on web and app | Sessions per day, date range and status filters, list view, Excel/PDF export from the server |
| D. Holidays | HR adds/edits holidays (one branch or all), types as free text, optional flag, upcoming holidays on the dashboard | No delete, no "several branches", no year view for employees, the upcoming list ignores the employee's branch |
| E. Leave | Types per company, balances, apply (range or half day), overlap check, balance check, holidays and weekly offs not counted, manager/HR approve or reject with remarks, notifications (app + email + SMS), cancel, yearly allocation with carry-forward (HR clicks a button) | Attachment, first/second half, back-dated rule, carry-forward limit, automatic yearly reset, comp-off earning. No leave types are pre-created. |
| F. Profile | Employee sees basic details; HR edits everything | Employee cannot see own address, bank, emergency contact. No blood group. Photo is stored inside the database (base64) with only a weak type check and a 5 MB limit. |
| G. Dashboard | Greeting, today, leave balance, upcoming holidays, pending requests, last payslip, team waiting | Hours this week, branch-correct next holiday |

**So this plan improves the existing pages and APIs. It does not build a second attendance or leave system.**

## 2. Database plan (Stage 2 scripts, not run)

New script pair: `013_employee_module.sql` + `013_employee_module_rollback.sql`. Only **new tables and new nullable columns**; nothing renamed or removed.

| Change | Why |
|---|---|
| New table `HR_ATTENDANCE_SESSION` (SessionId, TenantId, EmployeeId, AttendanceId, AttendanceDate, CheckInAt, CheckOutAt, Minutes, CloseReason `User/Auto/HR`, IsMissedCheckout, in/out latitude, longitude, accuracy, distance, face distance, photo, Source, audit columns). Index `(TenantId, EmployeeId, AttendanceDate)`. Filtered unique index: one **open** session per employee. | Many check-ins per day. The existing `HR_ATTENDANCE` day row stays as the **day summary** (first in, last out, total minutes, status), so payroll, reports and the AI tools keep working unchanged. |
| New table `HR_ATTENDANCE_CORRECTION` (RequestId, TenantId, EmployeeId, AttendanceDate, SessionId, RequestedIn, RequestedOut, Reason, Status, ApproverId, ApprovedOn, ApproverRemarks, audit). Index `(TenantId, Status, AttendanceDate)` and `(TenantId, EmployeeId, AttendanceDate)`. | "Missed check-out" corrections. |
| New table `HR_HOLIDAY_BRANCH` (TenantId, HolidayId, BranchId). | A holiday for several chosen branches. No rows = all branches, as today. |
| New table `HR_LEAVE_ATTACHMENT` (AttachmentId, TenantId, LeaveRequestId, FileName, ContentType, SizeBytes, StoredName, audit). | Leave attachments, stored outside the website folder like chat files. |
| `HR_LEAVE_REQUEST` + `HalfDaySession` (First/Second, nullable). | First half / second half. |
| `HR_LEAVE_TYPE` + `AllowBackDatedDays` (int, null = not allowed), `CarryForwardMax` (decimal, null = no limit), `AttachmentAfterDays` (int, null = never required), `IsCompOff` (bit, default 0). | Leave rules per type. |
| New table `HR_COMPOFF_CREDIT` (CreditId, TenantId, EmployeeId, WorkedOn, Days, ExpiresOn, Status, ApproverId, audit). *Only if you choose comp-off (question 1).* | Comp-off earned by working on a holiday or weekly off. |
| `HR_EMPLOYEE` + `BloodGroup` (nvarchar(5), nullable), `PhotoFile` (nullable). | Profile. |
| Settings use the existing `HR_TENANT_SETTING` key/value table (no new table): `Attendance.FaceRequired`, `Attendance.LocationRequired`, `Attendance.MultipleSessions`, `Attendance.AutoCloseAt`, `Attendance.CorrectionBackDays`. **Defaults keep today's behaviour** (face on, location on). | Admin switches. |
| New `Menus` rows for the new pages + `RoleMenuPermissions`, the same way 010/011 did it. | Menu Permissions. |

## 3. API plan (Stage 3)

All on the existing controllers and base class. Employee and tenant always from the token. "My" endpoints never take an employee id (stops IDOR).

| Area | Endpoints |
|---|---|
| Check-in/out | `POST Attendance/my/check-in`, `my/check-out` (same paths; now open/close a session). `GET my/today` adds `sessions[]`, `openSession`, `workedMinutes`. Times from the company time zone (IST by default). Blocks: already checked in (409), check-out with nothing open (409). |
| Day detail | `GET Attendance/my/day/{date}` → sessions and total. |
| History | `GET Attendance/my/history?from&to&status&page` (list), `GET my/month` (existing, adds total hours), `GET my/export?from&to&format=xlsx` |
| Corrections | `POST Attendance/my/corrections`, `GET my/corrections`, `GET corrections?status` (manager: own team, HR: all), `POST corrections/{id}/approve|reject` |
| Auto-close | A new task in the existing `CommunicationScheduler` (runs every minute): closes sessions still open at the company's close time, marks them Missed, notifies the employee. |
| Holidays | `GET Holidaycalendar/my?year` (my branch only), `DELETE Holidaycalendar/{id}` (HR, soft delete), create/update accept `branchIds[]`. |
| Leave | `apply` accepts `halfDaySession`; `POST Leave/requests/{id}/attachments` (multipart), `GET …/attachments/{id}` (owner, their manager, HR only); back-dated and carry-forward limits checked on the server; yearly reset job (if you choose automatic, question 6). |
| Profile | `GET Ess/profile` (all details; bank account and ID numbers masked except last 4), `PUT Ess/profile` (only allowed fields, question 5), `POST Ess/profile/photo` (jpg/png, max 2 MB, checked by file bytes, not only the name; stored outside the website folder), `GET Ess/profile/photo`. |
| Dashboard | `GET Ess/dashboard` adds `hoursThisWeek`, `openSession`, branch-correct `nextHoliday`, `pendingCorrections`. |
| Login hardening | Lockout after 5 wrong passwords for 15 minutes, rate limit on login/OTP/forgot, secure random OTP, forgot-password always answers "If this email exists, we sent a link". (Question 7.) |

Every API: server-side checks with clear messages, role checks, parameters only (no SQL built from text), file type checked by content. CSRF: the app uses a token in the header, not cookies, so CSRF does not apply; I will keep it that way.

## 4. Screens (Stages 4 and 5)

| Screen | Website | Phone app |
|---|---|---|
| Sign in | Existing page, add lockout message and "session ending" warning | Existing new Staffique screen |
| Home / dashboard | Update `EssDashboard` | Big check-in button, live clock, sessions timeline (demo: Home) |
| Attendance | Update `MyAttendance`: filters, calendar or list, day panel, Excel/PDF (demo: Website attendance) | Calendar + day sheet (demo: Attendance) |
| Corrections | New HR "Attendance review" page (demo: Website HR) | "Ask HR to correct" from a day |
| Holidays | Update `Holidaycalendar` (several branches, delete) + employee year view | New Holidays tab (demo: Holidays) |
| Leave | Update `MyLeave` / `LeaveModals`: half, attachment | Balance cards + apply (demo: Leave) |
| Profile | Update `MyProfile`: all details, photo crop | New Profile tab (demo: Profile) |

Phone bottom bar for **Employee** and **Manager**: Home, Attendance, Leave, Holidays, Profile. HR and Admin keep Home, Menu, Alerts, Me (question 8).

## 5. Tests (Stage 6)

New `HRMS.Tests` (xUnit). The hours, leave-days and balance maths move into small pure classes (same results as now) so they can be tested: sessions summed, overlapping or open sessions, midnight shift, late/half-day; leave days with holidays/weekly offs/half days; balance and carry-forward limits; every validation rule. Excel report of the results.

## 6. Questions — please answer before Stage 2

1. **Leave types:** which ones? (SL, CL, EL, Comp-off, Loss of Pay, others?) And should a script create them for **every company**, or only show HR a "create default types" button?
2. **Breaks with many sessions:** today the shift break (`BreakMinutes`) is taken off the day. With many sessions, the gaps are the breaks. Recommended: **add up the sessions only, and stop taking off the shift break**.
3. **Forgotten check-out:** close the open session at **shift end** (count hours up to shift end) or at **midnight with 0 hours** until corrected? Recommended: shift end, marked Missed.
4. **Back-dated leave:** allowed per leave type for N days (for example Sick 7 days, others none)?
5. **What can an employee change on their own profile?** Recommended: photo, mobile, personal email, address, emergency contact, blood group. HR changes the rest.
6. **Yearly leave reset:** automatic on 1 January, or HR clicks "Allocate" as today?
7. **Login hardening (lockout, rate limit, safer forgot-password):** add it? It changes the login behaviour a little.
8. **Phone bottom bar:** the 5 tabs only for Employee and Manager (recommended), or for everyone?
9. **Comp-off:** earned by working on a holiday/weekly off and approved by HR, expires after 90 days? Or not needed?

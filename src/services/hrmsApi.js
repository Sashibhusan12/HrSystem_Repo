import http from "./http";

/**
 * Phase 2 API client. One function per endpoint in
 * HRMS/docs/API_PHASE2.md. Every function resolves to the response body
 * and rejects with the axios error (use errorMessage() from ./http).
 */
const get = (url, params) => http.get(url, { params }).then((r) => r.data);
const post = (url, body) => http.post(url, body ?? {}).then((r) => r.data);
const put = (url, body) => http.put(url, body ?? {}).then((r) => r.data);
const del = (url) => http.delete(url).then((r) => r.data);

/** Drop empty-string / null / undefined params so the API sees them as absent. */
const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));

// ── Lookups ───────────────────────────────────────────────────────────────
export const lookupsApi = {
  masters: () => get("/Lookups/masters"),
  employees: (activeOnly = true) => get("/Lookups/employees", { activeOnly }),
};

// ── Audit and error logs ──────────────────────────────────────────────────
export const logsApi = {
  /** params: { search, module, from, to, page, pageSize } → { items, totalCount, page, totalPages } */
  audit: (params) => get("/Logs/audit", clean(params)),
  auditModules: () => get("/Logs/audit/modules"),
  /** SuperAdmin only. */
  errors: (params) => get("/Logs/errors", clean(params)),
  error: (id) => get(`/Logs/errors/${id}`),
};

// ── Employee Master ───────────────────────────────────────────────────────
const sub = (name, idName) => ({
  list: (employeeId) => get(`/EmployeeMaster/GetEmployee${name}/${employeeId}`),
  create: (body) => post(`/EmployeeMaster/CreateEmployee${singular(name)}`, body),
  update: (body) => put(`/EmployeeMaster/UpdateEmployee${singular(name)}`, body),
  remove: (id) => del(`/EmployeeMaster/DeleteEmployee${singular(name)}/${id}`),
  idName,
});
function singular(name) {
  const map = {
    Addresses: "Address",
    BankDetails: "BankDetail",
    EmergencyContacts: "EmergencyContact",
    Education: "Education",
    Experience: "Experience",
    Documents: "Document",
    Assets: "Asset",
  };
  return map[name] || name;
}

export const employeeApi = {
  /** body: { pageNumber, pageSize (≤100), search, departmentId, branchId, status, joiningYear }
   *  → { data, pageNumber, pageSize, totalRecords, totalPages } (see services/paging.js) */
  search: (body) => post("/EmployeeMaster/GetEmployees", clean(body)),
  getById: (employeeId) => get(`/EmployeeMaster/GetEmployeeById/${employeeId}`),
  create: (body) => post("/EmployeeMaster/CreateEmployee", body),
  update: (body) => put("/EmployeeMaster/UpdateEmployee", body),
  remove: (employeeId) => del(`/EmployeeMaster/DeleteEmployee/${employeeId}`),
  createLogin: (body) => post("/EmployeeMaster/CreateLogin", body),
  changeLoginRole: (body) => put("/EmployeeMaster/ChangeLoginRole", body),
  address: sub("Addresses", "addressId"),
  bank: sub("BankDetails", "bankId"),
  emergency: sub("EmergencyContacts", "emergencyContactId"),
  education: sub("Education", "educationId"),
  experience: sub("Experience", "experienceId"),
  documents: sub("Documents", "documentId"),
  assets: sub("Assets", "assetId"),
};

// ── Attendance ────────────────────────────────────────────────────────────
export const attendanceApi = {
  daily: (params) => get("/Attendance/daily", clean(params)),
  mark: (body) => post("/Attendance/mark", body),
  bulkMark: (body) => post("/Attendance/bulk-mark", body),
  remove: (attendanceId) => del(`/Attendance/${attendanceId}`),
  register: (params) => get("/Attendance/register", clean(params)),
  myToday: () => get("/Attendance/my/today"),
  /** body: { latitude, longitude, accuracy, descriptor: number[128], photo: dataURL } */
  checkIn: (body) => post("/Attendance/my/check-in", body),
  checkOut: (body) => post("/Attendance/my/check-out", body),
  myMonth: (year, month) => get("/Attendance/my/month", { year, month }),
  /** Employee enrolls their own face — first time only. body: { descriptor, photo } */
  enrollMyFace: (body) => post("/Attendance/my/face", body),
  // Face + office location (HR)
  geoFences: () => get("/Attendance/geo-fences"),
  updateGeoFence: (branchId, body) => put(`/Attendance/geo-fences/${branchId}`, body),
  faces: () => get("/Attendance/faces"),
  face: (employeeId) => get(`/Attendance/faces/${employeeId}`),
  enrollFace: (employeeId, body) => post(`/Attendance/faces/${employeeId}`, body),
  removeFace: (employeeId) => del(`/Attendance/faces/${employeeId}`),
  evidence: (attendanceId) => get(`/Attendance/${attendanceId}/evidence`),
};

// ── Leave & encashment ────────────────────────────────────────────────────
export const leaveApi = {
  /** params: { status, employeeId, leaveTypeId, departmentId, fromDate, toDate, search, pageNumber, pageSize }
   *  → { data, pageNumber, pageSize, totalRecords, totalPages } */
  requests: (params) => get("/Leave/requests", clean(params)),
  /** params: { status, search, pageNumber, pageSize } → same paged shape as requests. */
  teamRequests: (params = {}) => get("/Leave/team-requests", clean(params)),
  calculateDays: (params) => get("/Leave/calculate-days", clean(params)),
  apply: (body) => post("/Leave/apply", body),
  approve: (id, remarks) => post(`/Leave/requests/${id}/approve`, { remarks }),
  reject: (id, remarks) => post(`/Leave/requests/${id}/reject`, { remarks }),
  cancel: (id) => post(`/Leave/requests/${id}/cancel`),
  balances: (params) => get("/Leave/balances", clean(params)),
  allocate: (body) => post("/Leave/balances/allocate", body),
  updateBalance: (id, body) => put(`/Leave/balances/${id}`, body),
  myBalances: (year) => get("/Leave/my/balances", clean({ year })),
  myRequests: (year) => get("/Leave/my/requests", clean({ year })),
  encashments: (params) => get("/Leave/encashments", clean(params)),
  myEncashments: () => get("/Leave/my/encashments"),
  encashmentQuote: (params) => get("/Leave/encashments/quote", clean(params)),
  requestEncashment: (body) => post("/Leave/encashments", body),
  approveEncashment: (id, remarks) => post(`/Leave/encashments/${id}/approve`, { remarks }),
  rejectEncashment: (id, remarks) => post(`/Leave/encashments/${id}/reject`, { remarks }),
};

// ── Payroll ───────────────────────────────────────────────────────────────
export const payrollApi = {
  structures: (params) => get("/Payroll/structures", clean(params)),
  employeeStructure: (employeeId) => get(`/Payroll/structures/employee/${employeeId}`),
  saveStructure: (body) => post("/Payroll/structures", body),
  process: (year, month) => post("/Payroll/runs/process", { year, month }),
  runs: (year) => get("/Payroll/runs", clean({ year })),
  run: (runId) => get(`/Payroll/runs/${runId}`),
  register: (runId) => get(`/Payroll/runs/${runId}/register`),
  lock: (runId) => post(`/Payroll/runs/${runId}/lock`),
  deleteRun: (runId) => del(`/Payroll/runs/${runId}`),
  payslip: (payslipId) => get(`/Payroll/payslips/${payslipId}`),
  myPayslips: () => get("/Payroll/my/payslips"),
};

// ── Dashboards / self service ─────────────────────────────────────────────
export const dashboardApi = {
  hrSummary: () => get("/HrDashboard/summary"),
};

export const essApi = {
  me: () => get("/Ess/me"),
  dashboard: () => get("/Ess/dashboard"),
  /** Manager dashboard: { team, pending, pendingTotal, upcomingLeave } */
  team: () => get("/Ess/team"),
};

// ── Notifications ─────────────────────────────────────────────────────────
export const notificationsApi = {
  feed: (take = 30) => get("/Notifications", { take }),
  unreadCount: () => get("/Notifications/unread-count"),
  markRead: (id) => post(`/Notifications/${id}/read`),
  markAllRead: () => post("/Notifications/read-all"),
  remove: (id) => del(`/Notifications/${id}`),
};

// ── Announcements ─────────────────────────────────────────────────────────
export const announcementsApi = {
  active: () => get("/Announcements"),
  manage: () => get("/Announcements/manage"),
  highlights: () => get("/Announcements/highlights"),
  create: (body) => post("/Announcements", body),
  update: (id, body) => put(`/Announcements/${id}`, body),
  remove: (id) => del(`/Announcements/${id}`),
};

// ── Chat (docs/COMMUNICATION.md) ──────────────────────────────────────────
export const chatApi = {
  directory: (search) => get("/Chat/directory", clean({ search })),
  online: () => get("/Chat/online"),
  unreadCount: () => get("/Chat/unread-count"),
  conversations: () => get("/Chat/conversations"),
  conversation: (id) => get(`/Chat/conversations/${id}`),
  openDirect: (userId) => post(`/Chat/direct/${userId}`),
  createGroup: (body) => post("/Chat/groups", body),
  renameGroup: (id, name) => put(`/Chat/groups/${id}/name`, { name }),
  addMembers: (id, userIds) => post(`/Chat/groups/${id}/members`, { userIds }),
  removeMember: (id, userId) => del(`/Chat/groups/${id}/members/${userId}`),
  messages: (id, before, take = 50) => get(`/Chat/conversations/${id}/messages`, clean({ before, take })),
  send: (id, body, clientId) => post(`/Chat/conversations/${id}/messages`, { body, clientId }),
  sendFile: (id, file, caption, clientId, onProgress) => {
    const form = new FormData();
    form.append("file", file);
    if (caption) form.append("caption", caption);
    if (clientId) form.append("clientId", clientId);
    return http
      .post(`/Chat/conversations/${id}/files`, form, {
        onUploadProgress: (e) => onProgress && e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
      })
      .then((r) => r.data);
  },
  deleteMessage: (messageId) => del(`/Chat/messages/${messageId}`),
  markRead: (id) => post(`/Chat/conversations/${id}/read`),
  /** Files and photos need the auth header, so fetch them as blobs. */
  fileBlob: (attachmentId) => http.get(`/Chat/files/${attachmentId}`, { responseType: "blob" }).then((r) => r.data),
  photoBlob: (userId) => http.get(`/Chat/people/${userId}/photo`, { responseType: "blob" }).then((r) => r.data),
};

// ── Meetings ──────────────────────────────────────────────────────────────
export const meetingsApi = {
  list: (scope = "upcoming") => get("/Meetings", { scope }),
  get: (id) => get(`/Meetings/${id}`),
  create: (body) => post("/Meetings", body),
  update: (id, body) => put(`/Meetings/${id}`, body),
  cancel: (id) => post(`/Meetings/${id}/cancel`),
  respond: (id, response) => post(`/Meetings/${id}/respond`, { response }),
};

// ── Communication settings (company Admin; access follows Menu Permissions) ─
export const commSettingsApi = {
  mailServer: () => get("/CommunicationSettings/mail-server"),
  saveMailServer: (body) => put("/CommunicationSettings/mail-server", body),
  testMailServer: (to) => post("/CommunicationSettings/mail-server/test", { to }),
  queueStatus: () => get("/CommunicationSettings/queue-status"),
  templates: () => get("/CommunicationSettings/templates"),
  saveTemplate: (key, body) => put(`/CommunicationSettings/templates/${key}`, body),
  resetTemplate: (key) => post(`/CommunicationSettings/templates/${key}/reset`),
  previewTemplate: (key, body) => post(`/CommunicationSettings/templates/${key}/preview`, body),
  log: (params) => get("/CommunicationSettings/log", clean(params)),
  logSummary: () => get("/CommunicationSettings/log/summary"),
  logItem: (id) => get(`/CommunicationSettings/log/${id}`),
  resend: (id) => post(`/CommunicationSettings/log/${id}/resend`),
  general: () => get("/CommunicationSettings/general"),
  saveGeneral: (body) => put("/CommunicationSettings/general", body),
  timeZones: () => get("/CommunicationSettings/time-zones"),
};

// ── Platform mail server (SuperAdmin) ─────────────────────────────────────
export const platformMailApi = {
  get: () => get("/PlatformMail"),
  save: (body) => put("/PlatformMail", body),
  test: (to) => post("/PlatformMail/test", { to }),
  queueStatus: () => get("/PlatformMail/queue-status"),
};

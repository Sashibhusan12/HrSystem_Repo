import http from "./http";

/**
 * Leave and holiday calls added in Stage 3 (see HRMS/docs/API_EMPLOYEE_LEAVE.md).
 * Older leave calls stay in hrmsApi.js (leaveApi). Every function resolves to the
 * response body and rejects with the axios error (use errorMessage() from ./http).
 */
const get = (url, params) => http.get(url, { params }).then((r) => r.data);
const post = (url, body) => http.post(url, body ?? {}).then((r) => r.data);
const put = (url, body) => http.put(url, body ?? {}).then((r) => r.data);
const del = (url) => http.delete(url).then((r) => r.data);

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));

// ── Leave attachments and comp-off ────────────────────────────────────────
export const leaveExtraApi = {
  attachments: (requestId) => get(`/Leave/requests/${requestId}/attachments`),
  uploadAttachment: (requestId, file) => {
    const form = new FormData();
    form.append("file", file);
    return http.post(`/Leave/requests/${requestId}/attachments`, form).then((r) => r.data);
  },
  /** Resolves to a Blob (the request needs the token, so no plain links). */
  downloadAttachment: (requestId, attachmentId) =>
    http.get(`/Leave/requests/${requestId}/attachments/${attachmentId}`, { responseType: "blob" }).then((r) => r.data),
  deleteAttachment: (requestId, attachmentId) => del(`/Leave/requests/${requestId}/attachments/${attachmentId}`),

  /** body: { workedOn: "YYYY-MM-DD", days: 0.5 | 1, reason } */
  requestCompOff: (body) => post("/Leave/compoff", body),
  myCompOff: () => get("/Leave/my/compoff"),
  /** params: { status, pageNumber, pageSize } → paged { data, pageNumber, pageSize, totalRecords, totalPages } */
  compOffRequests: (params) => get("/Leave/compoff", clean(params)),
  approveCompOff: (id, remarks) => post(`/Leave/compoff/${id}/approve`, { remarks }),
  rejectCompOff: (id, remarks) => post(`/Leave/compoff/${id}/reject`, { remarks }),
};

// ── Leave types ───────────────────────────────────────────────────────────
export const leaveTypesApi = {
  /** → { items, totalCount, page, pageSize, totalPages } */
  list: (page = 1, pageSize = 10) => get("/LeaveTypes/get-all", { page, pageSize }),
  create: (body) => post("/LeaveTypes/create", body),
  update: (body) => put("/LeaveTypes/update", body),
  /** → { created: [], skipped: [], message } */
  createDefaults: () => post("/LeaveTypes/create-defaults"),
};

// ── Holidays ──────────────────────────────────────────────────────────────
export const holidayApi = {
  /** → { items, totalCount, page, pageSize, totalPages } */
  list: (page = 1, pageSize = 10) => get("/Holidaycalendar/get-all", { page, pageSize }),
  create: (body) => post("/Holidaycalendar/create", body),
  update: (body) => put("/Holidaycalendar/update", body),
  remove: (id) => del(`/Holidaycalendar/${id}`),
  /** → { year, today, items: [...], next } */
  my: (year) => get("/Holidaycalendar/my", clean({ year })),
};

/** Error text from an axios error, also when the response was requested as a Blob. */
export const blobErrorMessage = async (err, fallback = "Something went wrong.") => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const json = JSON.parse(text);
      if (json?.message) return json.message;
    } catch {
      /* not JSON */
    }
    return err?.response?.status === 404 ? "File not found." : fallback;
  }
  if (typeof data === "string" && data.trim()) return data;
  return data?.message || err?.message || fallback;
};

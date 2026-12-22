import http from "./http";

/**
 * Employee self-service profile (HRMS/docs/API_EMPLOYEE_PROFILE.md).
 * Every function resolves to the response body and rejects with the axios error
 * (show it with errorMessage() from ./http, or profileErrors() below).
 */

/** The API returns photo URLs like "/api/Ess/profile/photo?v=…"; http's baseURL already ends in /api. */
export const apiPath = (url = "") => String(url).replace(/^\/?api\//i, "");

export const profileApi = {
  get: () => http.get("Ess/profile").then((r) => r.data),
  /** body: only the fields to change (mobile, personalEmail, bloodGroup, addresses, emergencyContacts). */
  update: (body) => http.put("Ess/profile", body).then((r) => r.data),
  /** blob: a square JPG/PNG up to 2 MB. → { message, photoUrl, photoFromApi } */
  uploadPhoto: (blob, fileName = "photo.jpg") => {
    const form = new FormData();
    form.append("file", blob, fileName);
    return http.post("Ess/profile/photo", form).then((r) => r.data);
  },
  /** The photo as a Blob (needs the token, so it can't be an <img src>). */
  photoBlob: (photoUrl) => http.get(apiPath(photoUrl), { responseType: "blob" }).then((r) => r.data),
};

/** The list of problems from a 400 { message, errors[] }, or the single message. */
export const profileErrors = (err, fallback = "Something went wrong. Try again.") => {
  const data = err?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) return data.errors.map(String);
  if (data && typeof data === "object" && data.message) return [String(data.message)];
  if (typeof data === "string" && data.trim() && data.length < 300) return [data.trim()];
  if (!err?.response) return ["Can't reach the server. Check your connection and try again."];
  return [fallback];
};

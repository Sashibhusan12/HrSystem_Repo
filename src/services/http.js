import axios from "axios";
import API_BASE_URL from "../context/Apiconfig";

/**
 * Shared axios instance for Phase 2 modules.
 * - Adds the Bearer token from localStorage.
 * - On 401, clears the session and returns to the login page.
 */
const http = axios.create({ baseURL: API_BASE_URL });

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      // Tell the sign-in page why the user is back there (shown once).
      if (localStorage.getItem("token")) sessionStorage.setItem("hrms.sessionEnded", "1");
      ["user", "token", "tenantId", "role"].forEach((k) => localStorage.removeItem(k));
      if (window.location.pathname !== "/") window.location.href = "/";
    }
    return Promise.reject(err);
  }
);

/** Human-readable message from an axios error. */
export const errorMessage = (err, fallback = "Something went wrong.") => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  if (data?.message) return data.message;
  if (data?.errors) {
    const first = Object.values(data.errors).flat()[0];
    if (first) return first;
  }
  if (data?.title) return data.title;
  return err?.message || fallback;
};

export default http;

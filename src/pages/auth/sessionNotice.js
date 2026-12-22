/* "Your session ended" notice for the sign-in page.
   Whoever sends the user back to sign in after a 401 calls markSessionEnded() first
   (services/http.js and the AuthContext 401 handler — see the stage 4 report).
   Login reads it with isSessionEnded() and clears it with clearSessionEnded(). */

const KEY = "hrms.sessionEnded";

export const markSessionEnded = () => {
  try { sessionStorage.setItem(KEY, "1"); } catch { /* storage blocked: no notice */ }
};

export const isSessionEnded = () => {
  try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; }
};

export const clearSessionEnded = () => {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
};

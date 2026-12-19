// src/config/apiConfig.js
// ─────────────────────────────────────────────────────────────────────────────
// Change the base URL here ONCE — all files that import this will update
// automatically.
//
// Default "/api" goes through the dev-server proxy (src/setupProxy.js), which
// forwards to https://localhost:7271. That way the same build works on this PC
// and on a phone over the LAN. Override with REACT_APP_API_BASE_URL (e.g. in
// .env.production.local) when the API is hosted somewhere else.
// ─────────────────────────────────────────────────────────────────────────────

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || "/api";

export default API_BASE_URL;

// Dev-server proxy: the browser (PC or phone) calls "/api/..." on the React dev
// server, which forwards to the .NET API on this machine. This keeps the phone
// talking to a single HTTPS origin, so camera + location work there.
const { createProxyMiddleware } = require("http-proxy-middleware");

const target = process.env.API_PROXY_TARGET || "https://localhost:7271";

module.exports = function (app) {
  app.use(
    "/api",
    createProxyMiddleware({
      target,
      secure: false, // the API uses the local dev certificate
      changeOrigin: true,
      logLevel: "warn",
    })
  );
  // SignalR hub (notifications, chat, presence) — WebSockets need ws: true.
  app.use(
    "/hubs",
    createProxyMiddleware({
      target,
      secure: false,
      changeOrigin: true,
      ws: true,
      logLevel: "warn",
    })
  );
};

// Starts the React dev server over HTTPS on all network interfaces so the app
// can be opened from a phone on the same Wi-Fi (camera + GPS need HTTPS).
// Generates a self-signed certificate for this PC's LAN IPs into .cert/.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const selfsigned = require("selfsigned");

const root = path.join(__dirname, "..");
const certDir = path.join(root, ".cert");
const crt = path.join(certDir, "dev.crt");
const key = path.join(certDir, "dev.key");
const meta = path.join(certDir, "hosts.json");

const lanIps = Object.values(os.networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n.address);
const hosts = ["localhost", "127.0.0.1", ...lanIps];

const previous = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, "utf8")) : [];
const needsCert =
  !fs.existsSync(crt) || !fs.existsSync(key) || hosts.some((h) => !previous.includes(h));

if (needsCert) {
  fs.mkdirSync(certDir, { recursive: true });
  const altNames = hosts.map((h) =>
    /^\d+\.\d+\.\d+\.\d+$/.test(h) ? { type: 7, ip: h } : { type: 2, value: h }
  );
  const pems = selfsigned.generate([{ name: "commonName", value: "HRMS dev server" }], {
    days: 825,
    keySize: 2048,
    algorithm: "sha256",
    extensions: [
      { name: "basicConstraints", cA: false },
      { name: "keyUsage", digitalSignature: true, keyEncipherment: true },
      { name: "extKeyUsage", serverAuth: true },
      { name: "subjectAltName", altNames },
    ],
  });
  fs.writeFileSync(crt, pems.cert);
  fs.writeFileSync(key, pems.private);
  fs.writeFileSync(meta, JSON.stringify(hosts));
  console.log("Generated HTTPS certificate for:", hosts.join(", "));
}

const port = process.env.PORT || "3000";
console.log("\nOpen on this PC : https://localhost:" + port);
lanIps.forEach((ip) => console.log("Open on phone   : https://" + ip + ":" + port));
console.log("(Phone must be on the same Wi-Fi; accept the certificate warning once.)\n");

const env = {
  ...process.env,
  HTTPS: "true",
  SSL_CRT_FILE: crt,
  SSL_KEY_FILE: key,
  HOST: "0.0.0.0",
  PORT: port,
  DANGEROUSLY_DISABLE_HOST_CHECK: "true",
};
const bin = require.resolve("react-scripts/bin/react-scripts.js");
const child = spawn(process.execPath, [bin, "start"], { stdio: "inherit", env, cwd: root });
child.on("exit", (code) => process.exit(code ?? 0));

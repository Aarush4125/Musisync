import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { createProviderRegistry } from "./providers/index.js";
import { registerProviderRoutes } from "./routes/providerRoutes.js";
import { SyncWsServer } from "../ws/WsServer.js";
import { serverConfig } from "./config.js";
import { serverLogger } from "./logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDistCandidates = [
  path.resolve(__dirname, "../../apps/web/dist"),
  path.resolve(__dirname, "../../../apps/web/dist")
];
const webDistPath = webDistCandidates.find((candidate) => fs.existsSync(path.join(candidate, "index.html"))) ?? webDistCandidates[0];

const app = express();
const port = serverConfig.port;
const host = serverConfig.host;
const providerRegistry = createProviderRegistry();

app.use(
  cors({
    origin: serverConfig.corsOrigin === "*" ? true : serverConfig.corsOrigin
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "musisync-server" });
});

registerProviderRoutes(app, providerRegistry);

app.use(express.static(webDistPath));

// In production we serve the web app and API from the same origin so every client
// can connect to the same Render URL without extra endpoint configuration.
app.get(/^(?!\/health$).*/, (req, res, next) => {
  if (req.path.startsWith(serverConfig.wsPath)) {
    next();
    return;
  }
  res.sendFile(path.join(webDistPath, "index.html"), (error) => {
    if (error) {
      next();
    }
  });
});

const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: serverConfig.wsPath });
const syncServer = new SyncWsServer(wss);
syncServer.start();

httpServer.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    serverLogger.error("server_port_in_use", {
      port,
      host,
      hint: `Port ${port} is already in use. Stop the existing server or start this one with PORT=${port + 1}.`
    });
    process.exit(1);
  }

  serverLogger.error("server_start_failed", {
    port,
    host,
    message: error.message
  });
  process.exit(1);
});

httpServer.listen(port, host, () => {
  serverLogger.info("server_started", { port, host, wsPath: serverConfig.wsPath });
});

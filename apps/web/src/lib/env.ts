type AppEnv = {
  mode: "development" | "production";
  wsUrl: string;
  apiUrl: string;
  cloudWsUrl: string;
  localWsCandidates: string[];
  logLevel: "debug" | "info" | "warn" | "error";
};

const mode = import.meta.env.PROD ? "production" : "development";
const pageProtocol = window.location.protocol === "https:" ? "https" : "http";
const socketProtocol = pageProtocol === "https" ? "wss" : "ws";
const pageHost = window.location.hostname || "localhost";
const pagePort = window.location.port;
const defaultServerPort = "4000";
const resolvedPort = pagePort && pagePort !== "5173" ? pagePort : defaultServerPort;
const defaultApiUrl = `${pageProtocol}://${pageHost}:${resolvedPort}`;
const defaultWsUrl = `${socketProtocol}://${pageHost}:${resolvedPort}/sync`;

export const env: AppEnv = {
  mode,
  wsUrl: import.meta.env.VITE_WS_URL || defaultWsUrl,
  apiUrl: import.meta.env.VITE_API_URL || defaultApiUrl,
  cloudWsUrl: import.meta.env.VITE_CLOUD_WS_URL || import.meta.env.VITE_WS_URL || "wss://your-domain.com/sync",
  localWsCandidates: (import.meta.env.VITE_LOCAL_WS_CANDIDATES || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
  logLevel: import.meta.env.VITE_LOG_LEVEL || (mode === "production" ? "warn" : "debug")
};

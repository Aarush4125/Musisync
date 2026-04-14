import { env } from "./env";
import { logger } from "./logger";
import { SyncClient } from "./syncClient";

type UrlKind = "cloud" | "local";

export class ConnectionManager {
  private readonly client: SyncClient;
  private activeKind: UrlKind = "cloud";
  private switchTimer: number | null = null;

  constructor() {
    this.client = new SyncClient(env.cloudWsUrl);
  }

  private cloudEnabled(): boolean {
    if (!env.cloudWsUrl) {
      return false;
    }
    if (env.cloudWsUrl.includes("your-domain.com")) {
      return false;
    }
    return true;
  }

  getClient(): SyncClient {
    return this.client;
  }

  async connect(): Promise<void> {
    const preferCloud = env.mode === "production" && this.cloudEnabled();
    const initialUrl = preferCloud ? env.cloudWsUrl : env.wsUrl;
    const initialKind: UrlKind = preferCloud ? "cloud" : "local";
    this.client.setUrl(initialUrl);
    this.activeKind = initialKind;
    this.client.connect();

    const localTargets = await this.discoverLocalServers();
    if (!localTargets.length) {
      this.startMonitoring();
      return;
    }

    const cloudRtt = this.cloudEnabled() ? await this.measureLatency(env.cloudWsUrl) : Number.POSITIVE_INFINITY;
    const localResults = await Promise.all(localTargets.map(async (url) => ({ url, rtt: await this.measureLatency(url) })));
    const bestLocal = localResults
      .filter((entry) => Number.isFinite(entry.rtt))
      .sort((a, b) => a.rtt - b.rtt)[0];

    if (bestLocal && bestLocal.rtt + 25 < cloudRtt && this.client.getUrl() !== bestLocal.url) {
      this.switchServer(bestLocal.url, "local");
    }

    this.startMonitoring();
  }

  reconnect(): void {
    this.client.disconnect();
    this.client.connect();
  }

  switchServer(url: string, kind: UrlKind): void {
    if (this.client.getUrl() === url) {
      return;
    }
    logger.info("connection_switch", { from: this.client.getUrl(), to: url, kind });
    this.client.disconnect();
    this.client.setUrl(url);
    this.activeKind = kind;
    this.client.connect();
  }

  async measureLatency(url: string): Promise<number> {
    const start = performance.now();
    return new Promise<number>((resolve) => {
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve(Number.POSITIVE_INFINITY);
      }, 2200);

      try {
        const ws = new WebSocket(url);
        ws.addEventListener("open", () => {
          const t = performance.now();
          ws.send(JSON.stringify({ type: "ping", payload: { t } }));
        });
        ws.addEventListener("message", (event) => {
          const message = JSON.parse(event.data) as { type?: string; payload?: { t?: number } };
          if (message.type !== "pong") {
            return;
          }
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            const sentAt = message.payload?.t ?? start;
            resolve(Math.max(0, performance.now() - sentAt));
          }
          ws.close();
        });
        ws.addEventListener("error", () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve(Number.POSITIVE_INFINITY);
          }
        });
      } catch {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(Number.POSITIVE_INFINITY);
        }
      }
    });
  }

  private startMonitoring(): void {
    if (this.switchTimer) {
      window.clearInterval(this.switchTimer);
    }
    this.switchTimer = window.setInterval(() => {
      void this.evaluateSwitch();
    }, 15000);
  }

  private async evaluateSwitch(): Promise<void> {
    const localTargets = await this.discoverLocalServers();
    const cloudRtt = this.cloudEnabled() ? await this.measureLatency(env.cloudWsUrl) : Number.POSITIVE_INFINITY;
    if (!localTargets.length) {
      if (this.activeKind === "local" && this.cloudEnabled()) {
        this.switchServer(env.cloudWsUrl, "cloud");
      }
      return;
    }
    const localResults = await Promise.all(localTargets.map(async (url) => ({ url, rtt: await this.measureLatency(url) })));
    const bestLocal = localResults
      .filter((entry) => Number.isFinite(entry.rtt))
      .sort((a, b) => a.rtt - b.rtt)[0];

    if (!bestLocal) {
      if (this.activeKind === "local" && this.cloudEnabled()) {
        this.switchServer(env.cloudWsUrl, "cloud");
      }
      return;
    }

    if (bestLocal.rtt + 25 < cloudRtt && this.activeKind !== "local") {
      this.switchServer(bestLocal.url, "local");
      return;
    }

    if (this.activeKind === "local" && cloudRtt + 25 < bestLocal.rtt) {
      this.switchServer(env.cloudWsUrl, "cloud");
    }
  }

  private async discoverLocalServers(): Promise<string[]> {
    const candidates = new Set<string>(env.localWsCandidates);

    const currentHost = window.location.hostname;
    if (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[0-1]))\./.test(currentHost)) {
      candidates.add(`ws://${currentHost}:4000/sync`);
    }

    const sharedLocal = window.localStorage.getItem("musisync_local_ws");
    if (sharedLocal) {
      candidates.add(sharedLocal);
    }

    const urlParam = new URLSearchParams(window.location.search).get("localWs");
    if (urlParam) {
      candidates.add(urlParam);
    }

    const healthChecks = await Promise.all(
      Array.from(candidates).map(async (wsUrl) => {
        const healthUrl = wsUrl.replace(/^ws/, "http").replace(/\/sync$/, "/health");
        try {
          const controller = new AbortController();
          const timeout = window.setTimeout(() => controller.abort(), 1500);
          const response = await fetch(healthUrl, { signal: controller.signal });
          window.clearTimeout(timeout);
          if (response.ok) {
            return wsUrl;
          }
        } catch {
          // Ignore candidate
        }
        return null;
      })
    );

    return healthChecks.filter((value): value is string => !!value);
  }
}

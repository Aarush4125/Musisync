import type { ClientToServerMessage, ServerToClientMessage } from "@musisync/types";
import type { LatencyProfile } from "@musisync/sync";

type MessageHandler = (message: ServerToClientMessage) => void;
type ConnectionHandler = (connected: boolean) => void;
type LatencyHandler = (latency: LatencyProfile) => void;

export class SyncClient {
  private socket: WebSocket | null = null;
  private handlers = new Set<MessageHandler>();
  private connectionHandlers = new Set<ConnectionHandler>();
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private pingTimer: number | null = null;
  private latencyHandlers = new Set<LatencyHandler>();
  private latency: LatencyProfile = { avgRttMs: 0, jitterMs: 0 };
  private manualClose = false;
  private readonly sessionId: string;
  private pendingMessages: ClientToServerMessage[] = [];

  constructor(private wsUrl: string) {
    const existing = window.localStorage.getItem("musisync_session_id");
    this.sessionId = existing || crypto.randomUUID();
    window.localStorage.setItem("musisync_session_id", this.sessionId);
  }

  getSessionId(): string {
    return this.sessionId;
  }

  setUrl(nextUrl: string): void {
    this.wsUrl = nextUrl;
  }

  getUrl(): string {
    return this.wsUrl;
  }

  connect(): void {
    this.manualClose = false;
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      return;
    }
    const url = new URL(this.wsUrl);
    url.searchParams.set("sid", this.sessionId);
    this.socket = new WebSocket(url.toString());

    this.socket.addEventListener("open", () => {
      this.reconnectAttempts = 0;
      this.startPingLoop();
      while (this.pendingMessages.length > 0) {
        const next = this.pendingMessages.shift();
        if (next) {
          this.socket?.send(JSON.stringify(next));
        }
      }
      for (const handler of this.connectionHandlers) {
        handler(true);
      }
    });

    this.socket.addEventListener("close", () => {
      this.stopPingLoop();
      for (const handler of this.connectionHandlers) {
        handler(false);
      }
      if (!this.manualClose) {
        this.scheduleReconnect();
      }
    });

    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data) as ServerToClientMessage;
      if (message.type === "pong") {
        const sentAt = message.payload.t ?? message.payload.sentAt;
        if (typeof sentAt === "number") {
          const rtt = Math.max(0, performance.now() - sentAt);
          this.updateLatency(rtt);
        }
      }
      for (const handler of this.handlers) {
        handler(message);
      }
    });
  }

  onMessage(handler: MessageHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  onConnectionChange(handler: ConnectionHandler): () => void {
    this.connectionHandlers.add(handler);
    return () => {
      this.connectionHandlers.delete(handler);
    };
  }

  onLatencyChange(handler: LatencyHandler): () => void {
    this.latencyHandlers.add(handler);
    handler(this.latency);
    return () => {
      this.latencyHandlers.delete(handler);
    };
  }

  getLatencyProfile(): LatencyProfile {
    return this.latency;
  }

  send(message: ClientToServerMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      this.pendingMessages.push(message);
      return;
    }
    this.socket.send(JSON.stringify(message));
  }

  waitForOpen(timeoutMs = 6000): Promise<boolean> {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }

    return new Promise<boolean>((resolve) => {
      const startedAt = performance.now();
      const check = () => {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
          resolve(true);
          return;
        }
        if (performance.now() - startedAt > timeoutMs) {
          resolve(false);
          return;
        }
        window.setTimeout(check, 100);
      };
      check();
    });
  }

  disconnect(): void {
    this.manualClose = true;
    this.stopPingLoop();
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
    }
    const delay = Math.min(10_000, 1_200 * 2 ** this.reconnectAttempts);
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      const t = performance.now();
      this.send({
        type: "ping",
        payload: { t }
      });
    }, 3000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private updateLatency(rtt: number): void {
    const alpha = 0.2;
    const prevAvg = this.latency.avgRttMs || rtt;
    const nextAvg = prevAvg * (1 - alpha) + rtt * alpha;
    const deviation = Math.abs(rtt - nextAvg);
    const nextJitter = this.latency.jitterMs * (1 - alpha) + deviation * alpha;
    this.latency = {
      avgRttMs: nextAvg,
      jitterMs: nextJitter
    };
    for (const handler of this.latencyHandlers) {
      handler(this.latency);
    }
  }
}

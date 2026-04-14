import type { TrackRef } from "@musisync/types";

export type SyncState = {
  track: TrackRef;
  timestamp: number;
  isPlaying: boolean;
  sentAt: number;
};

export type CorrectionType = "HARD" | "MEDIUM" | "SOFT" | "PERFECT";

export interface LatencyProfile {
  avgRttMs: number;
  jitterMs: number;
}

export interface SyncPlayerControl {
  play(): Promise<void> | void;
  pause(): Promise<void> | void;
  seek(seconds: number): Promise<void> | void;
  setPlaybackRate(rate: number): Promise<void> | void;
  getCurrentTime(): number;
}

export interface DriftCorrectionResult {
  type: CorrectionType;
  targetRate: number;
  targetTime?: number;
  thresholds: {
    hard: number;
    medium: number;
    soft: number;
  };
}

export interface SyncControllerOptions {
  correctionCooldownMs?: number;
  loopIntervalMs?: number;
  softCorrectionResetMs?: number;
  debug?: boolean;
  logger?: (message: string, meta?: Record<string, unknown>) => void;
}

const defaultOptions: Required<SyncControllerOptions> = {
  correctionCooldownMs: 800,
  loopIntervalMs: 1000,
  softCorrectionResetMs: 1500,
  debug: false,
  logger: () => {}
};

export function computeExpectedTime(
  state: SyncState,
  receivedAt: number,
  avgRttMs = 0
): number {
  const now = performance.now();
  const elapsed = Math.max(0, (now - receivedAt) / 1000);
  const networkCompensation = avgRttMs / 2000;
  return state.isPlaying ? state.timestamp + elapsed + networkCompensation : state.timestamp;
}

export function computeExpectedTimeWithLatency(
  state: SyncState,
  receivedAt: number,
  latency: LatencyProfile
): number {
  return computeExpectedTime(state, receivedAt, latency.avgRttMs);
}

export function computeDrift(expected: number, current: number): number {
  return expected - current;
}

export function computeSyncScore(drift: number, latency: LatencyProfile): number {
  const driftPenalty = Math.min(60, Math.abs(drift) * 120);
  const rttPenalty = Math.min(25, latency.avgRttMs / 20);
  const jitterPenalty = Math.min(15, latency.jitterMs / 10);
  return Math.max(0, 100 - driftPenalty - rttPenalty - jitterPenalty);
}

function getAdaptiveThresholds(latency: LatencyProfile): {
  hard: number;
  medium: number;
  soft: number;
} {
  const highLatency = latency.avgRttMs > 180 || latency.jitterMs > 35;
  if (highLatency) {
    return {
      hard: 1.2,
      medium: 0.32,
      soft: 0.07
    };
  }
  return {
    hard: 1.0,
    medium: 0.25,
    soft: 0.05
  };
}

export async function applyDriftCorrection(
  drift: number,
  expectedTime: number,
  player: SyncPlayerControl,
  softCorrectionResetMs = 1500,
  latency: LatencyProfile = { avgRttMs: 0, jitterMs: 0 }
): Promise<DriftCorrectionResult> {
  const thresholds = getAdaptiveThresholds(latency);
  const absDrift = Math.abs(drift);
  if (absDrift > thresholds.hard) {
    await player.seek(expectedTime);
    return { type: "HARD", targetRate: 1.0, targetTime: expectedTime, thresholds };
  }
  if (absDrift >= thresholds.medium) {
    const target = Math.max(0, expectedTime - 0.1);
    await player.seek(target);
    return { type: "MEDIUM", targetRate: 1.0, targetTime: target, thresholds };
  }
  if (absDrift >= thresholds.soft) {
    const targetRate = drift > 0 ? 1.05 : 0.95;
    await player.setPlaybackRate(targetRate);
    setTimeout(() => {
      void player.setPlaybackRate(1.0);
    }, softCorrectionResetMs);
    return { type: "SOFT", targetRate, thresholds };
  }
  return { type: "PERFECT", targetRate: 1.0, thresholds };
}

export class SyncController {
  private state: SyncState | null = null;
  private receivedAt = 0;
  private loopTimer: number | null = null;
  private lastCorrectionTime = 0;
  private options: Required<SyncControllerOptions>;
  private latency: LatencyProfile = { avgRttMs: 0, jitterMs: 0 };
  private lastSyncScore = 100;

  constructor(
    private readonly player: SyncPlayerControl,
    options: SyncControllerOptions = {}
  ) {
    this.options = { ...defaultOptions, ...options };
  }

  updateState(state: SyncState, receivedAt = performance.now()): void {
    this.state = state;
    this.receivedAt = receivedAt;

    if (state.isPlaying) {
      this.start();
      const expected = computeExpectedTimeWithLatency(state, receivedAt, this.latency);
      const drift = computeDrift(expected, this.player.getCurrentTime());
      if (Math.abs(drift) > 1.0) {
        void this.runCorrectionCycle(true);
      }
    } else {
      this.stop();
      void this.player.seek(state.timestamp);
    }
  }

  async handlePlayStateChange(isPlaying: boolean): Promise<void> {
    if (!this.state) {
      return;
    }
    if (!isPlaying) {
      this.stop();
      const expected = computeExpectedTimeWithLatency(this.state, this.receivedAt, this.latency);
      await this.player.seek(expected);
      return;
    }

    this.start();
    await this.runCorrectionCycle(true);
  }

  stop(): void {
    if (this.loopTimer) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  start(): void {
    if (this.loopTimer) {
      return;
    }
    this.loopTimer = window.setInterval(() => {
      void this.runCorrectionCycle();
    }, this.options.loopIntervalMs);
  }

  setLatencyProfile(latency: LatencyProfile): void {
    this.latency = latency;
  }

  getLatencyProfile(): LatencyProfile {
    return this.latency;
  }

  getSyncScore(): number {
    return this.lastSyncScore;
  }

  private async runCorrectionCycle(force = false): Promise<void> {
    if (!this.state) {
      return;
    }

    const now = performance.now();
    const inCooldown = now - this.lastCorrectionTime < this.options.correctionCooldownMs;
    if (!force && inCooldown) {
      return;
    }

    const expected = computeExpectedTimeWithLatency(this.state, this.receivedAt, this.latency);
    const current = this.player.getCurrentTime();
    const drift = computeDrift(expected, current);
    this.lastSyncScore = computeSyncScore(drift, this.latency);

    const result = await applyDriftCorrection(
      drift,
      expected,
      this.player,
      this.options.softCorrectionResetMs,
      this.latency
    );

    if (result.type !== "PERFECT") {
      this.lastCorrectionTime = performance.now();
    }

    if (this.options.debug) {
      this.options.logger("sync_correction", {
        drift,
        correctionType: result.type,
        targetRate: result.targetRate,
        expectedTime: expected,
        currentTime: current,
        avgRttMs: this.latency.avgRttMs,
        jitterMs: this.latency.jitterMs,
        syncScore: this.lastSyncScore
      });
    }
  }
}

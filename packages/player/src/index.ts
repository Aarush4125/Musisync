import type { PlaybackSource, TrackRef } from "@musisync/types";

export type PlaybackState = "playing" | "paused";

export type AdapterEvent =
  | { type: "time"; timeSeconds: number; emittedAt: number }
  | { type: "state"; state: PlaybackState; emittedAt: number }
  | { type: "seeked"; timeSeconds: number; emittedAt: number }
  | { type: "ended"; emittedAt: number };

export interface PlayerAdapter {
  load(trackId: string): Promise<void>;
  play(): void | Promise<void>;
  pause(): void | Promise<void>;
  seek(seconds: number): void | Promise<void>;
  setPlaybackRate(rate: number): void | Promise<void>;
  setVolume(volume: number): void | Promise<void>;
  setMuted(muted: boolean): void | Promise<void>;
  getVolume?(): number;
  getMuted?(): boolean;
  getCurrentTime(): number;
  getDuration?(): number;
  getState(): PlaybackState;
  onEvent?(listener: (event: AdapterEvent) => void): () => void;
}

export interface PluginContext {
  getSource: () => PlaybackSource | null;
  getTrack: () => TrackRef | null;
}

export interface Plugin {
  name: string;
  init(context: PluginContext): void;
}

export class PlaybackEngine {
  private adapters = new Map<PlaybackSource, PlayerAdapter>();
  private currentSource: PlaybackSource | null = null;
  private currentTrack: TrackRef | null = null;
  private activeAdapterUnsubscribe: (() => void) | null = null;
  private adapterEventListeners = new Set<(event: AdapterEvent) => void>();

  registerAdapter(source: PlaybackSource, adapter: PlayerAdapter): void {
    this.adapters.set(source, adapter);
  }

  registerAdapterRegistry(registry: Partial<Record<PlaybackSource, PlayerAdapter>>): void {
    for (const [source, adapter] of Object.entries(registry)) {
      if (adapter) {
        this.registerAdapter(source as PlaybackSource, adapter);
      }
    }
  }

  registerPlugin(plugin: Plugin): void {
    plugin.init({
      getSource: () => this.currentSource,
      getTrack: () => this.currentTrack
    });
  }

  async loadTrack(track: TrackRef): Promise<void> {
    const adapter = this.adapters.get(track.source);
    if (!adapter) {
      throw new Error(`No adapter registered for source: ${track.source}`);
    }

    this.currentSource = track.source;
    this.currentTrack = track;
    this.bindAdapterEvents(adapter);
    await adapter.load(track.id);
  }

  async play(): Promise<void> {
    await this.getCurrentAdapter().play();
  }

  async pause(): Promise<void> {
    await this.getCurrentAdapter().pause();
  }

  async seek(seconds: number): Promise<void> {
    await this.getCurrentAdapter().seek(seconds);
  }

  async setPlaybackRate(rate: number): Promise<void> {
    await this.getCurrentAdapter().setPlaybackRate(rate);
  }

  async setVolume(volume: number): Promise<void> {
    await this.getCurrentAdapter().setVolume(volume);
  }

  async setMuted(muted: boolean): Promise<void> {
    await this.getCurrentAdapter().setMuted(muted);
  }

  getVolume(): number {
    return this.getCurrentAdapter().getVolume?.() ?? 1;
  }

  getMuted(): boolean {
    return this.getCurrentAdapter().getMuted?.() ?? false;
  }

  getCurrentTime(): number {
    return this.getCurrentAdapter().getCurrentTime();
  }

  getDuration(): number {
    return this.getCurrentAdapter().getDuration?.() ?? 0;
  }

  getState(): PlaybackState {
    return this.getCurrentAdapter().getState();
  }

  onAdapterEvent(listener: (event: AdapterEvent) => void): () => void {
    this.adapterEventListeners.add(listener);
    return () => {
      this.adapterEventListeners.delete(listener);
    };
  }

  private bindAdapterEvents(adapter: PlayerAdapter): void {
    this.activeAdapterUnsubscribe?.();
    this.activeAdapterUnsubscribe = null;

    if (!adapter.onEvent) {
      return;
    }

    this.activeAdapterUnsubscribe = adapter.onEvent((event) => {
      for (const listener of this.adapterEventListeners) {
        listener(event);
      }
    });
  }

  private getCurrentAdapter(): PlayerAdapter {
    if (!this.currentSource) {
      throw new Error("No source selected yet. Call loadTrack first.");
    }
    const adapter = this.adapters.get(this.currentSource);
    if (!adapter) {
      throw new Error(`Missing adapter for source: ${this.currentSource}`);
    }
    return adapter;
  }
}

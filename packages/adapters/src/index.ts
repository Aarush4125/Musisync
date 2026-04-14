import type { AdapterEvent, PlaybackState, PlayerAdapter } from "@musisync/player";
import type { PlaybackSource, TrackRef } from "@musisync/types";

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: {
      Player: new (elementId: string, options: Record<string, unknown>) => YouTubePlayerLike;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
  }
}

interface YouTubePlayerLike {
  loadVideoById(videoId: string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  setPlaybackRate(rate: number): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
}

const YOUTUBE_SCRIPT_ID = "musisync-youtube-iframe-api";
let youtubeApiPromise: Promise<void> | null = null;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

async function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT?.Player) {
    return;
  }

  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise<void>((resolve) => {
      window.onYouTubeIframeAPIReady = () => resolve();
      const existing = document.getElementById(YOUTUBE_SCRIPT_ID);
      if (existing) {
        return;
      }

      const script = document.createElement("script");
      script.id = YOUTUBE_SCRIPT_ID;
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    });
  }

  await youtubeApiPromise;
}

export interface YouTubeAdapterOptions {
  containerId: string;
  width?: string;
  height?: string;
  onError?: (message: string) => void;
}

export class YouTubeAdapter implements PlayerAdapter {
  private player: YouTubePlayerLike | null = null;
  private readyPromise: Promise<void>;
  private timePoller: number | null = null;
  private listeners = new Set<(event: AdapterEvent) => void>();

  constructor(private readonly options: YouTubeAdapterOptions) {
    this.readyPromise = this.initPlayer();
  }

  private async initPlayer(): Promise<void> {
    await loadYouTubeIframeApi();

    await new Promise<void>((resolve) => {
      if (!window.YT) {
        throw new Error("YouTube IFrame API not available.");
      }

      this.player = new window.YT.Player(this.options.containerId, {
        width: this.options.width ?? "100%",
        height: this.options.height ?? "220",
        playerVars: {
          enablejsapi: 1,
          controls: 1,
          rel: 0,
          origin: window.location.origin
        },
        events: {
          onReady: () => resolve(),
          onStateChange: () => {
            if (window.YT && this.player?.getPlayerState() === window.YT.PlayerState.ENDED) {
              this.emit({ type: "ended", emittedAt: Date.now() });
            }
            this.emit({
              type: "state",
              state: this.getState(),
              emittedAt: Date.now()
            });
          },
          onError: (event: { data: number }) => {
            const message = `Video failed to load (code ${event.data}).`;
            this.options.onError?.(message);
          }
        }
      });
    });

    this.startTimePolling();
  }

  private emit(event: AdapterEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private startTimePolling(): void {
    this.stopTimePolling();
    this.timePoller = window.setInterval(() => {
      this.emit({
        type: "time",
        timeSeconds: this.getCurrentTime(),
        emittedAt: Date.now()
      });
    }, 500);
  }

  private stopTimePolling(): void {
    if (this.timePoller) {
      window.clearInterval(this.timePoller);
      this.timePoller = null;
    }
  }

  private async ensureReady(): Promise<YouTubePlayerLike> {
    await this.readyPromise;
    if (!this.player) {
      throw new Error("YouTube player did not initialize.");
    }
    return this.player;
  }

  async load(trackId: string): Promise<void> {
    const player = await this.ensureReady();
    this.options.onError?.("");
    player.loadVideoById(trackId);
  }

  async play(): Promise<void> {
    const player = await this.ensureReady();
    player.playVideo();
  }

  async pause(): Promise<void> {
    const player = await this.ensureReady();
    player.pauseVideo();
  }

  async seek(seconds: number): Promise<void> {
    const player = await this.ensureReady();
    player.seekTo(seconds, true);

    // Wait until currentTime is close to target for predictable sync behavior.
    for (let i = 0; i < 20; i += 1) {
      const drift = Math.abs(player.getCurrentTime() - seconds);
      if (drift < 0.35) {
        this.emit({
          type: "seeked",
          timeSeconds: player.getCurrentTime(),
          emittedAt: Date.now()
        });
        return;
      }
      await wait(100);
    }
  }

  async setPlaybackRate(rate: number): Promise<void> {
    const player = await this.ensureReady();
    player.setPlaybackRate(rate);
  }

  async setVolume(volume: number): Promise<void> {
    const player = await this.ensureReady();
    player.setVolume(Math.round(Math.max(0, Math.min(1, volume)) * 100));
  }

  async setMuted(muted: boolean): Promise<void> {
    const player = await this.ensureReady();
    if (muted) {
      player.mute();
    } else {
      player.unMute();
    }
  }

  getVolume(): number {
    if (!this.player) return 1;
    return Math.max(0, Math.min(1, this.player.getVolume() / 100));
  }

  getMuted(): boolean {
    if (!this.player) return false;
    return this.player.isMuted();
  }

  getCurrentTime(): number {
    return this.player?.getCurrentTime() ?? 0;
  }

  getDuration(): number {
    return this.player?.getDuration() ?? 0;
  }

  getState(): PlaybackState {
    if (!this.player || !window.YT) {
      return "paused";
    }
    const state = this.player.getPlayerState();
    if (state === window.YT.PlayerState.PLAYING) {
      return "playing";
    }
    if (state === window.YT.PlayerState.PAUSED) {
      return "paused";
    }
    return "paused";
  }

  onEvent(listener: (event: AdapterEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export interface AudiusTrack {
  id: string;
  title: string;
  artistName: string;
  durationSeconds: number;
  artworkUrl?: string;
}

export interface YouTubeMusicTrack {
  id: string;
  title: string;
  artistName: string;
  durationSeconds?: number;
  artworkUrl?: string;
}

export class AudiusAdapter implements PlayerAdapter {
  private readonly audio = new Audio();
  private state: PlaybackState = "paused";
  private readonly listeners = new Set<(event: AdapterEvent) => void>();
  private timePoller: number | null = null;
  private readonly discoveryBaseUrl = "https://discoveryprovider.audius.co/v1";

  constructor() {
    this.audio.addEventListener("play", () => {
      this.state = "playing";
      this.emit({ type: "state", state: "playing", emittedAt: Date.now() });
    });
    this.audio.addEventListener("pause", () => {
      this.state = "paused";
      this.emit({ type: "state", state: "paused", emittedAt: Date.now() });
    });
    this.audio.addEventListener("ended", () => {
      this.emit({ type: "ended", emittedAt: Date.now() });
    });
  }

  private emit(event: AdapterEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private startTimePolling(): void {
    this.stopTimePolling();
    this.timePoller = window.setInterval(() => {
      this.emit({
        type: "time",
        timeSeconds: this.getCurrentTime(),
        emittedAt: Date.now()
      });
    }, 500);
  }

  private stopTimePolling(): void {
    if (this.timePoller) {
      window.clearInterval(this.timePoller);
      this.timePoller = null;
    }
  }

  async search(query: string): Promise<AudiusTrack[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const response = await fetch(
      `${this.discoveryBaseUrl}/tracks/search?query=${encodeURIComponent(trimmed)}&limit=15`
    );
    if (!response.ok) {
      throw new Error(`Audius search request failed (${response.status})`);
    }

    const data = (await response.json()) as { data?: AudiusApiTrack[] };
    return (data.data ?? [])
      .map((track) => normalizeAudiusTrack(track))
      .filter((track): track is AudiusTrack => !!track);
  }

  async load(trackId: string): Promise<void> {
    let streamUrl = "";
    try {
      streamUrl = await this.resolveStreamUrl(trackId);
    } catch (error) {
      throw new Error(`Failed to resolve Audius stream: ${(error as Error).message}`);
    }
    if (!streamUrl) {
      throw new Error("Audius track has no playable stream URL.");
    }

    this.audio.src = streamUrl;
    this.state = "paused";
    this.audio.load();
    await this.waitForCanPlay();
    this.startTimePolling();
  }

  private async waitForCanPlay(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const onCanPlay = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Audio element could not load stream."));
      };
      const cleanup = () => {
        this.audio.removeEventListener("canplay", onCanPlay);
        this.audio.removeEventListener("error", onError);
      };
      this.audio.addEventListener("canplay", onCanPlay, { once: true });
      this.audio.addEventListener("error", onError, { once: true });
    });
  }

  private async resolveStreamUrl(trackId: string): Promise<string> {
    const candidates = [
      `${this.discoveryBaseUrl}/tracks/${trackId}/stream`,
      `${this.discoveryBaseUrl}/tracks/${trackId}`
    ];

    const streamAttempt = await fetch(candidates[0], { method: "HEAD" });
    if (streamAttempt.ok) {
      return candidates[0];
    }

    const metadata = await fetch(candidates[1]);
    if (!metadata.ok) {
      throw new Error(`Audius track metadata fetch failed (${metadata.status})`);
    }
    const payload = (await metadata.json()) as { data?: AudiusApiTrack };
    const track = payload.data;
    if (!track) {
      throw new Error("Audius metadata response missing track.");
    }
    if (!track.streamable) {
      throw new Error("Audius track is not streamable.");
    }
    return candidates[0];
  }

  play(): void {
    void this.audio.play();
    this.state = "playing";
  }

  pause(): void {
    this.audio.pause();
    this.state = "paused";
  }

  seek(seconds: number): void {
    this.audio.currentTime = seconds;
    this.emit({
      type: "seeked",
      timeSeconds: this.audio.currentTime || 0,
      emittedAt: Date.now()
    });
  }

  setPlaybackRate(rate: number): void {
    this.audio.playbackRate = rate;
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  getVolume(): number {
    return this.audio.volume;
  }

  getMuted(): boolean {
    return this.audio.muted;
  }

  getCurrentTime(): number {
    return this.audio.currentTime || 0;
  }

  getDuration(): number {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  getState(): PlaybackState {
    return this.state;
  }

  onEvent(listener: (event: AdapterEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export class LocalAdapter implements PlayerAdapter {
  private readonly audio = new Audio();
  private state: PlaybackState = "paused";
  private readonly listeners = new Set<(event: AdapterEvent) => void>();
  private timePoller: number | null = null;

  constructor() {
    this.audio.addEventListener("play", () => {
      this.state = "playing";
      this.emit({ type: "state", state: "playing", emittedAt: Date.now() });
    });
    this.audio.addEventListener("pause", () => {
      this.state = "paused";
      this.emit({ type: "state", state: "paused", emittedAt: Date.now() });
    });
    this.audio.addEventListener("ended", () => {
      this.state = "paused";
      this.emit({ type: "ended", emittedAt: Date.now() });
    });
  }

  private emit(event: AdapterEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private startTimePolling(): void {
    this.stopTimePolling();
    this.timePoller = window.setInterval(() => {
      this.emit({
        type: "time",
        timeSeconds: this.getCurrentTime(),
        emittedAt: Date.now()
      });
    }, 500);
  }

  private stopTimePolling(): void {
    if (this.timePoller) {
      window.clearInterval(this.timePoller);
      this.timePoller = null;
    }
  }

  async load(trackId: string): Promise<void> {
    this.audio.src = trackId;
    this.audio.load();
    this.state = "paused";
    this.startTimePolling();
  }

  play(): void {
    void this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  seek(seconds: number): void {
    this.audio.currentTime = seconds;
  }

  setPlaybackRate(rate: number): void {
    this.audio.playbackRate = rate;
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  getVolume(): number {
    return this.audio.volume;
  }

  getMuted(): boolean {
    return this.audio.muted;
  }

  getCurrentTime(): number {
    return this.audio.currentTime || 0;
  }

  getState(): PlaybackState {
    return this.state;
  }

  onEvent(listener: (event: AdapterEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export interface YouTubeMusicAdapterOptions {
  apiBaseUrl: string;
}

export class YouTubeMusicAdapter implements PlayerAdapter {
  private readonly audio = new Audio();
  private state: PlaybackState = "paused";
  private readonly listeners = new Set<(event: AdapterEvent) => void>();
  private timePoller: number | null = null;

  constructor(private readonly options: YouTubeMusicAdapterOptions) {
    this.audio.addEventListener("play", () => {
      this.state = "playing";
      this.emit({ type: "state", state: "playing", emittedAt: Date.now() });
    });
    this.audio.addEventListener("pause", () => {
      this.state = "paused";
      this.emit({ type: "state", state: "paused", emittedAt: Date.now() });
    });
    this.audio.addEventListener("ended", () => {
      this.state = "paused";
      this.emit({ type: "ended", emittedAt: Date.now() });
    });
  }

  private emit(event: AdapterEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private startTimePolling(): void {
    this.stopTimePolling();
    this.timePoller = window.setInterval(() => {
      this.emit({
        type: "time",
        timeSeconds: this.getCurrentTime(),
        emittedAt: Date.now()
      });
    }, 500);
  }

  private stopTimePolling(): void {
    if (this.timePoller) {
      window.clearInterval(this.timePoller);
      this.timePoller = null;
    }
  }

  async search(query: string): Promise<YouTubeMusicTrack[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const response = await fetch(
      `${this.options.apiBaseUrl}/api/providers/youtube-music/search?q=${encodeURIComponent(trimmed)}`
    );
    if (!response.ok) {
      const error = (await response.json().catch(() => ({ error: "" }))) as { error?: string };
      throw new Error(error.error || `YouTube Music search request failed (${response.status})`);
    }

    const data = (await response.json()) as {
      songs?: Array<{
        id: string;
        title: string;
        artists?: Array<{ name: string }>;
        durationSeconds?: number;
        artworkUrl?: string;
      }>;
    };

    return (data.songs ?? []).map((song) => ({
      id: song.id,
      title: song.title,
      artistName: song.artists?.map((artist) => artist.name).join(", ") || "Unknown artist",
      durationSeconds: song.durationSeconds,
      artworkUrl: song.artworkUrl
    }));
  }

  async load(trackId: string): Promise<void> {
    const response = await fetch(
      `${this.options.apiBaseUrl}/api/providers/youtube-music/tracks/${encodeURIComponent(trackId)}/stream`
    );
    if (!response.ok) {
      const error = (await response.json().catch(() => ({ error: "" }))) as { error?: string };
      throw new Error(error.error || `YouTube Music stream request failed (${response.status})`);
    }

    const payload = (await response.json()) as { url?: string };
    if (!payload.url) {
      throw new Error("YouTube Music stream response was missing a playable URL.");
    }

    this.audio.src = payload.url;
    this.state = "paused";
    this.audio.load();
    await this.waitForCanPlay();
    this.startTimePolling();
  }

  private async waitForCanPlay(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const onCanPlay = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Audio element could not load YouTube Music stream."));
      };
      const cleanup = () => {
        this.audio.removeEventListener("canplay", onCanPlay);
        this.audio.removeEventListener("error", onError);
      };
      this.audio.addEventListener("canplay", onCanPlay, { once: true });
      this.audio.addEventListener("error", onError, { once: true });
    });
  }

  play(): void {
    void this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  seek(seconds: number): void {
    this.audio.currentTime = seconds;
    this.emit({ type: "seeked", timeSeconds: this.audio.currentTime || 0, emittedAt: Date.now() });
  }

  setPlaybackRate(rate: number): void {
    this.audio.playbackRate = rate;
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  getVolume(): number {
    return this.audio.volume;
  }

  getMuted(): boolean {
    return this.audio.muted;
  }

  getCurrentTime(): number {
    return this.audio.currentTime || 0;
  }

  getDuration(): number {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  getState(): PlaybackState {
    return this.state;
  }

  onEvent(listener: (event: AdapterEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export interface AdapterRegistryOptions {
  youtube?: YouTubeAdapterOptions;
  youtubeMusic?: YouTubeMusicAdapterOptions;
}

export function createAdapterRegistry(
  options: AdapterRegistryOptions = {}
): Partial<Record<PlaybackSource, PlayerAdapter>> {
  const registry: Partial<Record<PlaybackSource, PlayerAdapter>> = {
    local: new LocalAdapter(),
    audius: new AudiusAdapter()
  };

  if (options.youtube) {
    registry.youtube = new YouTubeAdapter(options.youtube);
  }

  if (options.youtubeMusic) {
    registry.youtubeMusic = new YouTubeMusicAdapter(options.youtubeMusic);
  }

  return registry;
}

interface AudiusApiTrack {
  id: string;
  title: string;
  user?: { name?: string };
  duration?: number;
  artwork?: { "150x150"?: string; "480x480"?: string; "1000x1000"?: string };
  streamable?: boolean;
}

export interface UnifiedTrack extends TrackRef {
  artistName?: string;
  durationSeconds?: number;
  artworkUrl?: string;
}

export function normalizeAudiusTrack(track: AudiusApiTrack): AudiusTrack | null {
  if (!track.id || !track.title || track.streamable === false) {
    return null;
  }

  return {
    id: track.id,
    title: track.title,
    artistName: track.user?.name ?? "Unknown artist",
    durationSeconds: Number.isFinite(track.duration) ? Number(track.duration) : 0,
    artworkUrl: track.artwork?.["480x480"] ?? track.artwork?.["150x150"] ?? track.artwork?.["1000x1000"]
  };
}

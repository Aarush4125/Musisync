import type { MusicProvider, ProviderSummary } from "../contracts.js";
import type { ProviderCapabilities } from "../contracts.js";
import type { ProviderSearchResult, ProviderSong, ProviderStream } from "../models.js";
import { YouTubeMusicService } from "./service.js";

const capabilities: ProviderCapabilities = {
  search: true,
  playback: true,
  playlists: false,
  authRequired: false
};

export class YouTubeMusicProvider implements MusicProvider {
  readonly id = "youtube-music";
  readonly name = "YouTube Music";
  readonly capabilities = capabilities;

  constructor(private readonly service: YouTubeMusicService, private readonly enabled: boolean) {}

  isEnabled(): boolean {
    return this.enabled;
  }

  getSummary(): ProviderSummary {
    return {
      id: this.id,
      name: this.name,
      enabled: this.enabled,
      capabilities: this.capabilities
    };
  }

  async search(query: string): Promise<ProviderSearchResult> {
    if (!this.enabled) {
      throw new Error("YouTube Music provider is not enabled.");
    }
    return this.service.search(query);
  }

  async getTrack(trackId: string): Promise<ProviderSong | null> {
    if (!this.enabled) {
      throw new Error("YouTube Music provider is not enabled.");
    }
    return this.service.getTrack(trackId);
  }

  async getStream(trackId: string): Promise<ProviderStream | null> {
    if (!this.enabled) {
      throw new Error("YouTube Music provider is not enabled.");
    }
    return this.service.getStream(trackId);
  }
}

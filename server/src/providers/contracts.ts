import type { ProviderSearchResult, ProviderSong, ProviderStream } from "./models.js";

export interface ProviderCapabilities {
  search: boolean;
  playback: boolean;
  playlists: boolean;
  authRequired: boolean;
}

export interface ProviderSummary {
  id: string;
  name: string;
  enabled: boolean;
  capabilities: ProviderCapabilities;
}

export interface MusicProvider {
  readonly id: string;
  readonly name: string;
  readonly capabilities: ProviderCapabilities;
  isEnabled(): boolean;
  getSummary(): ProviderSummary;
  search(query: string): Promise<ProviderSearchResult>;
  getTrack(trackId: string): Promise<ProviderSong | null>;
  getStream(trackId: string): Promise<ProviderStream | null>;
}

import type { AudiusTrack, YouTubeMusicTrack } from "@musisync/adapters";
import type { PlaybackSource, TrackRef } from "@musisync/types";

export interface PlaylistItem extends TrackRef {
  key: string;
  artistName?: string;
  artworkUrl?: string;
  durationSeconds?: number;
}

export interface SourceOption {
  value: PlaybackSource;
  label: string;
  helper: string;
}

export type PlayerMode = "solo" | "room";

export interface PlayerStoreShape {
  source: PlaybackSource;
  youtubeInput: string;
  audiusQuery: string;
  audiusResults: AudiusTrack[];
  youtubeMusicResults: YouTubeMusicTrack[];
  currentTrack: PlaylistItem | null;
  currentTime: number;
  duration: number;
  playbackState: "playing" | "paused";
  isReady: boolean;
  volume: number;
  muted: boolean;
  speed: number;
  errorMessage: string;
  videoError: string;
}

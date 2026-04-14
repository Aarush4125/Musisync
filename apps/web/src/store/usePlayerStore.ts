import type { AudiusTrack, YouTubeMusicTrack } from "@musisync/adapters";
import type { PlaybackSource } from "@musisync/types";
import { create } from "zustand";
import type { PlaylistItem } from "../types/ui";

interface PlayerStore {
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
  setSource: (source: PlaybackSource) => void;
  setYoutubeInput: (value: string) => void;
  setAudiusQuery: (value: string) => void;
  setAudiusResults: (results: AudiusTrack[]) => void;
  setYouTubeMusicResults: (results: YouTubeMusicTrack[]) => void;
  setCurrentTrack: (track: PlaylistItem | null) => void;
  setProgress: (currentTime: number, duration: number) => void;
  setPlaybackState: (state: "playing" | "paused") => void;
  setReady: (isReady: boolean) => void;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  setSpeed: (speed: number) => void;
  setErrorMessage: (message: string) => void;
  setVideoError: (message: string) => void;
}

export const usePlayerStore = create<PlayerStore>((set) => ({
  source: "youtube",
  youtubeInput: "dQw4w9WgXcQ",
  audiusQuery: "",
  audiusResults: [],
  youtubeMusicResults: [],
  currentTrack: null,
  currentTime: 0,
  duration: 0,
  playbackState: "paused",
  isReady: false,
  volume: 1,
  muted: false,
  speed: 1,
  errorMessage: "",
  videoError: "",
  setSource: (source) => set({ source }),
  setYoutubeInput: (youtubeInput) => set({ youtubeInput }),
  setAudiusQuery: (audiusQuery) => set({ audiusQuery }),
  setAudiusResults: (audiusResults) => set({ audiusResults }),
  setYouTubeMusicResults: (youtubeMusicResults) => set({ youtubeMusicResults }),
  setCurrentTrack: (currentTrack) => set({ currentTrack }),
  setProgress: (currentTime, duration) => set({ currentTime, duration }),
  setPlaybackState: (playbackState) => set({ playbackState }),
  setReady: (isReady) => set({ isReady }),
  setVolume: (volume) => set({ volume }),
  setMuted: (muted) => set({ muted }),
  setSpeed: (speed) => set({ speed }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  setVideoError: (videoError) => set({ videoError })
}));

import type { PlaylistRequest } from "@musisync/types";
import { create } from "zustand";
import type { PlaylistItem } from "../types/ui";

interface PlaylistStore {
  soloQueue: PlaylistItem[];
  roomQueue: PlaylistItem[];
  recentTracks: PlaylistItem[];
  pendingRequests: PlaylistRequest[];
  currentIndex: number;
  setSoloQueue: (queue: PlaylistItem[]) => void;
  setRoomQueue: (queue: PlaylistItem[]) => void;
  setPendingRequests: (requests: PlaylistRequest[]) => void;
  setCurrentIndex: (index: number) => void;
  pushRecentTrack: (track: PlaylistItem) => void;
}

export const usePlaylistStore = create<PlaylistStore>((set) => ({
  soloQueue: [],
  roomQueue: [],
  recentTracks: [],
  pendingRequests: [],
  currentIndex: -1,
  setSoloQueue: (soloQueue) => set({ soloQueue }),
  setRoomQueue: (roomQueue) => set({ roomQueue }),
  setPendingRequests: (pendingRequests) => set({ pendingRequests }),
  setCurrentIndex: (currentIndex) => set({ currentIndex }),
  pushRecentTrack: (track) =>
    set((state) => ({
      recentTracks: [track, ...state.recentTracks.filter((item) => item.key !== track.key)].slice(0, 6)
    }))
}));

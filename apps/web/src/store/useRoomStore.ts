import type { RoomMember, RoomPlaybackState } from "@musisync/types";
import { create } from "zustand";

export type SyncStatus = "synced" | "correcting" | "out-of-sync";

interface RoomStore {
  roomId: string;
  clientId: string;
  hostClientId: string;
  connected: boolean;
  playback: RoomPlaybackState;
  members: RoomMember[];
  syncStatus: SyncStatus;
  isTrackLoading: boolean;
  isAdapterReady: boolean;
  lastSyncAt: number;
  setConnected: (connected: boolean) => void;
  setSession: (roomId: string, clientId: string, hostClientId: string, members: RoomMember[]) => void;
  setPlayback: (playback: RoomPlaybackState) => void;
  setHostClientId: (hostClientId: string) => void;
  setMembers: (members: RoomMember[]) => void;
  setSyncStatus: (status: SyncStatus) => void;
  setTrackLoading: (loading: boolean) => void;
  setAdapterReady: (ready: boolean) => void;
  setLastSyncAt: (timestamp: number) => void;
  resetRoom: () => void;
}

export const useRoomStore = create<RoomStore>((set) => ({
  roomId: "",
  clientId: "",
  hostClientId: "",
  connected: false,
  playback: {
    track: null,
    timestamp: 0,
    isPlaying: false,
    sentAt: 0,
    updatedAt: Date.now()
  },
  members: [],
  syncStatus: "out-of-sync",
  isTrackLoading: false,
  isAdapterReady: false,
  lastSyncAt: 0,
  setConnected: (connected) => set({ connected }),
  setSession: (roomId, clientId, hostClientId, members) =>
    set({
      roomId,
      clientId,
      hostClientId,
      members
    }),
  setPlayback: (playback) => set({ playback }),
  setHostClientId: (hostClientId) => set({ hostClientId }),
  setMembers: (members) => set({ members }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setTrackLoading: (isTrackLoading) => set({ isTrackLoading }),
  setAdapterReady: (isAdapterReady) => set({ isAdapterReady }),
  setLastSyncAt: (lastSyncAt) => set({ lastSyncAt }),
  resetRoom: () =>
    set({
      roomId: "",
      hostClientId: "",
      members: [],
      syncStatus: "out-of-sync",
      playback: {
        track: null,
        timestamp: 0,
        isPlaying: false,
        sentAt: 0,
        updatedAt: Date.now()
      }
    })
}));

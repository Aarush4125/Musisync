
import { useEffect, useMemo, useRef, useState } from "react";
import type { AudiusAdapter, AudiusTrack, YouTubeMusicAdapter, YouTubeMusicTrack } from "@musisync/adapters";
import { PlaybackEngine } from "@musisync/player";
import { SyncController, computeDrift, computeExpectedTime, type SyncState } from "@musisync/sync";
import type { ServerToClientMessage, TrackRef } from "@musisync/types";
import { useShallow } from "zustand/react/shallow";
import "./App.css";
import { DebugPanel } from "./components/DebugPanel";
import { LibrarySidebar } from "./components/LibrarySidebar";
import { NowPlayingPanel } from "./components/NowPlayingPanel";
import { PlayerControls } from "./components/PlayerControls";
import { RoomPanel } from "./components/RoomPanel";
import { TopBar } from "./components/TopBar";
import { ConnectionManager } from "./lib/connectionManager";
import { env } from "./lib/env";
import { logger } from "./lib/logger";
import { usePlayerStore } from "./store/usePlayerStore";
import { usePlaylistStore } from "./store/usePlaylistStore";
import { useRoomStore } from "./store/useRoomStore";
import type { PlaylistItem, SourceOption } from "./types/ui";

const YT_PLAYER_ELEMENT_ID = "youtube-player-host";
const PLAYLIST_STORAGE_KEY = "musisync_playlist_solo";

const SOURCE_OPTIONS: SourceOption[] = [
  { value: "youtube", label: "YouTube", helper: "Video and live sets" },
  { value: "youtubeMusic", label: "YouTube Music", helper: "Search and stream songs" },
  { value: "audius", label: "Audius", helper: "Independent artists" },
  { value: "local", label: "Local", helper: "Files on this device" }
];

const createPlaylistItems = (tracks: TrackRef[]): PlaylistItem[] => {
  const occurrenceMap = new Map<string, number>();
  return tracks.map((track) => {
    const baseKey = `${track.source}:${track.id}:${track.title ?? ""}`;
    const occurrence = (occurrenceMap.get(baseKey) ?? 0) + 1;
    occurrenceMap.set(baseKey, occurrence);
    return { ...track, key: `${baseKey}:${occurrence}` };
  });
};

const findQueueIndex = (queue: PlaylistItem[], track: TrackRef | null): number => {
  if (!track) return -1;
  return queue.findIndex((item) => item.id === track.id && item.source === track.source && item.title === track.title);
};

const extractYouTubeVideoId = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.includes("youtube.com") && !trimmed.includes("youtu.be")) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) return url.pathname.replace("/", "") || null;
    return url.searchParams.get("v");
  } catch {
    return null;
  }
};

const toFriendlyVideoError = (message: string): string => {
  if (message.includes("150") || message.includes("101")) return "This video cannot be embedded here. Try another YouTube link or switch sources.";
  if (message.includes("2")) return "That YouTube link looks invalid. Check the URL or paste a video ID.";
  if (message.includes("5")) return "This video is not playing cleanly right now. Try another track.";
  return "This video cannot be played here right now. Try another source.";
};

const toFriendlyError = (message: string, code?: string): string => {
  if (code === "room_join_failed" || message === "Room not found.") return "We couldn't find that room. Double-check the code and try again.";
  if (code === "not_host") return "Only the host can control playback in this room.";
  if (code === "server_full") return "The listening service is busy right now. Try again in a moment.";
  if (message.includes("No source selected yet")) return "Add a song first, then press play.";
  if (message.includes("Local file link expired")) return "That local file is no longer available. Add it again from your device.";
  if (message.includes("Audio element could not load")) return "This track could not start. Try another source or track.";
  if (message.includes("Audius")) return "Audius could not load that track right now. Try another result.";
  if (message.includes("YouTube Music")) return "YouTube Music could not load that song right now. Check provider setup and try again.";
  if (message.includes("Unsupported media format")) return "That file type is not supported yet. Try a common audio or video format.";
  return message || "Something interrupted playback. Please try again.";
};

const isInteractiveTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
};

export default function ProductApp() {
  const [joinRoomInput, setJoinRoomInput] = useState("");
  const [bannerMessage, setBannerMessage] = useState("");
  const [lastDrift, setLastDrift] = useState(0);
  const [debugVisible, setDebugVisible] = useState(false);

  const connectionManagerRef = useRef<ConnectionManager | null>(null);
  const engineRef = useRef<PlaybackEngine | null>(null);
  const syncControllerRef = useRef<SyncController | null>(null);
  const audiusAdapterRef = useRef<AudiusAdapter | null>(null);
  const youTubeMusicAdapterRef = useRef<YouTubeMusicAdapter | null>(null);
  const loadedAdaptersRef = useRef<Set<"youtube" | "youtubeMusic" | "local" | "audius">>(new Set());
  const activeTrackRef = useRef<TrackRef | null>(null);
  const loadedTrackKeyRef = useRef("");
  const applyingRemoteRef = useRef(false);
  const pendingRemoteStateRef = useRef<SyncState | null>(null);
  const syncTickRef = useRef(0);
  const roomIdRef = useRef("");
  const isHostRef = useRef(false);
  const playerReadyRef = useRef(false);
  const syncStatusRef = useRef<"synced" | "correcting" | "out-of-sync">("out-of-sync");
  const activeQueueRef = useRef<PlaylistItem[]>([]);
  const currentIndexRef = useRef(-1);
  const pendingRequestsRef = useRef(usePlaylistStore.getState().pendingRequests);

  const {
    source, youtubeInput, audiusQuery, audiusResults, youtubeMusicResults, currentTrack, currentTime, duration,
    playbackState, isReady, volume, muted, speed, errorMessage, videoError,
    setSource, setYoutubeInput, setAudiusQuery, setAudiusResults, setYouTubeMusicResults, setCurrentTrack,
    setProgress, setPlaybackState, setReady, setVolume, setMuted, setSpeed,
    setErrorMessage, setVideoError
  } = usePlayerStore(useShallow((state) => ({
    source: state.source, youtubeInput: state.youtubeInput, audiusQuery: state.audiusQuery,
    audiusResults: state.audiusResults, youtubeMusicResults: state.youtubeMusicResults, currentTrack: state.currentTrack, currentTime: state.currentTime,
    duration: state.duration, playbackState: state.playbackState, isReady: state.isReady,
    volume: state.volume, muted: state.muted, speed: state.speed, errorMessage: state.errorMessage,
    videoError: state.videoError, setSource: state.setSource, setYoutubeInput: state.setYoutubeInput,
    setAudiusQuery: state.setAudiusQuery, setAudiusResults: state.setAudiusResults,
    setYouTubeMusicResults: state.setYouTubeMusicResults,
    setCurrentTrack: state.setCurrentTrack, setProgress: state.setProgress,
    setPlaybackState: state.setPlaybackState, setReady: state.setReady, setVolume: state.setVolume,
    setMuted: state.setMuted, setSpeed: state.setSpeed, setErrorMessage: state.setErrorMessage,
    setVideoError: state.setVideoError
  })));

  const {
    soloQueue, roomQueue, recentTracks, pendingRequests, currentIndex,
    setSoloQueue, setRoomQueue, setPendingRequests, setCurrentIndex, pushRecentTrack
  } = usePlaylistStore(useShallow((state) => ({
    soloQueue: state.soloQueue, roomQueue: state.roomQueue, recentTracks: state.recentTracks,
    pendingRequests: state.pendingRequests, currentIndex: state.currentIndex,
    setSoloQueue: state.setSoloQueue, setRoomQueue: state.setRoomQueue,
    setPendingRequests: state.setPendingRequests, setCurrentIndex: state.setCurrentIndex,
    pushRecentTrack: state.pushRecentTrack
  })));

  const {
    roomId, clientId, hostClientId, connected, playback, members, syncStatus,
    setConnected, setSession, setPlayback, setHostClientId, setMembers,
    setSyncStatus, setLastSyncAt, resetRoom
  } = useRoomStore(useShallow((state) => ({
    roomId: state.roomId, clientId: state.clientId, hostClientId: state.hostClientId,
    connected: state.connected, playback: state.playback, members: state.members,
    syncStatus: state.syncStatus, setConnected: state.setConnected, setSession: state.setSession,
    setPlayback: state.setPlayback, setHostClientId: state.setHostClientId,
    setMembers: state.setMembers, setSyncStatus: state.setSyncStatus,
    setLastSyncAt: state.setLastSyncAt, resetRoom: state.resetRoom
  })));

  const isHost = useMemo(() => !!clientId && clientId === hostClientId, [clientId, hostClientId]);
  const roomMode = !!roomId;
  const canControl = !roomMode || isHost;
  const canEditQueue = !roomMode || isHost;
  const activeQueue = roomMode ? roomQueue : soloQueue;
  const canFullscreen = currentTrack?.source === "youtube";
  const syncSummary = roomMode
    ? connected
      ? syncStatus === "synced" ? "In sync" : syncStatus === "correcting" ? "Catching up smoothly" : "Syncing room"
      : "Reconnecting room"
    : "Solo session";

  useEffect(() => {
    roomIdRef.current = roomId;
    isHostRef.current = isHost;
    playerReadyRef.current = isReady;
    syncStatusRef.current = syncStatus;
    activeQueueRef.current = activeQueue;
    currentIndexRef.current = currentIndex;
    pendingRequestsRef.current = pendingRequests;
  }, [roomId, isHost, isReady, syncStatus, activeQueue, currentIndex, pendingRequests]);

  const persistSoloQueue = (queue: PlaylistItem[]) => {
    const durable = queue.filter((item) => !(item.source === "local" && item.id.startsWith("blob:")));
    window.localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(durable));
  };

  const replaceQueue = (queue: PlaylistItem[]) => {
    // Keep solo queue updates instant and local, while room queues stay host-authoritative via the server.
    if (roomMode) {
      setRoomQueue(queue);
      connectionManagerRef.current?.getClient().send({
        type: "playlist:replace",
        payload: { roomId, playlist: queue.map(({ key, artistName, artworkUrl, durationSeconds, ...track }) => track) }
      });
      return;
    }
    setSoloQueue(queue);
    persistSoloQueue(queue);
  };

  const ensureConnected = async () => {
    const manager = connectionManagerRef.current;
    if (!manager) return false;
    const client = manager.getClient();
    if (!connected) {
      await manager.connect();
    }
    return client.waitForOpen(12000);
  };

  const ensureAdapterLoaded = async (target: "youtube" | "youtubeMusic" | "local" | "audius") => {
    if (!engineRef.current || loadedAdaptersRef.current.has(target)) return;
    const adapters = await import("@musisync/adapters");
    if (target === "local") {
      engineRef.current.registerAdapter("local", new adapters.LocalAdapter());
      loadedAdaptersRef.current.add("local");
      return;
    }
    if (target === "youtube") {
      engineRef.current.registerAdapter("youtube", new adapters.YouTubeAdapter({
        containerId: YT_PLAYER_ELEMENT_ID, width: "100%", height: "100%",
        onError: (message) => setVideoError(message ? toFriendlyVideoError(message) : "")
      }));
      loadedAdaptersRef.current.add("youtube");
      return;
    }
    if (target === "youtubeMusic") {
      const adapter = new adapters.YouTubeMusicAdapter({
        apiBaseUrl: env.apiUrl
      });
      youTubeMusicAdapterRef.current = adapter;
      engineRef.current.registerAdapter("youtubeMusic", adapter);
      loadedAdaptersRef.current.add("youtubeMusic");
      return;
    }
    const audius = new adapters.AudiusAdapter();
    audiusAdapterRef.current = audius;
    engineRef.current.registerAdapter("audius", audius);
    loadedAdaptersRef.current.add("audius");
  };

  const broadcastHostState = () => {
    const manager = connectionManagerRef.current;
    const engine = engineRef.current;
    if (!manager || !engine || !roomId || !isHost || applyingRemoteRef.current) return;
    manager.getClient().send({
      type: "playback:update",
      payload: {
        roomId,
        state: {
          track: activeTrackRef.current,
          timestamp: engine.getCurrentTime(),
          isPlaying: engine.getState() === "playing",
          sentAt: performance.now()
        }
      }
    });
  };

  const hydrateCurrentTrack = (track: TrackRef): PlaylistItem => {
    const matched = activeQueueRef.current.find((item) => item.id === track.id && item.source === track.source && item.title === track.title);
    return matched ?? createPlaylistItems([track])[0];
  };

  const loadTrack = async (track: TrackRef) => {
    if (!engineRef.current) return;
    if (track.source === "local" && track.id.startsWith("blob:")) {
      const existsInSession = activeQueueRef.current.some((entry) => entry.id === track.id);
      if (!existsInSession) {
        throw new Error("Local file link expired. Re-add the file from your device.");
      }
    }

    setBannerMessage("");
    setErrorMessage("");
    setReady(false);
    await ensureAdapterLoaded(track.source);
    await engineRef.current.loadTrack(track);
    loadedTrackKeyRef.current = `${track.source}:${track.id}`;
    activeTrackRef.current = track;

    const nextTrack = hydrateCurrentTrack(track);
    setCurrentTrack(nextTrack);
    pushRecentTrack(nextTrack);
    setReady(true);
    setProgress(engineRef.current.getCurrentTime(), engineRef.current.getDuration());
    setPlaybackState(engineRef.current.getState());

    const queueIndex = findQueueIndex(activeQueueRef.current, track);
    if (queueIndex >= 0) {
      setCurrentIndex(queueIndex);
    }

    if (isHostRef.current) {
      broadcastHostState();
    }
  };

  const playQueueIndex = async (index: number, shouldAutoplay = true) => {
    if (index < 0 || index >= activeQueueRef.current.length) return;
    const track = activeQueueRef.current[index];
    setCurrentIndex(index);
    try {
      await loadTrack(track);
      if (shouldAutoplay && engineRef.current) {
        await engineRef.current.play();
        broadcastHostState();
      }
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const applyServerMessage = async (message: ServerToClientMessage, client: ReturnType<ConnectionManager["getClient"]>) => {
    // Translate room events into calm UI state so listeners see a music product, not sync internals.
    if (message.type === "room:created" || message.type === "room:joined") {
      setSession(message.payload.room.roomId, message.payload.clientId, message.payload.room.hostClientId ?? "", message.payload.members);
      setPlayback(message.payload.room.playback);
      const nextQueue = createPlaylistItems(message.payload.room.playlist);
      setRoomQueue(nextQueue);
      setPendingRequests([]);
      setLastSyncAt(Date.now());
      setBannerMessage("");
      const queueIndex = findQueueIndex(nextQueue, message.payload.room.playback.track);
      setCurrentIndex(queueIndex >= 0 ? queueIndex : nextQueue.length > 0 ? 0 : -1);
      return;
    }
    if (message.type === "room:user-left") {
      setHostClientId(message.payload.newHostClientId ?? "");
      setMembers(message.payload.members);
      return;
    }
    if (message.type === "room:user-joined") {
      setMembers(message.payload.members);
      return;
    }
    if (message.type === "playlist:request") {
      if (isHostRef.current) setPendingRequests([...pendingRequestsRef.current, message.payload]);
      return;
    }
    if (message.type === "playlist:request-resolved") {
      setPendingRequests(pendingRequestsRef.current.filter((req) => req.requestId !== message.payload.requestId));
      return;
    }
    if (message.type === "playlist:updated") {
      const nextQueue = createPlaylistItems(message.payload.playlist);
      setRoomQueue(nextQueue);
      const nextIndex = findQueueIndex(nextQueue, activeTrackRef.current);
      setCurrentIndex(nextIndex >= 0 ? nextIndex : nextQueue.length > 0 ? 0 : -1);
      return;
    }
    if (message.type === "room:closed") {
      resetRoom();
      setRoomQueue([]);
      setPendingRequests([]);
      setCurrentIndex(-1);
      setBannerMessage("That party has ended. You can keep listening in solo mode.");
      return;
    }
    if (message.type === "error") {
      setBannerMessage(toFriendlyError(message.payload.message, message.payload.code));
      return;
    }
    if (message.type !== "playback:updated" && message.type !== "playback:sync-state") {
      return;
    }

    const next = message.payload.state;
    setPlayback(next);
    setLastSyncAt(Date.now());
    if (!next.track || !engineRef.current || isHostRef.current) return;

    const key = `${next.track.source}:${next.track.id}`;
    applyingRemoteRef.current = true;
    try {
      if (loadedTrackKeyRef.current !== key) {
        await ensureAdapterLoaded(next.track.source);
        await engineRef.current.loadTrack(next.track);
        loadedTrackKeyRef.current = key;
        activeTrackRef.current = next.track;
        setCurrentTrack(hydrateCurrentTrack(next.track));
        setReady(true);
      }

      const syncState: SyncState = { track: next.track, timestamp: next.timestamp, isPlaying: next.isPlaying, sentAt: next.sentAt };
      if (!playerReadyRef.current) {
        pendingRemoteStateRef.current = syncState;
        return;
      }

      const latency = client.getLatencyProfile();
      const receivedAt = performance.now();
      const expected = computeExpectedTime(syncState, receivedAt, latency.avgRttMs);
      const drift = computeDrift(expected, engineRef.current.getCurrentTime());
      setLastDrift(drift);
      setSyncStatus(Math.abs(drift) < 0.05 ? "synced" : "correcting");
      syncControllerRef.current?.updateState(syncState, receivedAt);
    } finally {
      applyingRemoteRef.current = false;
    }
  };

  useEffect(() => {
    const manager = new ConnectionManager();
    const client = manager.getClient();
    const engine = new PlaybackEngine();
    connectionManagerRef.current = manager;
    engineRef.current = engine;
    loadedAdaptersRef.current = new Set();

    syncControllerRef.current = new SyncController({
      play: () => engine.play(), pause: () => engine.pause(), seek: (seconds) => engine.seek(seconds),
      setPlaybackRate: (rate) => engine.setPlaybackRate(rate), getCurrentTime: () => engine.getCurrentTime()
    }, { debug: env.mode === "development", logger: (message, meta) => logger.debug(message, meta) });

    const unsubEvents = engine.onAdapterEvent((event) => {
      if (event.type === "time") setProgress(event.timeSeconds, engine.getDuration());
      if (event.type === "state") setPlaybackState(event.state);
      if ((event.type === "state" || event.type === "seeked") && isHostRef.current) broadcastHostState();
      if (event.type === "ended") {
        setPlaybackState("paused");
        const nextIndex = currentIndexRef.current + 1;
        if (nextIndex < activeQueueRef.current.length) void playQueueIndex(nextIndex, true);
      }
    });

    const unsubConn = client.onConnectionChange((nextConnected) => {
      setConnected(nextConnected);
      if (nextConnected && roomIdRef.current) {
        client.send({ type: "room:join", payload: { roomId: roomIdRef.current } });
        client.send({ type: "playback:sync-request", payload: { roomId: roomIdRef.current } });
      }
    });

    const unsubLatency = client.onLatencyChange((latency) => {
      syncControllerRef.current?.setLatencyProfile(latency);
    });

    const unsubMsg = client.onMessage((message) => {
      void applyServerMessage(message, client);
    });

    const syncPoll = window.setInterval(() => {
      if (!roomIdRef.current || !connected) return;
      syncTickRef.current += 1;
      if (syncStatusRef.current !== "correcting" && syncTickRef.current % 2 !== 0) return;
      client.send({ type: "playback:sync-request", payload: { roomId: roomIdRef.current } });
    }, 1000);

    return () => {
      window.clearInterval(syncPoll);
      unsubEvents();
      unsubConn();
      unsubLatency();
      unsubMsg();
      manager.getClient().disconnect();
      syncControllerRef.current?.stop();
    };
  }, [connected, resetRoom, setConnected, setCurrentIndex, setCurrentTrack, setHostClientId, setLastSyncAt, setMembers, setPendingRequests, setPlayback, setPlaybackState, setProgress, setReady, setRoomQueue, setSession, setSyncStatus, pushRecentTrack, setErrorMessage, setVideoError]);

  useEffect(() => {
    if (!isReady || !pendingRemoteStateRef.current || !syncControllerRef.current) return;
    syncControllerRef.current.updateState(pendingRemoteStateRef.current, performance.now());
    pendingRemoteStateRef.current = null;
  }, [isReady]);

  useEffect(() => {
    if (roomMode) return;
    const persisted = window.localStorage.getItem(PLAYLIST_STORAGE_KEY);
    if (!persisted) {
      setSoloQueue([]);
      setCurrentIndex(-1);
      return;
    }
    try {
      const parsed = JSON.parse(persisted) as TrackRef[];
      const queue = createPlaylistItems(parsed.filter((item) => !(item.source === "local" && item.id.startsWith("blob:"))));
      setSoloQueue(queue);
      setCurrentIndex(queue.length > 0 ? 0 : -1);
    } catch {
      setSoloQueue([]);
      setCurrentIndex(-1);
    }
  }, [roomMode, setCurrentIndex, setSoloQueue]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isInteractiveTarget(event.target)) return;
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "d") {
        event.preventDefault();
        setDebugVisible((value) => !value);
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        if (playbackState === "playing") {
          void hostPause();
        } else {
          void hostPlay();
        }
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        void skipBy(10);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        void skipBy(-10);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        void onVolumeChange(Math.min(1, volume + 0.05));
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        void onVolumeChange(Math.max(0, volume - 0.05));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playbackState, volume]);

  const createRoom = async () => {
    const isOpen = await ensureConnected();
    if (!isOpen) {
      setBannerMessage("We couldn't reach the listening service. Try again in a moment.");
      return;
    }
    setBannerMessage("");
    connectionManagerRef.current?.getClient().send({ type: "room:create" });
  };

  const joinRoom = async () => {
    const room = joinRoomInput.trim().toUpperCase();
    if (!room) return;
    const isOpen = await ensureConnected();
    if (!isOpen) {
      setBannerMessage("We couldn't reach the listening service. Try again in a moment.");
      return;
    }
    setBannerMessage("");
    connectionManagerRef.current?.getClient().send({ type: "room:join", payload: { roomId: room } });
  };

  const leaveRoom = async () => {
    await engineRef.current?.pause();
    connectionManagerRef.current?.getClient().disconnect();
    resetRoom();
    setRoomQueue([]);
    setPendingRequests([]);
    const persisted = window.localStorage.getItem(PLAYLIST_STORAGE_KEY);
    const queue = persisted ? createPlaylistItems(JSON.parse(persisted) as TrackRef[]) : [];
    setSoloQueue(queue);
    setCurrentIndex(queue.length > 0 ? 0 : -1);
    activeTrackRef.current = null;
    loadedTrackKeyRef.current = "";
    setCurrentTrack(null);
    setPlaybackState("paused");
    setProgress(0, 0);
    setReady(false);
    setBannerMessage("");
  };

  const resolvePlaylistRequest = (requestId: string, approved: boolean) => {
    if (!roomId || !isHost) return;
    connectionManagerRef.current?.getClient().send({ type: "playlist:approve", payload: { roomId, requestId, approved } });
  };

  const appendTrackToQueue = (track: PlaylistItem) => {
    if (roomMode && !isHost) {
      connectionManagerRef.current?.getClient().send({ type: "playlist:propose", payload: { roomId, track } });
      setBannerMessage("Track suggestion sent to the host.");
      return;
    }
    const nextQueue = [...activeQueueRef.current, track];
    replaceQueue(nextQueue);
    if (currentIndexRef.current < 0) setCurrentIndex(0);
  };

  const loadYouTube = async () => {
    const id = extractYouTubeVideoId(youtubeInput);
    if (!id) {
      setErrorMessage("Paste a valid YouTube link or video ID.");
      return;
    }
    const track: PlaylistItem = { source: "youtube", id, title: `YouTube ${id}`, key: `youtube:${id}:${Date.now()}` };
    try {
      await loadTrack(track);
      await engineRef.current?.play();
      broadcastHostState();
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const addYouTubeToQueue = () => {
    const id = extractYouTubeVideoId(youtubeInput);
    if (!id) {
      setErrorMessage("Paste a valid YouTube link or video ID.");
      return;
    }
    appendTrackToQueue({ source: "youtube", id, title: `YouTube ${id}`, key: `youtube:${id}:${Date.now()}` });
  };

  const searchAudius = async () => {
    try {
      await ensureAdapterLoaded("audius");
      if (!audiusAdapterRef.current) return;
      setAudiusResults(await audiusAdapterRef.current.search(audiusQuery));
      setYouTubeMusicResults([]);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const searchYouTubeMusic = async () => {
    try {
      await ensureAdapterLoaded("youtubeMusic");
      if (!youTubeMusicAdapterRef.current) return;
      setYouTubeMusicResults(await youTubeMusicAdapterRef.current.search(audiusQuery));
      setAudiusResults([]);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const selectAudiusTrack = async (item: AudiusTrack) => {
    const track: PlaylistItem = { source: "audius", id: item.id, title: item.title, artistName: item.artistName, artworkUrl: item.artworkUrl, durationSeconds: item.durationSeconds, key: `audius:${item.id}:${Date.now()}` };
    appendTrackToQueue(track);
    try {
      await loadTrack(track);
      await engineRef.current?.play();
      broadcastHostState();
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const selectYouTubeMusicTrack = async (item: YouTubeMusicTrack) => {
    const track: PlaylistItem = {
      source: "youtubeMusic",
      id: item.id,
      title: item.title,
      artistName: item.artistName,
      artworkUrl: item.artworkUrl,
      durationSeconds: item.durationSeconds,
      key: `youtubeMusic:${item.id}:${Date.now()}`
    };
    appendTrackToQueue(track);
    try {
      await loadTrack(track);
      await engineRef.current?.play();
      broadcastHostState();
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const onLocalFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    const validTracks: PlaylistItem[] = [];
    for (const file of files) {
      if (!file.type.startsWith("audio/") && !file.type.startsWith("video/")) {
        setErrorMessage(toFriendlyError(`Unsupported media format: ${file.name}`));
        continue;
      }
      validTracks.push({ source: "local", id: URL.createObjectURL(file), title: file.name, key: `local:${file.name}:${Date.now()}` });
    }
    if (!validTracks.length) return;
    setErrorMessage("");
    validTracks.forEach((track) => appendTrackToQueue(track));
    try {
      await loadTrack(validTracks[0]);
      await engineRef.current?.play();
      broadcastHostState();
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    } finally {
      event.target.value = "";
    }
  };

  const hostPlay = async () => {
    if (!canControl || !engineRef.current) return;
    if (!activeTrackRef.current && activeQueue.length > 0) await playQueueIndex(currentIndex >= 0 ? currentIndex : 0, false);
    try {
      await engineRef.current.play();
      broadcastHostState();
    } catch (error) {
      setErrorMessage(toFriendlyError((error as Error).message));
    }
  };

  const hostPause = async () => {
    if (!canControl || !engineRef.current) return;
    await engineRef.current.pause();
    broadcastHostState();
  };

  const commitSeek = async (targetTime: number) => {
    if (!canControl || !engineRef.current) return;
    setProgress(targetTime, duration);
    await engineRef.current.seek(targetTime);
    broadcastHostState();
  };

  const skipBy = async (delta: number) => {
    if (!canControl || !engineRef.current) return;
    const target = Math.max(0, engineRef.current.getCurrentTime() + delta);
    setProgress(target, duration);
    await engineRef.current.seek(target);
    broadcastHostState();
  };

  const playPrevious = async () => { if (currentIndex > 0) await playQueueIndex(currentIndex - 1, true); };
  const playNext = async () => { if (currentIndex >= 0 && currentIndex < activeQueue.length - 1) await playQueueIndex(currentIndex + 1, true); };
  const toggleMute = async () => {
    if (!engineRef.current) return;
    const next = !muted;
    setMuted(next);
    await engineRef.current.setMuted(next);
  };

  const onVolumeChange = async (next: number) => {
    if (!engineRef.current) return;
    setVolume(next);
    await engineRef.current.setVolume(next);
    if (next > 0 && muted) {
      setMuted(false);
      await engineRef.current.setMuted(false);
    }
  };

  const onSpeedChange = async (next: number) => {
    if (!engineRef.current) return;
    setSpeed(next);
    await engineRef.current.setPlaybackRate(next);
  };

  const toggleFullscreen = async () => {
    const node = document.getElementById(YT_PLAYER_ELEMENT_ID);
    if (!node) return;
    if (!document.fullscreenElement) {
      await node.requestFullscreen();
      return;
    }
    await document.exitFullscreen();
  };

  const reorderQueue = (fromIndex: number, toIndex: number) => {
    if (!canEditQueue || fromIndex === toIndex) return;
    const nextQueue = [...activeQueueRef.current];
    const [moved] = nextQueue.splice(fromIndex, 1);
    if (!moved) return;
    nextQueue.splice(toIndex, 0, moved);
    replaceQueue(nextQueue);
    if (currentIndexRef.current === fromIndex) setCurrentIndex(toIndex);
    else if (fromIndex < currentIndexRef.current && toIndex >= currentIndexRef.current) setCurrentIndex(currentIndexRef.current - 1);
    else if (fromIndex > currentIndexRef.current && toIndex <= currentIndexRef.current) setCurrentIndex(currentIndexRef.current + 1);
  };

  const removeQueueItem = (key: string) => {
    if (!canEditQueue) return;
    const removeIndex = activeQueueRef.current.findIndex((item) => item.key === key);
    const nextQueue = activeQueueRef.current.filter((item) => item.key !== key);
    replaceQueue(nextQueue);
    if (removeIndex < 0) return;
    if (removeIndex === currentIndexRef.current) setCurrentIndex(nextQueue.length === 0 ? -1 : Math.min(removeIndex, nextQueue.length - 1));
    else if (removeIndex < currentIndexRef.current) setCurrentIndex(currentIndexRef.current - 1);
  };

  const clearQueue = () => {
    if (!canEditQueue) return;
    replaceQueue([]);
    setCurrentIndex(-1);
    if (!roomMode) window.localStorage.removeItem(PLAYLIST_STORAGE_KEY);
  };

  // Surface one friendly message at a time so recovery stays obvious instead of overwhelming.
  const banner = bannerMessage || errorMessage || videoError;

  return (
    <main className="app-shell">
      <div className="ambient-background ambient-one" />
      <div className="ambient-background ambient-two" />
      <div className="page-frame">
        <TopBar
          roomId={roomId}
          joinRoomInput={joinRoomInput}
          connected={connected}
          isHost={isHost}
          memberCount={members.length}
          syncSummary={syncSummary}
          onJoinRoomInputChange={setJoinRoomInput}
          onCreateRoom={() => void createRoom()}
          onJoinRoom={() => void joinRoom()}
          onCopyRoomId={() => void navigator.clipboard.writeText(roomId)}
          onLeaveRoom={() => void leaveRoom()}
        />

        {banner && <div className="friendly-banner">{banner}</div>}

        <section className={`experience-layout ${roomMode ? "with-room-panel" : ""}`}>
          <LibrarySidebar
            source={source}
            sourceOptions={SOURCE_OPTIONS}
            youtubeInput={youtubeInput}
            audiusQuery={audiusQuery}
            audiusResults={audiusResults}
            youtubeMusicResults={youtubeMusicResults}
            queue={activeQueue}
            recentTracks={recentTracks}
            currentIndex={currentIndex}
            roomMode={roomMode}
            canEditQueue={canEditQueue}
            onSourceChange={setSource}
            onYouTubeInputChange={setYoutubeInput}
            onAudiusQueryChange={setAudiusQuery}
            onLoadYouTube={() => void loadYouTube()}
            onAddYouTube={addYouTubeToQueue}
            onSearchAudius={() => void searchAudius()}
            onSelectAudiusTrack={(track) => void selectAudiusTrack(track)}
            onSearchYouTubeMusic={() => void searchYouTubeMusic()}
            onSelectYouTubeMusicTrack={(track) => void selectYouTubeMusicTrack(track)}
            onLocalFileChange={(event) => void onLocalFile(event)}
            onPlayQueueIndex={(index) => void playQueueIndex(index, true)}
            onReorderQueue={reorderQueue}
            onRemoveQueueItem={removeQueueItem}
            onClearQueue={clearQueue}
          />

          <section className="center-stage">
            <NowPlayingPanel
              currentTrack={currentTrack}
              roomId={roomId}
              playbackState={playbackState}
              videoHostId={YT_PLAYER_ELEMENT_ID}
              videoVisible={currentTrack?.source === "youtube"}
              queue={activeQueue}
              currentIndex={currentIndex}
            />

            <PlayerControls
              currentTime={currentTime}
              duration={duration}
              volume={volume}
              muted={muted}
              speed={speed}
              playbackState={playbackState}
              canControl={canControl}
              hasQueue={activeQueue.length > 0}
              canGoPrevious={currentIndex > 0}
              canGoNext={currentIndex >= 0 && currentIndex < activeQueue.length - 1}
              canFullscreen={canFullscreen}
              onSeekPreview={(time) => setProgress(time, duration)}
              onSeekCommit={(time) => void commitSeek(time)}
              onTogglePlayback={() => void (playbackState === "playing" ? hostPause() : hostPlay())}
              onSkipBackward={() => void skipBy(-10)}
              onSkipForward={() => void skipBy(10)}
              onPrevious={() => void playPrevious()}
              onNext={() => void playNext()}
              onToggleMute={() => void toggleMute()}
              onVolumeChange={(next) => void onVolumeChange(next)}
              onSpeedChange={(next) => void onSpeedChange(next)}
              onFullscreen={() => void toggleFullscreen()}
            />
          </section>

          <RoomPanel
            roomId={roomId}
            members={members}
            isHost={isHost}
            pendingRequests={pendingRequests}
            syncSummary={syncSummary}
            onResolveRequest={resolvePlaylistRequest}
          />
        </section>

        <DebugPanel
          visible={debugVisible}
          roomId={roomId}
          isHost={isHost}
          connected={connected}
          lastDrift={lastDrift}
          syncStatus={syncStatus}
          playbackState={playback.isPlaying ? "playing" : "paused"}
        />
      </div>
    </main>
  );
}

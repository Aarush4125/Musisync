import { Card } from "@musisync/ui";
import type { PlaylistItem } from "../types/ui";
import { Icon } from "./Icon";

interface NowPlayingPanelProps {
  currentTrack: PlaylistItem | null;
  roomId: string;
  playbackState: "playing" | "paused";
  videoHostId: string;
  videoVisible: boolean;
  queue: PlaylistItem[];
  currentIndex: number;
}

export function NowPlayingPanel({
  currentTrack,
  roomId,
  playbackState,
  videoHostId,
  videoVisible,
  queue,
  currentIndex
}: NowPlayingPanelProps) {
  const upNext = currentIndex >= 0 ? queue.slice(currentIndex + 1, currentIndex + 4) : queue.slice(0, 3);

  return (
    <Card className="glass-panel now-playing-panel">
      <div className="now-playing-hero">
        <div className="hero-visual">
          {videoVisible ? (
            <div id={videoHostId} className="video-frame" />
          ) : (
            <div className="artwork-fallback">
              <div className="artwork-orb artwork-orb-one" />
              <div className="artwork-orb artwork-orb-two" />
              <div className="artwork-copy">
                <Icon name="music" className="h-8 w-8" />
                <span>{currentTrack?.source === "local" ? "Local session" : "MusiSync radio"}</span>
              </div>
            </div>
          )}
        </div>

        <div className="now-playing-copy">
          <div className="now-playing-badges">
            <span className="eyebrow">{roomId ? "Listening Party" : "Solo mode"}</span>
            <span className={`playback-badge ${playbackState === "playing" ? "is-live" : ""}`}>
              {playbackState === "playing" ? "Playing" : "Paused"}
            </span>
          </div>
          <h2>{currentTrack?.title ?? "Pick a track and press play"}</h2>
          <p>{currentTrack?.artistName ?? "Queue music from YouTube, Audius, or your own library."}</p>

          <div className="meta-grid">
            <div>
              <small>Source</small>
              <strong>{currentTrack?.source ?? "Ready when you are"}</strong>
            </div>
            <div>
              <small>Room</small>
              <strong>{roomId || "Solo session"}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="up-next-card">
        <div className="section-headline">
          <span>Up next</span>
          <small>Autoplay keeps the session moving</small>
        </div>
        {upNext.length === 0 ? (
          <p className="empty-copy">Add more tracks to build momentum.</p>
        ) : (
          <div className="up-next-list">
            {upNext.map((track) => (
              <div key={track.key} className="up-next-row">
                <span>{track.title ?? track.id}</span>
                <small>{track.artistName ?? track.source}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

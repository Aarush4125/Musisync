import { Button, Card } from "@musisync/ui";
import { formatTime } from "../lib/formatters";
import { Icon } from "./Icon";

interface PlayerControlsProps {
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  speed: number;
  playbackState: "playing" | "paused";
  canControl: boolean;
  hasQueue: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  canFullscreen: boolean;
  onSeekPreview: (time: number) => void;
  onSeekCommit: (time: number) => void;
  onTogglePlayback: () => void;
  onSkipBackward: () => void;
  onSkipForward: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onSpeedChange: (speed: number) => void;
  onFullscreen: () => void;
}

export function PlayerControls(props: PlayerControlsProps) {
  const {
    currentTime,
    duration,
    volume,
    muted,
    speed,
    playbackState,
    canControl,
    hasQueue,
    canGoPrevious,
    canGoNext,
    canFullscreen,
    onSeekPreview,
    onSeekCommit,
    onTogglePlayback,
    onSkipBackward,
    onSkipForward,
    onPrevious,
    onNext,
    onToggleMute,
    onVolumeChange,
    onSpeedChange,
    onFullscreen
  } = props;

  return (
    <Card className="glass-panel controls-panel">
      <div className="timeline-shell">
        <span>{formatTime(currentTime)}</span>
        <input
          type="range"
          min={0}
          max={Math.max(duration, 1)}
          value={Math.min(currentTime, Math.max(duration, 1))}
          disabled={!canControl}
          onChange={(event) => onSeekPreview(Number(event.target.value))}
          onMouseUp={(event) => onSeekCommit(Number(event.currentTarget.value))}
          onTouchEnd={(event) => onSeekCommit(Number(event.currentTarget.value))}
          onKeyUp={(event) => onSeekCommit(Number(event.currentTarget.value))}
          className="music-range progress-range"
        />
        <span>{formatTime(duration)}</span>
      </div>

      <div className="controls-main">
        <div className="cluster">
          <Button onClick={onPrevious} disabled={!canGoPrevious || !hasQueue || !canControl} className="icon-button secondary-button">
            <Icon name="previous" className="h-5 w-5" />
          </Button>
          <Button onClick={onSkipBackward} disabled={!canControl} className="icon-button secondary-button">
            <Icon name="rewind" className="h-5 w-5" />
          </Button>
        </div>

        <Button onClick={onTogglePlayback} disabled={!canControl} className="play-button">
          <Icon name={playbackState === "playing" ? "pause" : "play"} className="h-5 w-5" />
          {playbackState === "playing" ? "Pause" : "Play"}
        </Button>

        <div className="cluster">
          <Button onClick={onSkipForward} disabled={!canControl} className="icon-button secondary-button">
            <Icon name="forward" className="h-5 w-5" />
          </Button>
          <Button onClick={onNext} disabled={!canGoNext || !hasQueue || !canControl} className="icon-button secondary-button">
            <Icon name="next" className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <div className="controls-secondary">
        <div className="inline-control">
          <Button onClick={onToggleMute} className="icon-button ghost-button">
            <Icon name={muted ? "mute" : "volume"} className="h-4 w-4" />
          </Button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => onVolumeChange(Number(event.target.value))}
            className="music-range"
          />
        </div>

        <label className="inline-select">
          <span>Speed</span>
          <select value={speed} onChange={(event) => onSpeedChange(Number(event.target.value))}>
            {[0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => (
              <option key={value} value={value}>
                {value}x
              </option>
            ))}
          </select>
        </label>

        <Button onClick={onFullscreen} disabled={!canFullscreen} className="secondary-button">
          <Icon name="fullscreen" className="h-4 w-4" />
          Fullscreen
        </Button>
      </div>
    </Card>
  );
}

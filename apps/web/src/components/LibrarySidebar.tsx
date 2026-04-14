import type { AudiusTrack, YouTubeMusicTrack } from "@musisync/adapters";
import { Button, Card } from "@musisync/ui";
import type { PlaybackSource } from "@musisync/types";
import type { PlaylistItem, SourceOption } from "../types/ui";
import { Icon } from "./Icon";

interface LibrarySidebarProps {
  source: PlaybackSource;
  sourceOptions: SourceOption[];
  youtubeInput: string;
  audiusQuery: string;
  audiusResults: AudiusTrack[];
  youtubeMusicResults: YouTubeMusicTrack[];
  queue: PlaylistItem[];
  recentTracks: PlaylistItem[];
  currentIndex: number;
  roomMode: boolean;
  canEditQueue: boolean;
  onSourceChange: (value: PlaybackSource) => void;
  onYouTubeInputChange: (value: string) => void;
  onAudiusQueryChange: (value: string) => void;
  onLoadYouTube: () => void;
  onAddYouTube: () => void;
  onSearchAudius: () => void;
  onSelectAudiusTrack: (track: AudiusTrack) => void;
  onSearchYouTubeMusic: () => void;
  onSelectYouTubeMusicTrack: (track: YouTubeMusicTrack) => void;
  onLocalFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onPlayQueueIndex: (index: number) => void;
  onReorderQueue: (fromIndex: number, toIndex: number) => void;
  onRemoveQueueItem: (key: string) => void;
  onClearQueue: () => void;
}

const sourceTitles: Record<PlaybackSource, string> = {
  youtube: "YouTube",
  youtubeMusic: "YouTube Music",
  audius: "Audius",
  local: "Local files"
};

export function LibrarySidebar(props: LibrarySidebarProps) {
  const {
    source,
    sourceOptions,
    youtubeInput,
    audiusQuery,
    audiusResults,
    youtubeMusicResults,
    queue,
    recentTracks,
    currentIndex,
    roomMode,
    canEditQueue,
    onSourceChange,
    onYouTubeInputChange,
    onAudiusQueryChange,
    onLoadYouTube,
    onAddYouTube,
    onSearchAudius,
    onSelectAudiusTrack,
    onSearchYouTubeMusic,
    onSelectYouTubeMusicTrack,
    onLocalFileChange,
    onPlayQueueIndex,
    onReorderQueue,
    onRemoveQueueItem,
    onClearQueue
  } = props;

  return (
    <aside className="library-sidebar">
      <Card className="glass-panel sidebar-panel">
        <div className="sidebar-header">
          <div>
            <p className="eyebrow">Library</p>
            <h2>Your queue</h2>
          </div>
          <Button onClick={onClearQueue} disabled={queue.length === 0 || !canEditQueue} className="ghost-button icon-button">
            <Icon name="trash" className="h-4 w-4" />
          </Button>
        </div>

        <div className="source-selector">
          {sourceOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`source-chip ${source === option.value ? "is-active" : ""}`}
              onClick={() => onSourceChange(option.value)}
            >
              <span>{option.label}</span>
              <small>{option.helper}</small>
            </button>
          ))}
        </div>

        <div className="media-picker">
          <div className="section-headline">
            <span>Add media</span>
            <small>{roomMode && !canEditQueue ? "Sent as suggestion to the host" : `From ${sourceTitles[source]}`}</small>
          </div>

          {source === "youtube" && (
            <div className="stack">
              <input
                value={youtubeInput}
                onChange={(event) => onYouTubeInputChange(event.target.value)}
                placeholder="Paste a YouTube link or video ID"
                className="music-input"
              />
              <div className="inline-actions">
                <Button onClick={onLoadYouTube} className="secondary-button">
                  Play now
                </Button>
                <Button onClick={onAddYouTube}>
                  <Icon name="plus" className="h-4 w-4" />
                  Add to queue
                </Button>
              </div>
            </div>
          )}

          {source === "audius" && (
            <div className="stack">
              <div className="inline-actions search-row">
                <input
                  value={audiusQuery}
                  onChange={(event) => onAudiusQueryChange(event.target.value)}
                  placeholder="Search Audius tracks"
                  className="music-input"
                />
                <Button onClick={onSearchAudius} className="secondary-button">
                  Search
                </Button>
              </div>
              <div className="search-results">
                {audiusResults.length === 0 ? (
                  <p className="empty-copy">Search for a song to add it to the queue.</p>
                ) : (
                  audiusResults.map((track) => (
                    <button key={track.id} type="button" className="result-row" onClick={() => onSelectAudiusTrack(track)}>
                      <span>{track.title}</span>
                      <small>{track.artistName}</small>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {source === "youtubeMusic" && (
            <div className="stack">
              <div className="inline-actions search-row">
                <input
                  value={audiusQuery}
                  onChange={(event) => onAudiusQueryChange(event.target.value)}
                  placeholder="Search YouTube Music tracks"
                  className="music-input"
                />
                <Button onClick={onSearchYouTubeMusic} className="secondary-button">
                  Search
                </Button>
              </div>
              <div className="search-results">
                {youtubeMusicResults.length === 0 ? (
                  <p className="empty-copy">Search YouTube Music to add songs to the queue.</p>
                ) : (
                  youtubeMusicResults.map((track) => (
                    <button key={track.id} type="button" className="result-row" onClick={() => onSelectYouTubeMusicTrack(track)}>
                      <span>{track.title}</span>
                      <small>{track.artistName}</small>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {source === "local" && (
            <label className="file-drop">
              <input type="file" multiple accept="audio/*,video/*" onChange={onLocalFileChange} />
              <strong>Drop local audio or video here</strong>
              <small>Great for solo sessions or hosted room queues.</small>
            </label>
          )}
        </div>

        <div className="playlist-section">
          <div className="section-headline">
            <span>{roomMode ? "Room queue" : "Up next"}</span>
            <small>{queue.length} tracks</small>
          </div>
          <div className="queue-list">
            {queue.length === 0 ? (
              <p className="empty-copy">Build a queue and MusiSync will keep the music moving.</p>
            ) : (
              queue.map((item, index) => (
                <QueueRow
                  key={item.key}
                  item={item}
                  index={index}
                  isCurrent={index === currentIndex}
                  canEdit={canEditQueue}
                  onPlay={onPlayQueueIndex}
                  onDropItem={onReorderQueue}
                  onRemove={onRemoveQueueItem}
                />
              ))
            )}
          </div>
        </div>

        <div className="playlist-section">
          <div className="section-headline">
            <span>Recent tracks</span>
            <small>Quick way back in</small>
          </div>
          <div className="recent-list">
            {recentTracks.length === 0 ? (
              <p className="empty-copy">Played tracks will show up here for easy replay.</p>
            ) : (
              recentTracks.map((item) => (
                <button key={item.key} type="button" className="recent-chip">
                  <Icon name="music" className="h-3.5 w-3.5" />
                  <span>{item.title ?? item.id}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </Card>
    </aside>
  );
}

interface QueueRowProps {
  item: PlaylistItem;
  index: number;
  isCurrent: boolean;
  canEdit: boolean;
  onPlay: (index: number) => void;
  onDropItem: (fromIndex: number, toIndex: number) => void;
  onRemove: (key: string) => void;
}

function QueueRow({ item, index, isCurrent, canEdit, onPlay, onDropItem, onRemove }: QueueRowProps) {
  return (
    <button
      type="button"
      draggable={canEdit}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))}
      onDragOver={(event) => {
        if (canEdit) {
          event.preventDefault();
        }
      }}
      onDrop={(event) => {
        if (!canEdit) return;
        event.preventDefault();
        const fromIndex = Number(event.dataTransfer.getData("text/plain"));
        if (Number.isFinite(fromIndex)) {
          onDropItem(fromIndex, index);
        }
      }}
      className={`queue-row ${isCurrent ? "is-current" : ""}`}
      onClick={() => onPlay(index)}
    >
      <div className="queue-copy">
        <strong>{item.title ?? item.id}</strong>
        <small>{item.artistName ?? item.source}</small>
      </div>
      {canEdit && (
        <span
          role="button"
          tabIndex={0}
          onClick={(event) => {
            event.stopPropagation();
            onRemove(item.key);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onRemove(item.key);
            }
          }}
          className="queue-remove"
        >
          <Icon name="close" className="h-4 w-4" />
        </span>
      )}
    </button>
  );
}

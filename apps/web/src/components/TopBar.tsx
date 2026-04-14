import { Button, Card } from "@musisync/ui";
import { Icon } from "./Icon";

interface TopBarProps {
  roomId: string;
  joinRoomInput: string;
  connected: boolean;
  isHost: boolean;
  memberCount: number;
  syncSummary: string;
  onJoinRoomInputChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onCopyRoomId: () => void;
  onLeaveRoom: () => void;
}

export function TopBar({
  roomId,
  joinRoomInput,
  connected,
  isHost,
  memberCount,
  syncSummary,
  onJoinRoomInputChange,
  onCreateRoom,
  onJoinRoom,
  onCopyRoomId,
  onLeaveRoom
}: TopBarProps) {
  return (
    <Card className="topbar-card">
      <div className="topbar-brand">
        <div className="brand-mark">
          <Icon name="music" className="h-5 w-5" />
        </div>
        <div>
          <p className="eyebrow">MusiSync</p>
          <h1>Instant listening, solo first.</h1>
        </div>
      </div>

      <div className="topbar-actions">
        {roomId ? (
          <>
            <div className="room-pill">
              <span>{roomId}</span>
              <small>{isHost ? "Host" : "Listening"} · {memberCount} here</small>
            </div>
            <span className={`sync-pill ${connected ? "is-live" : ""}`}>{syncSummary}</span>
            <Button onClick={onCopyRoomId} className="secondary-button">
              <Icon name="link" className="h-4 w-4" />
              Copy code
            </Button>
            <Button onClick={onLeaveRoom} className="ghost-button">
              Leave room
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onCreateRoom} className="secondary-button">
              <Icon name="party" className="h-4 w-4" />
              Start Listening Party
            </Button>
            <div className="join-room-shell">
              <input
                value={joinRoomInput}
                onChange={(event) => onJoinRoomInputChange(event.target.value)}
                placeholder="Join room code"
                className="join-room-input"
              />
              <Button onClick={onJoinRoom}>Join Room</Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

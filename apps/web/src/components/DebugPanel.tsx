import { Card } from "@musisync/ui";

interface DebugPanelProps {
  visible: boolean;
  roomId: string;
  isHost: boolean;
  connected: boolean;
  lastDrift: number;
  syncStatus: string;
  playbackState: string;
}

export function DebugPanel({ visible, roomId, isHost, connected, lastDrift, syncStatus, playbackState }: DebugPanelProps) {
  if (!visible) {
    return null;
  }

  return (
    <Card className="debug-panel">
      <p className="eyebrow">Debug overlay</p>
      <div className="debug-grid">
        <span>Room: {roomId || "solo"}</span>
        <span>Role: {isHost ? "host" : "listener"}</span>
        <span>Socket: {connected ? "connected" : "offline"}</span>
        <span>Drift: {lastDrift.toFixed(3)}s</span>
        <span>Sync: {syncStatus}</span>
        <span>Player: {playbackState}</span>
      </div>
    </Card>
  );
}

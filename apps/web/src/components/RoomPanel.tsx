import { Button, Card } from "@musisync/ui";
import type { PlaylistRequest, RoomMember } from "@musisync/types";

interface RoomPanelProps {
  roomId: string;
  members: RoomMember[];
  isHost: boolean;
  pendingRequests: PlaylistRequest[];
  syncSummary: string;
  onResolveRequest: (requestId: string, approved: boolean) => void;
}

export function RoomPanel({ roomId, members, isHost, pendingRequests, syncSummary, onResolveRequest }: RoomPanelProps) {
  if (!roomId) {
    return null;
  }

  return (
    <aside className="room-sidebar">
      <Card className="glass-panel room-panel">
        <div className="section-headline">
          <span>Room details</span>
          <small>{syncSummary}</small>
        </div>

        <div className="room-summary-card">
          <strong>{roomId}</strong>
          <p>{isHost ? "You control playback and the shared queue." : "The host keeps everyone in sync while you listen along."}</p>
        </div>

        <div className="room-members">
          <div className="section-headline">
            <span>Participants</span>
            <small>{members.length} connected</small>
          </div>
          {members.map((member) => (
            <div key={member.id} className="member-row">
              <div>
                <strong>{member.isHost ? "Host" : "Listener"}</strong>
                <small>{member.id.slice(0, 6)}</small>
              </div>
              <span className={`member-status ${member.connectionStatus === "connected" ? "is-live" : ""}`}>
                {member.connectionStatus === "connected" ? "Here" : "Away"}
              </span>
            </div>
          ))}
        </div>

        <div className="room-requests">
          <div className="section-headline">
            <span>Track suggestions</span>
            <small>{isHost ? "Approve or reject" : "Suggestions land here"}</small>
          </div>
          {pendingRequests.length === 0 ? (
            <p className="empty-copy">{isHost ? "No pending requests right now." : "Ask the host to queue a track from the left sidebar."}</p>
          ) : (
            pendingRequests.map((request) => (
              <div key={request.requestId} className="request-card">
                <div>
                  <strong>{request.track.title ?? request.track.id}</strong>
                  <small>Suggested by {request.requestedBy.slice(0, 6)}</small>
                </div>
                {isHost && (
                  <div className="inline-actions">
                    <Button onClick={() => onResolveRequest(request.requestId, true)}>Approve</Button>
                    <Button onClick={() => onResolveRequest(request.requestId, false)} className="ghost-button">
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Card>
    </aside>
  );
}

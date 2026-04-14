# MusiSync

MusiSync is a multi-source synchronized music platform (desktop-first Electron + web) for real-time shared playback rooms.

## Architecture

```txt
/apps
  /web        # React + Vite client
  /desktop    # Electron shell
/packages
  /types      # Shared protocols and room types
  /player     # Playback engine + plugin contracts
  /adapters   # Source adapters (YouTube, Audius, Local)
  /sync       # Drift correction helpers
  /ui         # Shared UI primitives
/server
  /ws         # WebSocket sync server
  /rooms      # Room lifecycle and host management
  /src/providers # Server-side source provider architecture
```

### Core flow

- Host controls playback and publishes authoritative room state
- Room state is synchronized over WebSocket (`/sync`)
- Clients load matching track/source and correct drift periodically
- Adapters abstract source-specific playback APIs
- Connection manager auto-selects cloud/local server using RTT

## Production quality features

- Structured logging on web and server (JSON log lines)
- Environment-aware behavior (`development` vs `production`)
- Frontend `ErrorBoundary` fallback UI
- PWA install support (manifest + service worker shell caching)
- Host reassignment, heartbeat, inactive room cleanup
- Room persistence with optional JSON backup + crash recovery
- Plugin runtime with isolation and cleanup support
- Hybrid cloud/local automatic switching
- Multi-source adapters:
  - YouTube IFrame API
  - Audius API search + playback
  - Local HTML5 Audio
- Server-side provider registry for future source integrations

## Provider Architecture

MusiSync now has a clean backend provider layer for source integrations that do not belong in the UI plugin system.

Current shape:

```txt
/server/src/providers
  /contracts.ts              # Stable provider interface
  /registry.ts               # Provider registration and lookup
  /models.ts                 # Provider-facing models
  /youtubeMusic
    /innertube               # InnerTube client building blocks
    /service.ts              # Provider service layer
    /provider.ts             # Registry-facing provider adapter
```

Why this is cleaner:

- UI plugins stay focused on client behavior instead of auth and scraping concerns
- Source integrations can fail, retry, and evolve independently
- Cookies, API keys, and signing stay server-side
- Future providers can plug into the same contract without rewriting app flow

Provider discovery endpoints:

- `GET /api/providers`
- `GET /api/providers/:providerId/search?q=...`
- `GET /api/providers/:providerId/tracks/:trackId`
- `GET /api/providers/:providerId/tracks/:trackId/stream`

The web app now includes a `YouTube Music` source mode that uses these provider routes for search and stream playback.

## Environment configuration

Copy `.env.example` into your runtime environment.

Supported variables:

- `NODE_ENV` (`development`/`production`)
- `VITE_WS_URL`
- `VITE_CLOUD_WS_URL`
- `VITE_LOCAL_WS_CANDIDATES`
- `VITE_API_URL`
- `VITE_LOG_LEVEL`
- `PORT`
- `HOST` (`0.0.0.0` for cloud/local-network)
- `WS_PATH`
- `CORS_ORIGIN`
- `MAX_ACTIVE_ROOMS`
- `LOCAL_FALLBACK_HINT`
- `ROOM_TIMEOUT_MINUTES`
- `ROOM_STATE_FILE`
- `LOG_LEVEL`
- `YTMUSIC_INNERTUBE_API_KEY`
- `YTMUSIC_COOKIES`
- `YTMUSIC_CLIENT_VERSION`
- `MUSISYNC_PROD_URL`

## Local development

1. Install dependencies:

```bash
pnpm install
```

2. Start backend:

```bash
pnpm dev:server
```

3. Start web app:

```bash
pnpm dev:web
```

4. (Optional) Start Electron shell:

```bash
pnpm dev:desktop
```

## Local Hosting (PC host)

1. Start server:

```bash
pnpm dev:server
```

2. Find your local IP (for example `192.168.1.25`).

3. Run web client with env override:

```bash
VITE_WS_URL=ws://192.168.1.25:4000/sync pnpm dev:web
```

4. Share browser URL and room code with friends on the same network.
5. Optional auto-local link hint:
   - append `?localWs=ws://192.168.1.25:4000/sync` to shared URL
   - client auto-evaluates local vs cloud and picks lower RTT

## Render Deployment

MusiSync can be deployed to Render as a single web service. The server serves the built web app and the `/sync` WebSocket endpoint from the same public URL, which keeps mobile, web, and desktop clients aligned.

1. Push this repo to GitHub.
2. In Render, create a Blueprint deployment from the repo.
3. Render will detect [render.yaml](./render.yaml) and create one free web service.
4. After the first deploy, your public app URL will look like:

```txt
https://your-service-name.onrender.com
```

5. Use that URL everywhere:
   - Web app: open it directly in browser
   - Room sync: `wss://your-service-name.onrender.com/sync`
   - Desktop build: set `MUSISYNC_PROD_URL=https://your-service-name.onrender.com`

Render build behavior:

```bash
pnpm build:web
pnpm build:server
pnpm start:prod
```

Notes:

- Free Render services can sleep when idle, so the first room join after inactivity may take a short wake-up delay.
- `ROOM_STATE_FILE` is stored on Render's ephemeral filesystem on the free plan, so room recovery is best-effort only.

## Production builds

Build all production artifacts:

```bash
pnpm build:prod
```

Package desktop app (Windows target configured):

```bash
pnpm package:desktop
```

Package desktop app for your hosted MusiSync URL:

```bash
MUSISYNC_PROD_URL=https://your-service-name.onrender.com pnpm package:desktop:release
```

The Windows installer will be generated in:

```txt
apps/desktop/release/
```

## PWA install

- Open deployed web URL in Chrome/Edge (Android or desktop)
- Use browser install prompt (or menu: "Install app")
- App launches standalone and keeps cached shell for offline startup

## Android note

This repo does not currently include a native Android project, so there is no real `.apk` output yet.

Today the Android path is:

- deploy MusiSync to Render
- open the hosted URL on Android
- install it as a PWA from Chrome

If you want a true APK next, the right next step is adding a thin Android wrapper with Capacitor or Trusted Web Activity.

## Hybrid networking behavior

- Cloud endpoint is attempted first
- Local endpoints are discovered from:
  - `VITE_LOCAL_WS_CANDIDATES`
  - URL param `localWs`
  - localStorage key `musisync_local_ws`
  - private LAN host inference
- Client measures cloud/local latency and switches automatically
- If local becomes unavailable, client falls back to cloud
- Reconnect keeps room rejoin + sync recovery automatic
- Server capacity guard can reject with local fallback guidance

## Room persistence and recovery

- Room playback snapshots are stored in-memory and persisted to `ROOM_STATE_FILE`
- On server restart, last known room states are restored automatically
- Reconnecting clients reuse stable session ID and auto-rejoin remembered room
- Host migration continues automatically if active host disconnects

## Sync protocol summary

- Client -> server: `room:create`, `room:join`, `playback:update`, `playback:sync-request`, `ping`
- Server -> client: `room:*`, `playback:*`, `pong`, `error`
- Room playback state:

```ts
{
  track: { source: "youtube" | "audius" | "local", id: string } | null,
  timestamp: number,
  isPlaying: boolean,
  sentAt: number,
  updatedAt: number
}
```

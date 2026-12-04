# Monopoly: Maghrib

A complete, client-side **Nuxt 4** multiplayer & AI Monopoly-inspired board game featuring a shared **Three.js 3D board stage**, **12 stylized characters & 12 interactive 3D GLB game pieces**, up to **8 players**, live auctions, trading, procedural multi-track Howler audio, and **zero-backend PeerJS WebRTC online multiplayer**.

---

## Features

- **Up to 8 Players Across Three Game Modes**:
  - **Online Multiplayer (2–8 Players)**: Private rooms with 6-character codes (`X7K9MP`) and shareable invite links (`/join?room=X7K9MP`) powered by PeerJS WebRTC reliable DataChannels.
  - **Single-Player vs AI (1–7 AI Opponents)**: Rule-based `Easy`, `Normal`, and `Hard` AI moguls—works offline once loaded.
  - **Local Multiplayer (2–8 Players)**: Pass-and-play on one device with optional AI bots in vacant seats.
- **12 Characters & 12 Genuine 3D GLB Tokens**: Interactive Three.js turntable preview, unique per-token movement personalities, and 8-slot non-overlapping board tile positioning (plus clean 2D fallback when WebGL is disabled).
- **Rich 3D Events & Police Jail Sequences**: Step-by-step per-tile hopping, mathematically accurate 3D dice face alignment, rising 3D houses/hotels, and animated Police Officer + Police Cruiser arrest escorts.
- **Comprehensive Settings & Accessibility**: Audio channel sliders + instant global Mute All, Graphics presets (`Low` / `Medium` / `High`), Animation Speed (`0.5x`–`2x`), Reduced Motion, Interactive Gameplay Hints (`?`), High-Contrast & Colorblind Badges.
- **Full 40-Space Ruleset**:
  - Moroccan land groups, train stations and utilities, plus Depart, L7ebs, Parking fabor, Sir l7ebs, Dariba, Zher and Sando9 lmfaja2at.
  - Monopoly 2× base rent, even-building houses & hotels with finite bank inventory (`32` houses / `12` hotels), mortgages/unmortgages, live auctions, player-to-player trading, debt resolution, and bankruptcy.
- **100% Client-Side Static Deployment**: Built with `ssr: false` (`npm run generate`) for static hosting on Vercel.

---

## Installation & Development

### Prerequisites
- **Node.js** `>= 22.22.3` (or `>= 24.15.0` LTS) and `npm`

### Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Typecheck
npm run typecheck

# Run unit tests (Vitest)
npm run test

# Generate static production build (.output/public)
npm run generate

# Preview generated static build locally
npm run preview

# Run Playwright E2E tests (after npm run generate)
npm run test:e2e
```

---

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket (or run `npx vercel` locally with your own account).
2. Vercel reads `vercel.json`:
   - **Build Command**: `npm run generate`
   - **Output Directory**: `.output/public`
   - **SPA Rewrite**: `/(.*) -> /index.html` so direct links such as `/join?room=X7K9MP` and page refreshes resolve cleanly.
3. No environment variables, databases, or server functions are required.

---

## Online Multiplayer Guide

### Creating a Room
1. Open **Play Online** -> set your display name and avatar -> click **Create Room**.
2. A cryptographically random 6-character room code (e.g., `X7K9MP`) is generated and registered under `empire-city-room-X7K9MP` on the PeerJS signaling server.
3. Share the **Room Code** or click **Copy Invite Link** (`https://your-domain.vercel.app/join?room=X7K9MP`).
4. Optionally add AI bots to empty seats, configure Starting Cash / Pace / AI Difficulty, wait for guests to mark **Ready**, and click **Start Game**.

### Joining a Room
1. Open the invite link directly **or** open **Play Online**, enter your username and the 6-character room code, and click **Join Room**.
2. Pick an available character and click **Mark Ready**.

---

## Networking Architecture

- **Star Topology (Host-Authoritative)**:
  - Every guest opens one WebRTC reliable DataChannel directly to the Host peer.
  - The Host browser maintains the authoritative `GameState`, generates cryptographically secure dice rolls (`crypto.getRandomValues`), validates every `ACTION_REQUEST` with Zod + connection-identity checks, advances turns/AI, persists snapshots to `localStorage`, and broadcasts `GAME_STATE_SYNC` updates.
  - Guests store `{ roomCode, playerId, reconnectToken }` in `localStorage` so refreshing or briefly dropping lets them automatically reconnect via `RECONNECT_REQUEST`.

---

## Known WebRTC Limitations & Optional TURN Configuration

- **Symmetric NATs / Corporate Firewalls**: Peer-to-peer WebRTC uses Google STUN servers (`stun:stun.l.google.com:19302`) by default. Strict enterprise/carrier NATs may block direct P2P hole-punching unless a TURN relay is provided.
- **Optional TURN Relay**: Open **Settings -> Optional TURN Relay (WebRTC)** to supply your own `turn:` URL, username, and credential (persisted locally in your browser).
- **Deployment-Wide TURN**: `VITE_WEBRTC_ICE_URL` points to a browser-accessible HTTPS endpoint that issues short-lived ICE credentials as `{ "iceServers": [{ "urls": ["turns:relay.example.com:443?transport=tcp"], "username": "...", "credential": "..." }] }`. The static build includes only the endpoint URL. Keep provider keys on the credential issuer. For cross-origin endpoints, allow the game's deployed origin. Both peers fetch credentials when connecting and preserve direct connections where available. Locally saved TURN settings take precedence.
- **Host Dependency**: If the Host closes their browser permanently, the room ends and guests are notified that the room is unavailable.

---

## Troubleshooting

- **"Room not found or host is offline"**: Verify the 6-character code, ensure the host still has the lobby/game tab open, and refresh if the public PeerJS signaling connection timed out.
- **Browser autoplay muted music**: Click the top-right Music icon after interacting with the page to start the background soundtrack.

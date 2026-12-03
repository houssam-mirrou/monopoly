# Monopoly: Empire City — Architecture & Multiplayer Protocol

## 1. Deployment & Runtime Constraints
- **100% Client-Side Static Nuxt 4 SPA**: Configured with `ssr: false` and generated with `npm run generate` into `.output/public` for zero-backend static hosting on Vercel.
- **No Application-Owned Server or Database**: No Express, NestJS, Nuxt server API routes, Firebase, Supabase, or databases.
- **Public Signaling + P2P WebRTC**: PeerJS establishes reliable WebRTC DataChannels (`reliable: true`) between guests and the room host via PeerJS's public signaling server (with optional user-configurable STUN/TURN ICE servers for restrictive NATs).

---

## 2. Core Game Engine (`app/engine/`)

Pure TypeScript modules with zero Vue, Pinia, or PeerJS dependencies:

- `boardEngine.ts` — Board topology, space lookup, monopoly ownership detection, even-building validation, property rent calculation (base, monopoly 2x, 1–4 houses, hotel, railroad scaling, utility 4x/10x roll multipliers, mortgaged = $0).
- `economyEngine.ts` — Cash transfers, passing GO (`+$200`), taxes, mortgage (`+50%` price), unmortgage (`-55%` price = 110% of mortgage value), finite bank house (32) and hotel (12) inventory, building construction/sale (`50%` refund), net worth calculation, and bankruptcy asset liquidation (to creditor or bank).
- `jailEngine.ts` — Sending to jail, consecutive doubles counter (3 doubles = Go to Jail), bail payment (`$50`), Get Out of Jail Free card usage, rolling for doubles (max 3 attempts; forced `$50` bail or debt resolution on 3rd failed roll).
- `auctionEngine.ts` — Live multi-player property auction state machine (starting bid, increments, pass tracking, active bidder rotation, winner settlement).
- `tradeEngine.ts` — Two-sided trade offer validation (cash, unimproved properties without houses/hotels on their color group, Get Out of Jail Free cards), acceptance, rejection, counteroffer.
- `turnEngine.ts` — Explicit turn phases (`WAITING_FOR_PLAYERS`, `TURN_START`, `AWAITING_ROLL`, `ROLLING_DICE`, `MOVING_PLAYER`, `RESOLVING_TILE`, `PROPERTY_DECISION`, `AUCTION`, `CARD_REVEAL`, `PAYING_RENT`, `DEBT_RESOLUTION`, `JAIL_DECISION`, `MANAGEMENT`, `TURN_END`, `GAME_OVER`) and `getValidActions(state, playerId)`.
- `gameEngine.ts` — Pure reducer `applyAction(state, action)` validating phase, player ownership/authority, cash sufficiency, duplicate action IDs, monotonic `stateVersion`, victory detection, and emitting typed `VisualGameEvent`s (`DICE_ROLLED`, `PLAYER_MOVEMENT_STARTED` with ordered `path`, `PLAYER_ARRESTED`, `HOUSE_BUILT`, `HOTEL_BUILT`, etc.).
- `aiEngine.ts` — Deterministic rule-based AI opponents (`easy`, `normal`, `hard`) generating standard `GameAction` intents (never bypassing engine validation).

---

## 3. Shared 3D Rendering & Animation Architecture (`app/rendering/`, `app/animations/`)

- **Single Shared WebGL Stage (`app/rendering/boardScene.ts`)**: Mounts one `THREE.WebGLRenderer` overlay synchronized pixel-accurately with `GameBoard.vue` (`boardCoordinates.ts`), automatically falling back to clean 2D SVG/CSS mode when WebGL is unavailable or disabled in Settings.
- **Genuine 3D Assets (`public/models/`)**: 12 GLB player tokens (`top_hat.glb` through `rocket.glb`), 2 Police NPCs (`police_officer.glb`, `police_cruiser.glb`), and 2 buildings (`house.glb`, `hotel.glb`) loaded via `GLTFLoader` (`modelLoader.ts`).
- **Deterministic 3D Dice (`diceRenderer.ts`)**: Maps every authoritative die value (`1..6`) to an exact quaternion placing that pip count on world `+Y` UP.
- **Decoupled Animation Queue (`animationManager.ts`, `animationQueue.ts`)**: Consumes unseen `VisualGameEvent`s sequentially (step-by-step tile hopping, police arrest escort, construction/card/transaction bursts), supports instant skip & reduced motion, and never alters authoritative `GameState`.

---

## 3. Star-Topology WebRTC Networking (`app/networking/`)

- **Host-Authoritative Star Topology**:
  - Host registers PeerJS ID `empire-city-room-${roomCode}` (6-char cryptographically random code from unambiguous alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
  - Guests connect directly to the host peer; guests never connect to each other.
  - Host runs the authoritative `GameState`, validates every incoming `ACTION_REQUEST`, generates cryptographically secure dice rolls (`crypto.getRandomValues`), advances turns/AI, persists snapshots to `localStorage`, and broadcasts `GAME_STATE_SYNC` + `GAME_EVENT` to all connected guests.
- **Protocol & Validation (`protocol.ts`, `validation.ts`)**:
  - Every message is validated at runtime against a Zod discriminated union (`JOIN_REQUEST`, `JOIN_ACCEPTED`, `JOIN_REJECTED`, `PLAYER_JOINED`, `PLAYER_LEFT`, `PLAYER_READY`, `CHARACTER_SELECTED`, `LOBBY_UPDATED`, `GAME_STARTED`, `ACTION_REQUEST`, `ACTION_ACCEPTED`, `ACTION_REJECTED`, `GAME_STATE_SYNC`, `GAME_EVENT`, `TRADE_OFFER`, `TRADE_RESPONSE`, `PING`, `PONG`, `RECONNECT_REQUEST`, `RECONNECT_ACCEPTED`, `GAME_OVER`).
  - Enforces max message payload size, per-peer rate limiting, connection-bound identity verification (`connectionPeerId -> authenticatedPlayerId`), duplicate `actionId` deduplication, and `expectedStateVersion` checks.
- **Disconnections & Reconnections**:
  - 5-second heartbeat (`PING`/`PONG`) and 15-second timeout detection.
  - Guests store `{ roomCode, playerId, reconnectToken, username }` in `localStorage` so refreshing or briefly dropping lets them send `RECONNECT_REQUEST` and immediately receive the authoritative `GAME_STATE_SYNC`.
  - During a guest disconnection grace period, the host sees connection status and can wait, pause, or replace the disconnected guest with an AI player.
  - If the host closes permanently, guests receive a clear Room Unavailable dialog (no split-brain state).

---

## 4. State Management (`app/stores/`)

- `profile.store.ts` — Local player username, preferred character, preferred 3D token, and reconnect credentials.
- `settings.store.ts` — Audio channels (Master, Music, SFX, UI, Mute All), Graphics presets (`low` | `medium` | `high`, shadows, particles, 3D toggles, camera perspective, FPS cap), Animations (`0.5x`–`2x` speed, toggles, reduced motion), Accessibility (`showHints`, `guidedTutorial`, `largeText`, `highContrastProperties`, `colorblindBadges`), and optional TURN config.
- `lobby.store.ts` — Room metadata, 8 player seats, character + token claims, ready flags, match rules, and host/guest role state.
- `multiplayer.store.ts` — PeerJS connection status, peer latency, connected guests map (up to 7 guests + host = 8 players), action queue/ack tracking, and disconnect/reconnect dialogs.
- `game.store.ts` — Reactive `GameState` mirror paired with `animationManager`, active modal triggers, selected board space, activity feed, and local persistence (`localStorage` versioned v2 saves).

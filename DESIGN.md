# Monopoly: Maghrib — Design System & Stitch Screen Mapping

> Extracted from Google Stitch project **`Monopoly: Empire City Web Game`** (`projects/1917388785488163731`) and design system asset **`assets/canvas_node_node_8609318446981491964`**.

Sections 1–8 document the original Stitch references. Section 9 documents the active Moroccan refresh.

---

## 1. Visual Direction & Philosophy

**Monopoly: Empire City** uses a tactile **2.5D board-game aesthetic** inspired by *Monopoly Plus*, *Monopoly GO*, and modern Nintendo strategy games:

- **Theatrical Stage**: Deep Navy (`#101827`) gradient canvas (`from #060E1D via #101827 to #141C2B`) with an ambient glowing miniature isometric city backdrop (`city_isometric_center.jpg`).
- **Tactile Game Surfaces**: Translucent dark-navy glass HUDs (`bg-dark-surface-container/95 backdrop-blur-md`) paired with crisp **Cream White** (`#FFF7E6`) collectible Title Deed cards, Chance/Chest cards, and board tiles.
- **Arcade Physicality**: Interactive primary/secondary action buttons feature a 3D bottom lip (`border-b-4`) that depresses (`active:translate-y-0.5 active:border-b-0`) on click.
- **Zero Corporate Chrome**: Full-viewport game arena without website navbars, sidebars, or generic SaaS cards.

---

## 2. Color Palette

### Core Brand & Action Colors
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `deep-navy` | `#101827` | Primary stage background |
| `emerald-green` | `#16A34A` | Primary positive CTA (`Play Now`, `Roll Dice`, `Buy Property`, `Start Game`) |
| `golden-yellow` | `#F5C451` | Currency, active turn glow, prestige accents, secondary CTAs |
| `cream-white` | `#FFF7E6` | Collectible property cards, board tiles, primary text on dark |
| `vibrant-red` | `#EF4444` | Auctions timer, alerts, destructive actions, Chance accents |
| `royal-blue` | `#3B82F6` | Player 1 / Businessman accent, Community Chest, info badges |
| `empire-purple` | `#8B5CF6` | Player 3 / Hacker accent, special events |

### Dark & Light Surface Scales (Stitch Design Tokens)
| Token | Dark Mode | Light / Card Mode |
| :--- | :--- | :--- |
| `primary` / `on-primary` | `#62DF7D` / `#003914` | `#006B2C` / `#FFFFFF` |
| `secondary` / `on-secondary` | `#F0C04D` / `#3F2E00` | `#785A00` / `#FFFFFF` |
| `tertiary` / `on-tertiary` | `#ADC6FF` / `#002E6A` | `#0058BE` / `#FFFFFF` |
| `error` / `on-error` | `#FFB4AB` / `#690005` | `#BA1A1A` / `#FFFFFF` |
| `surface-container-lowest` | `#060E1D` | `#FFFFFF` |
| `surface-container-low` | `#141C2B` | `#F1F3FF` |
| `surface-container` | `#18202F` | `#E8EEFF` |
| `surface-container-high` | `#222A3A` | `#E0E8FD` |
| `surface-container-highest` | `#2D3545` | `#DBE2F8` |
| `outline` / `outline-variant` | `#879485` / `#3E4A3D` | `#6E7B6C` / `#BDCABA` |

### Board Property District Colors
| Group | Token | Hex |
| :--- | :--- | :--- |
| Brown (Old Dock / Harbor Row) | `prop-brown` | `#8B4513` |
| Sky Blue (Skyline District) | `prop-sky` | `#38BDF8` |
| Pink (Neon District) | `prop-pink` | `#EC4899` |
| Orange (Sunset District) | `prop-orange` | `#F97316` |
| Red (Crimson District) | `prop-red` | `#EF4444` |
| Yellow (Gold District) | `prop-yellow` | `#FACC15` |
| Green (Emerald District) | `prop-green` | `#16A34A` |
| Indigo / Dark Blue (Royal & Empire) | `prop-indigo` | `#2563EB` |

---

## 3. Typography

- **Display / Headlines (`Boogaloo`)**: Arcade-marquee personality for titles, game logos, screen headers, character names, and property deed headers.
- **Titles / Body / Labels (`Capriola`)**: Friendly rounded sans-serif for descriptions, HUD labels, buttons, and feed entries.
- **Numbers / Currency / Dice / Timers (`Sometype Mono`, weight 700, `tabular-nums`)**: Prevents layout jitter when balances, bids, or timers animate.

| Token | Font | Size / Line Height | Letter Spacing |
| :--- | :--- | :--- | :--- |
| `display-xl` | Boogaloo | 56px / 60px | 0.5px |
| `display-lg` | Boogaloo | 40px / 44px | 0.25px |
| `headline-lg` | Boogaloo | 32px / 36px | 0.25px |
| `headline-md` | Boogaloo | 24px / 28px | 0.15px |
| `title-lg` | Capriola | 20px / 26px | 0px |
| `title-md` | Capriola | 16px / 22px | 0px |
| `body-lg` | Capriola | 15px / 22px | 0px |
| `body-md` | Capriola | 13px / 18px | 0px |
| `label-lg` | Capriola | 14px / 18px | 0.25px |
| `label-sm` | Capriola | 11px / 14px | 0.4px |
| `mono-lg` | Sometype Mono | 20px / 24px | -0.5px |
| `mono-md` | Sometype Mono | 14px / 18px | -0.25px |

---

## 4. Spacing, Radii, Elevation & Motion

- **Spacing Scale**: `gutter-xs` (4px), `gutter-sm` (8px), `gutter-md` (16px), `gutter-lg` (24px), `gutter-xl` (32px), `section` (48px), `page-margin` (24px).
- **Border Radii**: `sm` (6px), `DEFAULT` (10px), `md` (12px), `lg` (16px), `xl` (24px), `full` (9999px).
- **Board Perspective**: `.board-stage { perspective: 1400px }` and `.board-3d { transform: rotateX(12deg); box-shadow: 0 28px 50px -12px rgba(0,0,0,0.75), 0 10px 0 0 #785A00 }`, toggleable or adjustable for zoom/pan and reduced motion.
- **Motion Curves**:
  - `state-change`: `100ms ease-out`
  - `surface-enter`: `240ms cubic-bezier(0.2, 0.8, 0.2, 1)`
  - `surface-exit`: `150ms cubic-bezier(0.3, 0, 1, 1)`

---

## 5. Extracted Local Assets (`public/`)

Downloaded directly from Stitch project `1917388785488163731` into `public/images/`:
- `public/images/city_isometric_center.jpg` — Isometric Empire City island centerpiece
- `public/images/char_businessman.jpg` — The Businessman portrait
- `public/images/char_engineer.jpg` — The Engineer portrait
- `public/images/char_hacker.jpg` — The Hacker portrait
- `public/images/char_investor.jpg` — The Investor portrait
- `public/images/char_explorer.jpg` — The Explorer portrait
- `public/images/char_architect.jpg` — The Architect portrait
- `public/images/prop_empire_tower.jpg` — Empire Tower illustration
- `public/images/icon_chest.jpg` — Community Chest emblem
- `public/images/icon_chance.jpg` — Chance card emblem
- `public/images/icon_jail.jpg` — Empire Jail emblem

Additional bespoke inline/SVG assets in `app/components/` and `public/tokens/` (matching the Stitch color palette):
- Character board tokens (Gold Briefcase, Wrench, Cyber Deck, Golden Bull, Compass, Skyscraper)
- Corner space emblems (GO, Free Parking, Go To Jail) and Railroad/Utility badges
- House & Hotel 2.5D SVG markers

---

## 6. Stitch Screen -> Nuxt Page / Component Mapping

| # | Stitch Screen (`1917388785488163731`) | Nuxt Route / Component | Notes |
| :- | :--- | :--- | :--- |
| 1 | **Main Menu** (`node_4322885921474868658`) | `app/pages/index.vue` | Adds **Play Online** alongside Solo AI, Local Pass & Play, Continue Game, How to Play, and Settings |
| 2 | **Game Mode & Config** (`node_15223791535904192727`) | `app/pages/setup.vue` (Step 1) | Mode selector (Solo AI vs Local Pass & Play), player count, AI difficulty, starting cash, pace, house rules |
| 3 | **Character Selection** (`node_11590863428628434005`) | `app/pages/setup.vue` (Step 2) & `app/components/characters/CharacterSelector.vue` | 6 characters, portrait spotlight, reaction mood preview (Victory/Surprise/Defeat), token preview; reused in Online Lobby |
| 4 | **Main Gameplay** (`node_3311750988171489770`) | `app/pages/game.vue` + `app/components/board/GameBoard.vue` | 11×11 grid (40 spaces) + isometric city center + 4 corner player HUDs + selected tile deed card + collapsible activity feed + floating bottom turn dock |
| 5 | **Property Purchase** (`node_12547672471825974126`) | `app/components/modals/PropertyPurchaseModal.vue` | Cream-white Title Deed card with full rent schedule, Buy vs Start Auction |
| 6 | **Property Portfolio** (`node_7745552594037417497`) | `app/components/properties/PropertyPortfolioModal.vue` | Grouped by district, Build House/Hotel (even-building rules), Sell House, Mortgage/Unmortgage |
| 7 | **Trading Interface** (`node_10169883450177727059`) | `app/components/trading/TradeModal.vue` | Two-sided split, fairness meter, cash sliders, property & Get Out of Jail Free selection, Counteroffer / Accept / Decline |
| 8 | **Auction Interface** (`node_16394867806754651176`) | `app/components/modals/AuctionModal.vue` | Live countdown, current highest bid & leading bidder, per-player status row, `+$10` / `+$50` / `+$100` / `Pass` |
| 9 | **Chance & Community Chest** (`node_868022264393016432`) | `app/components/modals/CardRevealModal.vue` | Gold/Emerald reward styling vs Red error penalty styling with GSAP flip reveal |
| 10 | **Jail Interaction** (`node_10014022704892828087`) | `app/components/modals/JailModal.vue` | Turn counter (`TURN X OF 3`), Roll for Doubles, Pay $50 Bail, Use Get Out of Jail Free Card |
| 11 | **In-Game Settings** (`node_10117522081045214269`) | `app/components/modals/SettingsModal.vue` | Master/Music/SFX sliders, animation speed (`Normal`/`Fast`/`Instant`), reduced motion, save/exit/restart |
| 12 | **Victory Screen** (`node_342025438254955568`) | `app/components/modals/VictoryModal.vue` | Champion podium, net worth breakdown, player rankings, duration, confetti, Play Again / Main Menu |

### Online Multiplayer Extension Screens (Built Strictly to Design System)
| Screen | Nuxt Route / Component | Visual Alignment |
| :--- | :--- | :--- |
| **Online Multiplayer Menu** | `app/pages/online.vue` | Two-card split matching `Game Mode & Config` (`Create Room` vs `Join Room`), username config, saved session reconnect banner |
| **Join Room (Direct / Invite Link)** | `app/pages/join.vue` | Supports `?room=X7K9MP` URL param, room code input, username input, connection status |
| **Multiplayer Lobby** | `app/pages/lobby.vue` | Large room code display + copy code/invite buttons, 4 illustrated player slots with ready/host/connection badges, inline character picker, host match rules, Start Game / Leave Room |
| **Connection Status & Reconnection Dialogs** | `app/components/multiplayer/ConnectionStatusBadge.vue`, `app/components/modals/ReconnectModal.vue`, `app/components/modals/DisconnectNoticeModal.vue` | Translucent dark navy modal styling, golden/emerald/red status pills matching `badge-status` |

---

## 7. v2 Upgrade: 8-Player Stage, 12 Characters, Genuine 3D Scene & Tactile Settings

> Generated via Google Stitch MCP (`generate_screen_from_text`, design system `assets/c1f9ff0db6424289817d854bd1ea5643` / `Empire City`) inside project `projects/1917388785488163731`.

### Upgraded Stitch Screens Mapped to Implementation
| Stitch Screen | Screen ID | Target Implementation | Key Visual & Structural Upgrades |
| :--- | :--- | :--- | :--- |
| **Eight-Player Online Multiplayer Lobby** | `5aef19377042485186237ec7ad1831f7` | `app/pages/lobby.vue` | 12-col layout: 4x2 grid of 8 compact player cards (`#1A2438`, `rgba(245,196,81,0.12)` rim), host crown, AI Bot buttons, 3D token badges + right rail Character & interactive 3D Token Preview card + Host Match Settings |
| **Eight-Player Main Gameplay Arena** | `94a6492902864186ba13aefb02ba8af7` | `app/pages/game.vue`, `app/components/board/GameBoard.vue` | 4 flanking compact Player HUD cards on the left + 4 on the right on desktop (`1440x900`), mobile horizontal strip + sticky bottom dock, shared Three.js 3D board stage + 2D fallback, quick speaker mute toggle, and accessible tooltip hints |
| **Character & 3D Piece Selection** | `026266e8c21348498e4944bd1c6977ac` | `app/components/characters/CharacterSelector.vue`, `app/components/characters/TokenPreview3D.vue` | 12-character roster across two groups (`Empire Legends` & `Stage Wildcards`), left spotlight pairing full portrait with interactive Three.js 3D token pedestal (Rotate Left / 360° Auto-Spin / Rotate Right) + 4 reaction moods (`Happy`, `Sad`, `Surprised`, `Victory`) |
| **Settings Modal (Audio, Graphics, Animations, Accessibility)** | `98a93382442342129b1aafc4f38833a1` | `app/components/modals/SettingsModal.vue` | Tabbed modal (`Profile`, `Audio`, `Graphics`, `Animations`, `Accessibility`, `Network & Game`) with live volume sliders, immediate `Mute All`, presets, animation speed, hints, and outside-match player name editing |
| **First-Visit Welcome & Player Name Selection** | `79059a4f767a48b381b39ac58e542a2d` | `app/components/modals/WelcomeModal.vue` | Mandatory blurred dark-navy onboarding dialog with Empire City crest, concierge character portrait, validated 2–20 character name input, visibility hint, and preserved deep/invite-link continuation |
| **Two-Sided Collectible Trading Modal** | `f1a7b3f3793c48b68381846526b618af` | `app/components/trading/TradeModal.vue`, `TradePropertyCard.vue` | Up to 8 colored rival selector cards, two-sided My/Their Offer split, animated exchange arrows, miniature collectible deed cards with distinct board group vs owner color dots, cash quick chips, value/fairness summary, and Accept/Decline/Counteroffer/Cancel flow |

### v2 Assets Added Locally
- **6 New Character Portraits** (`public/images/`): `char_racer.jpg`, `char_royal.jpg`, `char_captain.jpg`, `char_magician.jpg`, `char_chef.jpg`, `char_astronaut.jpg`.
- **16 Genuine GLB 3D Models** (`public/models/` generated via `scripts/generateModels.mjs`):
  - **12 Playable Tokens** (`public/models/tokens/`): `top_hat.glb`, `wrench.glb`, `robot.glb`, `bull.glb`, `compass.glb`, `skyscraper.glb`, `sports_car.glb`, `crown.glb`, `ship.glb`, `wand.glb`, `chef_hat.glb`, `rocket.glb`.
  - **2 Police & Jail Cinematic Models** (`public/models/npcs/`): `police_officer.glb`, `police_cruiser.glb` (with flashing `light_red` / `light_blue` beacons).
  - **2 Property Building Models** (`public/models/buildings/`): `house.glb`, `hotel.glb`.
- **Expanded Audio Suite** (`public/sounds/`): Multi-context BGM (`bgm_menu.wav`, `bgm_lobby.wav`, `bgm_game.wav`, `bgm_victory.wav`), gameplay SFX (`dice_bounce.wav`, `car.wav`, `rent.wav`, `auction.wav`, `siren.wav`, `jail_door.wav`, `build.wav`, `hotel.wav`, `bankrupt.wav`), and UI SFX (`ui_hover.wav`, `ui_click.wav`, `ui_select.wav`, `ui_notify.wav`).

---

## 8. Moroccan Darija (Arabizi LTR) Localization & Dirham (`DH`) Update

### 8.1 Stitch Screens Updated for Darija Localization (`projects/1917388785488163731`)
Generated four localized desktop design references in the active Stitch project reusing the canonical design system tokens (`#101827`, `#FFF7E6`, `#16A34A`, `#F5C451`, `Boogaloo` / `Capriola` / `Sometype Mono`):
- **Main Menu (Darija)** — `projects/1917388785488163731/screens/adb1047c471b41eeb490530254f7ebdc` (`Mer7ba bik`, `Beddel smiytek`, `L3eb online`, `L3eb m3a s7abek`, `L3eb m3a botat`, `Kemmel l3ba`, `Kifach tl3eb`, `Parametres`, Moroccan deed showcase).
- **Main Gameplay HUD (Darija)** — `projects/1917388785488163731/screens/325711dcb27849e7a7256a2564cc57eb` (Moroccan city board tiles, `Daba nobtek!`, `Rmi zher`, `Chri l3a9ar`, `Dlala`, `Tbdal`, `L3a9arat dyali`, `Sali nobtek`, `DH` currency).
- **Two-Sided Collectible Trading Modal (Darija)** — `projects/1917388785488163731/screens/bed835d20d914129b1f069ade34da80f` (`Chno ghadi t3ti` / `Chno ghadi takhod`, grouped Moroccan property cards, `+50 DH`–`+500 DH` chips, and `Hadra binatkom` private conversation panel with quick negotiation pills).
- **Multiplayer Lobby (Darija)** — `projects/1917388785488163731/screens/854a750d800d4636b06fa51acaeb3f68` (`L3aba`, `Code dyal room`, `Wajed`, `+ Zid bot`, `I3dadat dyal l3ba`, `Bda l3ba`).

### 8.2 Voice, Typography & Currency Rules
- **Script & Direction**: Natural Moroccan Darija written exclusively in Latin characters + Arabizi numbers (`3` = ع, `7` = ح, `9` = ق, `5/kh` = خ, `2` = ء, `gh` = غ, `ch` = ش). **Strictly Left-to-Right (`dir="ltr"`)** with zero Arabic-script glyphs in built-in copy.
- **Currency Formatting**: All amounts display in Moroccan Dirhams (`DH`) via `formatDH()` using space grouping: `200 DH`, `1 500 DH`, `12 000 DH`, `+500 DH`, `-150 DH`. Dollar (`$`) and `USD` labels are completely removed.

## 9. Monopoly Maghrib visual refresh

The shared Tailwind palette brings dark Majorelle blue, brass, cream, terracotta, and emerald to the menus, lobby, game shell, trade and chat surfaces, settings, notifications, and victory presentation. Menu, onboarding and gameplay backgrounds use faint geometric tilework. The game board keeps its full-height stage and compact information rail, and the existing land, railway and player colors carry through the theme.

`app/data/board.ts` is the image registry for board tiles and sidebar cards. Special tile art lives in `public/images/medina/` as individual 360px WebP dioramas. Repeated Chance and Chest spaces share their respective deck art. The income tax and luxury tax each have a dedicated illustration. The local `medina.webp` is used by the menu, setup and board center.

The Stitch project returned 12 original designs, with HTML exports available through `download_file`. The historical screenshots used for review were rendered from that HTML because Stitch returned empty screenshot fields. The four Darija screen IDs in section 8.1 returned 404 during the refresh. Stitch `generate_screen_from_text` returned new screen IDs for the 3×3 asset sheet, neighborhood hero, and style reference, but their screen and file resources also returned 404, including after retrying with Flash-Lite. The shipped dioramas and hero use the built-in ImageGen fallback. The Stitch-generated references were the sheet `78958ca86a1c440d9992046f9aa5a4d7`, hero `507a9f25fc804e7a9db76340687e2226`, desktop style reference `19cbbbc0478c4e989cb156c6be2179e2`, and Flash-Lite retry `af93b1e4b34044e0b84e97c693ce5eaf`. The asset sheet prompt specified equal cells, sand backdrops, an isometric miniature and the nine Moroccan tile subjects. The luxury-tax prompt specified a sandstone duty office, dirham coins and a gold bracelet. The hero prompt specified a square twilight medina with terracotta buildings, blue doors, palms, lanterns and the Atlas Mountains.

## 10. Collectible decks and board miniatures

The existing Stitch gameplay, property purchase, Chance & Community Chest, and jail designs informed this pass. Their exported HTML showed the original paired cards and the compact title-deed layout. The new Stitch generation returned desktop reference `36205843aa97466f910a6a6e0aa5ddbf` and illustration references `c22e370ad2de4c6da401402e93d607f3`, `6f9a24433486465db7710f76aa20d704`, and `49bab3c3223344b582f15964383d7f61`. Screen and file exports for those new IDs returned 404.

The new local Zher and Sando9 card illustrations use built-in ImageGen. Zher's artwork pairs a sculpted brass question mark and astrolabe with Majorelle zellige. Sando9 pairs a cedar-and-brass chest and dirham coins with green riad tilework. Both use wide crops for a full-bleed reveal and the deck information panel, while the compact tiles retain their square illustrations. The reveal uses a brass frame, a cream effect area, and an action or waiting state. Tone remains visible in the card title treatment.

The arrest pickup is authored in `scripts/generateModels.mjs`. Its white and blue body, red and green side stripe, two roof lamps and open load bed read from the overhead camera. Its origin faces +Z and its load bed is centered at local Z −0.36 with floor at Y 0.26. If the pickup dimensions change, update the boarding offsets in `policeAnimation.ts`. Houses and hotels use a consistent green gabled house and a larger red hotel with a brass cornice. District colors continue to identify ownership groups.

## 11. Property collection and shared deeds

The purchase, portfolio, auction, trading, and gameplay Stitch references were inspected using their original HTML exports. Four `generate_screen_from_text` requests covered the cities, districts, rail stations, and coastal or residential properties. Stitch reported completed illustration and deed references. It returned 404 for the new screen and file exports, so the replacement artwork was completed with built-in ImageGen.

Sixteen individual WebPs were cropped from four separately prompted illustrations with four distinct dioramas each. The upgraded locations are Agdal, Ain Diab, Anfa, Bouskoura, Casablanca, Essaouira, Fes, Gare Casa, Gare Rabat, Gare Tanger, Hay Riad, Ifrane, Maarif, Palmeraie, Rabat, and Safi. The other twelve purchasable spaces retain their existing artwork. The dioramas are location-inspired renderings, with references including the [ONCF station names](https://www.oncf.ma/content/download/120129/2802244/file/Plan%20de%20transport%20Al%20Boraq%20CAN.pdf#page=1) and [Moroccan tourism office imagery for Safi](https://visitmorocco.com/fr/voyage/safi).

`app/data/board.ts` maps each property to its local image. `PropertyDeed.vue` renders the common group color, contained artwork, owner, price, applicable rent, and building costs and status. The property sidebar and purchase dialog retain the rent breakdown. The deed uses the same board engine rent calculations as gameplay. Trade and portfolio embed the compact view and keep their own existing actions. The tile keeps the same illustration footprint and construction and token placement. It loads a local WebP preview from `public/images/properties/thumbnails/` while larger artwork is reserved for the deeds.

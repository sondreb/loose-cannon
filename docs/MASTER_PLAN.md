# Loose Cannon — Master Plan (Overseer Roadmap)

Last updated: 2026-12-20 (camera and REX shootout)

Track completion in `docs/STATUS.md`. This file is the **ordered backlog** for autonomous development. Prefer finishing higher milestones before lower ones unless a dependency forces otherwise.

## North star

A fun, playable **local multiplayer** crime sandbox: recruit a posse, run jobs, fight on isometric streets, spend loot, and come back for more — without production infra.

**Tone:** 18+ dark humor, strong language, violence, suggestive club content. Not family-friendly.

## Milestone checklist

### M0 — Foundations (done)

- [x] Monorepo: client / server / shared
- [x] Local WS server + Vite client (`npm run dev`)
- [x] Shared protocol types
- [x] Azure beta deploy path (optional; not required for Mode A play)
- [x] Downloadable local play-test package with a private in-memory server
- [x] AGENTS.md + overseer scripts/skills

### M1 — Vertical slice (done)

- [x] Isometric city + free move + click move
- [x] Buildings / POIs / shops / dialogue / recruit
- [x] Combat + attack-move + wipe loot + respawn
- [x] Posse UI, loadout, SFX, proximity chat
- [x] Harden: `npm run smoke` / `npm run build`; document bugs in STATUS

### M2 — Content spine (done)

- [x] Job board / fixer UI (Rita Fix)
- [x] Mission instances (`mi_*` warehouse + outdoor jobs)
- [x] Starter jobs (smash, warehouse, protection, debt)
- [x] Mission rewards (cash + rep)
- [x] Briefing copy (CF understatement)
- [x] Tutorial / first-session flow

### M3 — Heat, reputation, progression

- [x] Heat meter + decay + Vince lay-low + shop markup
- [x] Reputation gates for shop stock
- [x] District map UI (**free roam** — rep is advisory for outdoor walk; gates remain for gear/jobs)
- [x] **Memorial wall** for dead named goons (Cannon Fodder beat)
- [x] Goon stats feel distinct (aim / muscle / guts / speed clearly change outcomes + UI readability)
- [x] Optional: crash-pad stash UX polish / stash tutorial tip

### M3.5 — Realms (segregated instances) — **done**

Full design: [realms.md](./realms.md). Friend groups on one beta/in-memory server without auth.

- [x] **Protocol:** `auth.realm?`, `auth.ok.realmId`, snapshot `you.realmId`
- [x] **Server:** multi-`GameWorld` map; isolate units/combat/chat/AI/missions per realm
- [x] **Default realm** `public` when field empty; normalize id (lowercase, `[a-z0-9_-]{1,32}`)
- [x] **Client login:** optional Realm field; prefill from `?realm=` / `?name=`
- [x] **Invite link** copy (`?realm=code`); HUD shows current realm
- [x] Name uniqueness **per realm**; empty named realms destroyed on last leave; process restart wipes all
- [x] Works on local Mode A **and** Azure beta (same in-memory multi-world process)
- [x] Smoke / health: multi-realm isolation + `/health` `byRealm`

### M4 — Local multiplayer social (P4 light)

- [x] Parties: invite, leave, shared objective when in mission *(party is within a realm)*
- [x] Presence / who is online in hub *(realm-scoped)*
- [x] Chat channels: proximity (done) + party (`/p` or channel flag)
- [x] Co-op mission start with party (same instance layer / shared outdoor contract, same realm)
- [x] Optional polish: party kick UI confirm, shared hold progress, loot split

### M5 — Combat & AI depth

- [x] Range readability (selected-unit weapon range ring; war/combat)
- [x] Cover / true line-of-sight blocking (walls block; soft cover wall-hug)
- [x] Enemy AI roles (shooter, rusher, coward/flee)
- [x] Weapon feel pass (hit feedback, miss whiz; audio already per-weapon)
- [x] Ammo clarity / balance pass; note numbers in STATUS
- [x] Simple stuck-path recovery / click path that routes around building shells better
- [x] Indoor / combat micro-path (blocked short hops A*; walk-line clear; Doc clears downed)

### M6 — Presentation & feel (Mode A)

- [x] Combat-scene style ground / rain / neon buildings / prop sprites
- [x] The Titty Twister (gentlemen's club, tip→reveal stages, VO, profiles)
- [x] Free outdoor roam (no district soft-kick)
- [x] Mobile full-screen dialogue/modals + larger portraits
- [x] Longer kill / wipe / loot notify toasts
- [x] More mission templates (2–4 new outdoor or instance jobs)
- [x] Day/night or district lighting tint (lightweight)
- [x] Directional goon sprites / walk bob polish (iso flip + two-beat bob; single-sheet art)
- [x] Mobile touch polish (move + fire + interact reliability)
- [x] HUD / event-log readability pass (mobile + desktop)
- [x] Mission complete/fail feedback polish (payday SFX + toast outcome)
- [x] Safe-zone fire combat-log spam throttle
- [x] Extra outdoor kill job (`pier_punch` / Pier Punchers)

### M7 — Content density (after M3 memorial)

- [x] Second instanced mission (garage / Chop Shop Sweep — shipped with M6 pack)
- [x] Third+ instanced mission (coldstore / Ice Box Eviction)
- [x] Fourth instanced mission (church / Chapel Cleanse)
- [x] More street hustles / POI interactions
- [x] Rival gang variety (names, gear, aggression)
- [x] Optional music bed (loop files, low volume; title / explore / action)
- [x] Street contract pack (orphan props + elite Vipers: toll_booth / keep_frozen / viper_nest)
- [x] Rival kill pack (lot_ride / silk_hit / chrome_out — Lot Lizards, Southside Slicks, Chrome Fists)
- [x] Temple pack (temple_sweat gym dual-use + west_wreck outdoor kill)
- [x] Outdoor Choir kill (`last_hymn` / `ai_church` — street beat next to chapel instance)
- [x] Hub building completion (human request 2026-08-23): Chop Shop / Warehouse / Cold Storage services; per-shop catalogs; bar/liquor drinks; jack→Tony + crate→Pete loops

### M6/M7 extension — Human-requested presentation and replayability (2026-09-08)

- [x] Original exportable GLB crew/street models, eight-direction animated atlases and reproducible local model studio
- [x] Real-time rotatable 3D crew inspection with idle/walk animation in the full editor
- [x] Concept-referenced generated facade art, projected masonry, volumetric roof details and fire escapes
- [x] Continuous world-space ground UVs, streetlights, wet reflections, steam and nearby-building cutaway
- [x] Compact crime-dossier HUD and artwork-led login; preserve mobile full-screen panels
- [x] Spatial gunfire, movement footsteps, weather/interior soundscape and audio lifecycle/resource bounds
- [x] Server-authoritative quick/clean contract bonuses, payday grades and cash-only repeat raids
- [x] Monotonic 30 Hz fixed-step pacing, isolated realm routing and progression/interaction regression repairs
- [x] Final integrated browser/model/build/smoke verification and regression repair

### M6/M7 extension — Sunset Mile and Breakwater (2026-12-20)

- [x] Expand the connected outdoor city with safe and PvP districts, shops, rivals and piers
- [x] Guide a crew across town with interactive map routes, faster safe travel and formation recovery
- [x] Make The Dead Line playable from the opening block through either ending
- [x] Add original street architecture, coastal scenery, traffic, music and district ambience
- [x] Check outdoor reachability, interaction safety, crew following, payouts and desktop/mobile play

### M6/M7 extension — Camera and Double Feature (2026-12-20)

- [x] Stabilize camera focus and cache streets through wheel, keyboard and pinch zoom
- [x] Give solo crews a replayable three-round shootout with a choice between cashing out and risking the pot
- [x] Give the REX a projected screen and marquee, improve street lighting and score the transition into combat
- [x] Exercise both desktop and touch input, server authority, audio and progression

### M6/M7 extension — Tactical crew and The Widows’ Cut (2026-12-21)

- [x] Give individual crew members assignable jobs, promotions and timed combat orders with server validation
- [x] Make recruitment and Rita’s jobs accessible from safe streets, with touch controls and mission actions
- [x] Add a co-op robbery with a shared safe, optional second fight and extraction-based rewards
- [x] Improve weapon feedback, enemy readability, retreat control, crew portraits and the garage set

### M6/M7 extension — Character likeness (2026-12-21)

- [x] Match in-world actors to the 16 crew portraits and four named staff portraits
- [x] Share one crew identity across observers, equipment changes, the 3D viewer and memorials
- [x] Provide close-up and full-body inspection and verify the actual street textures

### M6/M7 extension — Named hires and auto-upgrade (2026-12-21)

- [x] Offer four named women with original portraits, histories, starting kits and matching 3D and street art
- [x] Tailor the adult cast’s outfits to the portraits and make dossiers accessible from the crew editor
- [x] Let each crew automatically equip the best usable loot for its members, with a manual switch and a loot receipt

### M6/M7 extension — Lights Out and raid rooms (2026-12-21)

- [x] Stage five private venue fights in distinctive rooms with an opening for player orders and a warning for dangerous exits.
- [x] Share one server-resolved flashbang per raid, including the vault. Preview the target area, show the stun and pay an optional extraction bonus.
- [x] Match equipped weapons to eight animated street attachments and the crew viewer. Check desktop and touch controls and reduced motion.

### M6/M7 extension — Neon Crossfire (2026-12-21)

- [x] Bring the wet neon street prototype into a playable encounter with solo and party extraction.
- [x] Extend street markings, signal lighting, reflections and inked characters to free roam. Check the view with and without the HUD.

### M6/M7 extension — City art (2026-12-22)

- [x] Carry the painted crossroads palette into free roam and indoor locations, preserving entrances and camera controls.

### M6/M7 extension — Street rides and breakable props (2026-12-22)

- [x] Drive stolen cars and motorcycles in free roam, intercept moving traffic, and react to street damage across clients.

### M6/M7 extension — Twister floor show and quieter selectors (2026-12-22)

- [x] Beta armory and flamethrower reactions
- [x] Civilian street encounters
- [x] Twister choreography, customers and flame spread
- [x] Single interior exit sign
- [x] Interactive Twister regulars and bar fights
- [x] Keep mobile raid exits clear during loot drops
- [x] Expand the Titty Twister with a raised stage, five performers, a jukebox and High Low. Simplify selection and hover across free roam, interiors and raids.

### M6/M7 extension — Boss style and crew loadout (2026-12-22)

- [x] Customize the player's face, build, outfit and colors. Match the 3D preview to the street, retain cosmetic preferences in the browser and separate crew duties from equipment on desktop and touch.

- [x] Fit the 24 cast models to their portrait features and refresh street frames. Add front-facing inspection, consistent touch controls and optional translucent panels.

- [x] Give fatal fire hits a distinct collapse, impact sound and cooling embers.

- [x] Open every safe-zone storefront with walkable rooms, clerks, services and a five-stop investigation.

- [x] Board Daydream Yacht at the north pier for a free sunset party with original music, lights and a three-woman floor show.

- [x] Raise crew detail and frame resolution, add expandable inspection and adjustable glass, and open a private encounter at Last Resort.

- [x] Refine portrait likeness across the 24-character cast and synchronize body, clothing and accessory movement with footsteps and breathing.

- [x] Add contact shading, directional hair highlights and dyeable garment textures to the portrait rigs, with compressed model delivery.

- [x] Refine portrait-specific facial geometry, hair movement and blinks. Animate heel-to-toe steps and match street cadence to distance travelled.

### M8 — Explicitly deferred (do not start unless user asks)

- [ ] Postgres / durable accounts
- [ ] Real auth (email/OAuth)
- [ ] Multi-region / matchmaking scale-out
- [ ] Full turf war seasons / player gangs at MMO scale
- [ ] Production anti-cheat pipeline

## Definition of “more complete” (near-term)

Autonomous work should treat the game as improving when:

1. New player: join → recruit → **job board** → **instanced mission** → pay → shop.
2. `npm run build` and `npm run smoke` pass after structural work.
3. `docs/STATUS.md` stays accurate.
4. Feel regressions (movement blocks, toast flash, unreadable mobile UI) are fixed when found — not left as “known forever.”

## Cycle protocol

Each overseer cycle implements **one** primary milestone item (or a tightly related pair), then updates STATUS + OVERSEER_LOG.

### Priority order for long unattended loops

1. Feel bugs / polish from STATUS known debt when critical
2. Optional content / presentation extras only if backlog re-opens
3. Never M8 / Mode B unless human asks
4. **If M0–M7 are all checked and no critical bugs:** health-check (build/smoke) **once**, log the stop, write `scripts/overseer/NO_WORK`, emit `OVERSEER_STOP: no_work`, and **do not invent features**. Headless loop must **exit** (no endless empty cycles / doc-only commits).

### Guardrails

- Mode A only (in-memory server).
- No force-push, no `git reset --hard`, no secret changes, no deploy unless user asked.
- Prefer fixing player-facing bugs over greenfield features when STATUS “known bugs” or play notes are critical.
- Art: may use Grok Imagine for sprites/portraits; keep GitHub-safe (no explicit nudity in repo assets).
- 18+ tone is intentional — do not sanitize language in game copy.

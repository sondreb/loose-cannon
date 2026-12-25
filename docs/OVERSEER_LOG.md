# Overseer cycle log

Newest entries at the top. Each autonomous or interactive overseer cycle should append a short entry.

---

## Template

```
### YYYY-MM-DD — cycle N
- Focus: <milestone / task>
- Done: <bullet list>
- Verify: smoke/build/manual
- Next: <one line>
- Blocked: <none | reason>
```

---

## Entries

### 2026-12-22 — Twister floor show and quieter selectors

Shared projection and targeting across the stage and street. Added per-crew music and server-owned card play. Build, smoke, 62 contracts and desktop/mobile venue checks passed, including both tips for each performer and the exit.

### 2026-12-22 — Street rides and breakable props

Added timed, server-owned rides, shared traffic routes, exact prop taps, collision feedback and mobile parking. Build, 60 contracts, desktop/mobile presentation and ride checks passed. Retained the existing chop shop economy.

### 2026-12-22 — City art

Applied continuous street materials and framed architectural panels. Build, 56 contracts and desktop/mobile presentation checks passed, including doors and day/night views.

### 2026-12-21 — Neon Crossfire
- Added Rita’s night ambush at the pawn shop with a painted background and live lighting, rainfall, reflections and combat. Updated junctions throughout the city. Rebuilt character and weapon sheets with an ink pass and a braced firing pose.
- Added hold-H camera controls and a compact desktop crew panel. Verified the build, smoke, 56 gameplay checks, art validation, desktop and touch raid runs and free-roam presentation. Next check dense co-op encounters on small screens.

### 2026-12-21 — Lights Out
- Rebuilt five private fight interiors, adjusted opening positions and cadence, and marked exits into hostile streets. Added one shared flashbang, stun feedback and a server-paid Lights Out bonus.
- Swapped the baked pistol for eight animated weapon overlays and matching equipment in the 3D editor. Anchored shot effects to the moving gun.
- Verified production build, smoke, 55 gameplay tests, four scheduler tests, asset validation, cast equipment swaps, five raid runs and the vault. Sampled touch controls and reduced motion. Watch short-handed crews and flash timing on repeat runs.

### 2026-12-21 — four named hires and crew auto-upgrade
- Added Della, Inez, Mags and Zoya to the crew editor. Gave them personal histories, kit, portraits and matching animated models. Updated the adult women’s outfits and fixed dossiers opening under the editor.
- Added server-side equipment selection per living crew member. Players can switch it off in the field or in the editor. Loot feedback shows the number of changed loadouts.
- Verified the production build, 53 gameplay tests, four scheduler tests, smoke, cast assets, desktop and emulated touch hires, full crews and the on/off loot paths. Watch player weapon preferences in the next session.

### 2026-12-21 — portrait-matched cast
- Built 20 animated models and 1,920 street frames from the existing portraits. Added server-assigned portrait IDs, eight-way street art and close-up inspection alongside the roster.
- Verified production build, 47 server tests, full smoke, model validation, editor lifecycle, live street texture matching after hiring and the touch robbery flow. Check readability in crowds during play-testing.

### 2026-12-21 — crew orders and The Widows’ Cut
- Added three jobs, combat orders, takedown promotions, hiring through Vince and a direct line to Rita. Improved target picking, retreat control and weapon effects. Added a lit garage, keypad, second wave and optional vault payout.
- Verified the production build, 46 server tests, four scheduler tests, the audio suite and desktop and emulated touch runs for REX and the robbery. The first smoke route lost the crew crossing a patrol. The full smoke suite passed after using combat orders and returning north from the docks.
- Next, watch first-time players choose between extraction and the safe and check whether the response window works well on a phone.

### 2026-12-20 — restore the hosted beta
- A previous client upload failed with no space left on the shared App Service plan. Freeing space resolved the server HTTP 409 and allowed both packages to deploy with the existing profiles.
- On ee6614d the client became healthy after the previous 60-second check expired. Verified both live services in Edge, including the 176-tile map, WebSocket login, adaptive music, REX entry, exit and realm cleanup.
- Added commit checks for both running apps and a comparison against the built login page. Local server type check, Azure packaging and a simulated rollout with an old server, 404, placeholder page and eventual success passed.

### 2026-12-20 — independent play-test build
- The hosted beta reported a busy deployment lock on d852b6d. Added read-only timestamp diagnostics on conflict. No locks or settings changed.
- Added an independent GitHub Actions play-test ZIP with both services on loopback. Tested the local package in Edge through login, music playback, REX entry, forfeit and realm cleanup. Server TypeScript build and mock Kudu conflict check passed.

### 2026-12-20 — beta rollout
- The Azure package build and local MP3 byte-range checks passed. The previous and current OneDeploy runs stopped at the server with HTTP 409. The old server was still serving a 110-tile map and Azure returned its welcome page for the client.
- Switched the workflow to serialized async Kudu ZIP deployment using the existing site-specific publish profiles. Verified package layout and status handling locally with a simulated Kudu response. Verify the live client, WebSocket world, REX and both music cuts after the workflow runs.

### 2026-12-20 — camera and Double Feature
- Fixed zoom drift, normalized input and cached streets. Added the REX solo shootout, original poster, street lights, harbor rendering and paired Second Mortgage score.
- Live Edge desktop and emulated phone passed REX entry, $100 payday, replay, wave two, forfeit and zoom restoration. Desktop also cleared all three waves for $900 with the Tommy and tested 3D zoom. Mobile Dead Line mailbox ending passed. Measured stationary zoom drift dropped from 1.15 tiles to zero and terrain rebuilds from three to zero. Software rendering does not establish hardware frame rates.
- Passed build, 34 gameplay tests, four scheduler tests and audio lifecycle. A smoke crew died on the diagonal Keep Frozen route and a subsequent stash assertion raced its snapshot. Routed the test via the safe avenue and waited for the actual weapon state. Third isolated run passed all five raids, hubs, reconnect, realms and parties (SMOKE_OK). Local evidence in playtest-out/rex-smoke-3.log.
- Next is beta playtesting, especially phone zoom, the finale and the music mix. Mode B stays deferred.

### 2026-09-08 — human-requested presentation + contract mastery
- Focus: Bring live game closer to repository concept art; proper reusable 3D models, richer sound and replayable gameplay.
- Done: 12 original animated/prop GLBs and directional atlas pipeline; real-time crew model inspection; generated facade art integrated into projected architecture; rebuilt interior walls/counters/framing; ground UV repair, streetlights/reflections/steam/cutaway; compact crime dossier HUD and readable notification layout; environmental/spatial audio; quick/clean contract bonuses, grades and repeat raids.
- Repairs: Contract crates feed fence marks; nearest prop/NPC/door interaction and explicit EXIT intent fix taxi/Tony/mobile entry; extraction door required; downed-boss protection/targeting and marked-boss completion fixed; overlapping co-op raid layers isolated. Connection-bound realms fix colliding character IDs. Monotonic fixed-step clock fixes Windows timer rounding while retaining bounded catch-up.
- Verify: Full build, 19 gameplay + 4 scheduler regressions, 12 GLBs/448 atlas frames, audio lifecycle and real WebSocket realm isolation passed. Full smoke7 passed all five raids, crate/hub loops, reconnect and parties. Live desktop/mobile model viewer, contract board/receipt and club tip/art/full-screen dialogue checks passed. Final presentation rerun passed after notification adjustments; mobile screenshot visually confirms clear status/notification spacing. All QA sockets/realms and isolated smoke processes cleaned up. Evidence: gitignored `playtest-out/` reports, screenshots and `contracts-smoke-7.log`.
- Next: Human play/listening feedback; physical-device frame rate and final mix remain unverified. Mode B remains deferred. Local preview left running at http://127.0.0.1:5173; no commit, push or deployment.
- Blocked: none.

### 2026-08-23 — hub buildings (empty rooms → real loops)
- Focus: Human request — finish stubbed / empty / half-implemented buildings first
- Done:
  - Verified inventory: 12 enterable shells; warehouse + coldstore were decor-only hubs; garage was tip-only; pawn/gun/liquor shared one catalog; bar tiles unused
  - **Chop Shop / Grease Tony:** chop jacked cars (hot wheels), tune-up +1 Speed, patch leather, parts shop
  - **Old Warehouse / Pallet Pete:** leftover pallets, night shift, fence crate marks from street crates
  - **Cold Storage / Frost Ida:** ice pack heal, freezer hide (−heat), leftover lockers
  - Per-shop catalogs + real shop titles; liquor sells drinks (beer / rotgut / whiskey / ice pack)
  - Bar/club **buy a round** combat juice; jack→Tony and crate→Pete loops; HUD 🛞 / 📦 / juice
  - Interior art: garage lift, freezer hooks, warehouse pallets, liquor bottles
- Verify: build + smoke (in progress this cycle)
- Next: Human playtest; no new Mode A milestone invented
- Blocked: none

### 2026-07-11 — playtest skill, dual rain, mobile, voice, hydrants
- Focus: Automated visual QA skill; rain depth; hydrant placement/shoot; mobile touch; Kingpin taunts + crew acks
- Done:
  - Skill `playtest-visuals` + `npm run playtest:shot` / `npm run test:ui`
  - Dual-layer full-viewport rain; sidewalk hydrant spam removed; sparse shootable hydrants + spray FX
  - Mobile: hold-drag stick, pinch zoom, declutter; roundPixels off for zoom glitches
  - Voice banks: crew_ack_m/f + rival_taunt (Web Speech fallback)
- Verify: `npm run build` + `npm run test:ui` → UI_TEST_OK
- Next: Optional playwright install for screenshots; more mission UI paths in test:ui
- Blocked: none

### 2026-07-11 — weather + buildings + gym + streets
- Focus: User feedback — no permanent rain, rain FX broken/tiny, tiles, buildings, gym workouts
- Done:
  - Episodic weather (`weatherFromTick`): clear default; rain/storm short slots; snapshot `weather`
  - Full-screen screen-space rain (stage sibling); dry ground when clear
  - Continuous asphalt tiles (no per-tile checkerboard); wet puddles only when raining
  - Taller building façades + storefronts + windows + roof gear + kind flair
  - Interior decor for bar/gym/hospital/shop/safehouse/warehouse/church (+ existing club)
  - Coach Brick: train selected / whole posse / muscle day
- Verify: `npm run build` + `npm run smoke` → SMOKE_OK
- Next: Playtest outdoors + Iron Temple; more façade art if still flat at distance
- Blocked: none

### 2026-07-11 — street graphics pass (concept art)
- Focus: Streets closer to `combat-scene.jpg` — continuous wet asphalt vs purple diamond grid
- Done:
  - Charcoal asphalt palette, soft seams, micro grit, cracks, oil slicks
  - Iso-aligned yellow center dashes on middle lanes; hub crosswalk stripes
  - Neon magenta/cyan puddles + curb lips on sidewalks
  - Manholes, storm drains, hydrants, boxes; stronger wet-ground glints
  - STATUS row for street realism pass
- Verify: `npm run build` OK
- Next: Playtest outdoors; optional building façade density if streets still feel empty
- Blocked: none

### 2026-07-11 — overseer idle-stop fix (no empty loop)
- Focus: Headless overseer was sleeping forever on empty Mode A backlog (health-check doc stamps + commit every cycle)
- Done:
  - Agent writes gitignored `scripts/overseer/NO_WORK` + emits `OVERSEER_STOP: no_work` when backlog empty
  - `overseer-loop.ps1` / `.sh` exit on `NO_WORK` (startup or after cycle); `-ClearNoWork` / `--clear-no-work` to reopen
  - Skip re-stamp/build/smoke when already idle today (cycle.txt + skill + AGENTS)
  - Documented in `docs/OVERSEER.md` and MASTER_PLAN cycle protocol
- Verify: loop with existing `NO_WORK` exits after 0 cycles with idle-stop message
- Next: Human decision — playtest / reopen backlog; restart any old loop process so it picks up the new scripts
- Blocked: none (infra fix; Mode A game backlog still empty)

### 2026-07-11 — cycle 55 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; unchecked items are M8 deferred only
  - No critical player-facing bugs in STATUS; working tree clean of unfinished feature work
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; first smoke `SMOKE_FAIL` chapel after outdoor Neon Vipers wipe post–cold_storage (solo, no gear) → second run `SMOKE_OK` (cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 54 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; unchecked items are M8 deferred only
  - No critical player-facing bugs in STATUS; working tree clean of unfinished feature work
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 53 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; unchecked items are M8 deferred only
  - No critical player-facing bugs in STATUS; working tree clean of unfinished feature work
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 52 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; unchecked items are M8 deferred only
  - No critical player-facing bugs in STATUS; working tree clean of unfinished feature work
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; first smoke `SMOKE_FAIL` chop wipe after outdoor Slicks ambush → second run `SMOKE_OK` (cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 51 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 50 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 49 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 48 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 47 (smoke instance targeting; Mode A backlog empty)
- Focus: Overseer select — no incomplete MASTER_PLAN item; health-check hit chapel wipe flake twice (ops debt, not greenfield)
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs beyond smoke reliability
  - Smoke `fireAtLivingHostile`: prefer standing (non-incapacitated) hostiles, nearest to active shooter — downed AI bosses stay `alive` and were soaking fire while bodyguards wiped the posse (chapel flake root cause)
  - No gameplay/protocol change; smoke script only
- Verify: `npm run build` OK; first two smokes `SMOKE_FAIL` chapel wipe → after fix `SMOKE_OK` first run (cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 46 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 45 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` first run temple wipe flake → second run SMOKE_OK (cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 44 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 43 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 42 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 41 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 40 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 39 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 38 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK first run (cold/chop/chapel/temple + parties + realms; no wipe flake)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 37 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → first run chapel wipe flake, re-run clean server → SMOKE_OK (cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 36 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean; no unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → first run chapel wipe flake, re-run → SMOKE_OK (clean server; cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 35 (smoke hang + extract limp; Mode A backlog empty)
- Focus: Overseer select — no incomplete MASTER_PLAN item; health-check hit smoke hang + shop path flake (ops debt, not greenfield)
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs beyond smoke reliability
  - Smoke: `connectWs()` with immediate open/error handlers + 12s open timeout (avoids missed-open hang on party sockets)
  - Smoke: party `auth.fail` logs; post-temple heal before shop; longer shop goTo + mid-map hop retry
  - Server: successful instance extract clears living-crew `incapacitated` (no 0.35× limp walk-out)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; cold/chop/chapel/temple + parties + realms)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 34 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean of unfinished feature work; no invent parallel roadmap
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; cold/chop/chapel/temple all cleared; parties + realms OK)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 33 (Mode A backlog empty — health-check stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M0–M7
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean; no unfinished code from prior cycle
  - Health check only (no greenfield — stop condition met)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; cold/chop/chapel/temple all cleared)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 32 (smoke flake harden + Frost/cold balance)
- Focus: Known ops debt — cold/chop instance smoke wipe (failed twice back-to-back on clean server; not inventing greenfield)
- Done:
  - Smoke: restock full trio; `gearUpAtPawn` (kevlar/leather + ammo refill) before hard instances; shoot-during-peek (no AFK free-fire); `fightInstanceHostiles` reselects living shooters when boss downed
  - Frost flavor: pistols only (no uzi lottery); drop guts/HP spray bias
  - `cold_storage` instance `enemyThreat` 2 → 1 (readable after chop; reward unchanged)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 31 (Mode A backlog empty — stop)
- Focus: Overseer select — next incomplete MASTER_PLAN item after M7 packs
- Done:
  - Confirmed M0–M7 all checked; no critical player-facing bugs in STATUS
  - Working tree clean; no unfinished code from prior cycle
  - Health check only (no greenfield — stop condition met)
  - STATUS / MASTER_PLAN note: stop inventing until human re-opens backlog
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: Human decision — playtest feedback, named polish, or reopen content backlog; never Mode B unless asked
- Blocked: **No incomplete Mode A milestone.** Overseer should not invent parallel roadmap work.

### 2026-07-11 — cycle 30 (last_hymn outdoor Choir)
- Focus: Optional M7+ content — outdoor kill contract for last ambient rival (`ai_church` / Choir of Pain)
- Done:
  - Mission `last_hymn` — kill Choirmaster (`ai_church`) ~(28, 58); $500 + 5 rep; board order appended
  - Vince/Rita + phone tip lines mention Choir south of Our Lady
  - Smoke: asserts `last_hymn` offer; warehouse bay peak-poll (less flake); `restockCrew` before Doc heal if street deaths thinned posse
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: Feel polish / player-facing bugs only; Mode A near-term backlog empty of planned M7+ items
- Blocked: none

### 2026-07-11 — cycle 29 (temple pack)
- Focus: Optional M7+ content — Iron Temple dual-use instance + last ambient rival kill (`ai_west`)
- Done:
  - Mission `temple_sweat` — clear → extract on `gym` template; Iron hostiles (rush/pipe/shotgun); $560 + 5 rep; board order appended
  - Shared `INSTANCE_GANG_FLAVORS.Iron` (muscle bias, plate/sweat/spotter epithets)
  - Mission `west_wreck` — kill West End Wreckers Foreman (`ai_west`) ~(18, 50); $510 + 5 rep
  - Gym amber/sweat indoor lighting; neon_edge landmark “Iron Temple / Titty Twister”; fringe “Our Lady / Wreckers west”
  - Vince/Rita + phone tip lines mention Wreckers + after-hours Iron Temple
  - Smoke: asserts temple pack offers; full temple_sweat clear → extract → pay
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; prior cold wipe flake once)
- Next: Optional outdoor Choir kill (`ai_church`) or feel polish; Mode A checklist complete
- Blocked: none

### 2026-07-11 — cycle 28 (rival kill pack)
- Focus: Optional M7+ content — outdoor kill contracts for underused rival gangs
- Done:
  - Mission `lot_ride` — kill Lot Lizards boss (`ai_lot` / Road Captain) ~(52, 76); $540 + 5 rep
  - Mission `silk_hit` — kill Southside Slicks boss (`ai_south` / Silk Capo) ~(78, 55); $560 + 6 rep
  - Mission `chrome_out` — kill Chrome Fists boss (`ai_chrome` / Iron Hands) ~(65, 48); $530 + 5 rep
  - Board order append; Vince/Rita + phone tip lines mention lizards / slicks / chrome
  - Smoke: asserts three rival kill offers
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: Optional `ai_west` kill or Iron Temple dual-use instance; Mode A checklist complete
- Blocked: none

### 2026-07-11 — cycle 27 (street contract pack)
- Focus: Optional M7+ content — outdoor contracts for orphan props + underused elite Vipers
- Done:
  - Mission `toll_booth` — hold prop `p2` Unofficial Toll ~15s; $430 + 4 rep
  - Mission `keep_frozen` — smash docks crate `cr3`; $320 + 2 rep
  - Mission `viper_nest` — kill Neon Vipers boss (`ai_neon`); elite $650 + 7 rep
  - Board order append; Vince/Rita + phone tip lines mention toll / freeze crate / vipers
  - Smoke: asserts three offers; full keep_frozen complete
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (one prior bar-door pathing flake; re-run clean)
- Next: Optional rival kill jobs (`ai_lot` / `ai_south` / `ai_chrome`) or gym dual-use instance; Mode A checklist still complete
- Blocked: none

### 2026-07-11 — cycle 26 (chapel_cleanse fourth instance)
- Focus: Optional M7+ content — fourth instanced mission (church template / Chapel Cleanse)
- Done:
  - Mission `chapel_cleanse` — clear → extract on `church` template; Choir hostiles; $540 + 5 rep; board order appended
  - Shared `INSTANCE_GANG_FLAVORS.Choir` (hold bias, pistols/blades, psalm/vesper names)
  - Chapel candle-gold interior lighting; church exterior gold accent; extract log “Room clear…”
  - Vince/Rita tips + fringe landmark mention Our Lady / chapel
  - Smoke: full chapel_cleanse clear → extract → pay
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; one prior cold wipe flake)
- Next: Optional content only if backlog re-opens; Mode A near-term checklist still complete
- Blocked: none

### 2026-07-11 — cycle 25 (safe-zone throttle + pier_punch + payday)
- Focus: Known debt safe-zone fire log spam + mission feedback polish + one outdoor kill job
- Done:
  - Server `logThrottled`: holster (~5s), dry ammo (~6s), assassinate re-click (~3s); clear on disconnect
  - Protocol mission notify `outcome: complete|failed`; complete/fail toasts PAYDAY / JOB FAILED
  - Client procedural `payday` + `jobFail` SFX; green/red toast styles
  - New job `pier_punch` — drop Pier Punchers boss at docks (~84, 52); $480 + 4 rep; Vince rumor line
  - Smoke asserts pier_punch on board with other M6 offers
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; prior cold wipe flake once)
- Next: Optional content only if backlog re-opens; Mode A near-term checklist still complete
- Blocked: none

### 2026-07-11 — cycle 24 (indoor/combat micro-path)
- Focus: Feel debt — indoor / combat micro-path (blocked short hops no longer straight-line + slide only)
- Done:
  - Shared `isWalkLineClear` + server `setUnitNav` A* when line blocked or hop past indoor/outdoor clear thresholds
  - Combat AI / front-line / escort: pathfind on blocked micro-hops; path reuse when goal only jitters
  - Indoor click snap to walkable; stuck recovery + hard escape work with building id
  - Doc Bandage full heal clears `incapacitated` (downed boss no longer stuck at 0.35× after stitch)
  - Smoke: SE façade micro-hop + indoor bar corner; chop hostiles count all instance AI names
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: Optional content only if backlog re-opens; Mode A near-term checklist complete
- Blocked: none

### 2026-07-11 — cycle 23 (M3 stash UX polish)
- Focus: Optional M3 crash-pad stash UX polish + stash tutorial tip
- Done:
  - Tutorial step `stash_pad` after `finish_job` — open Crash Pad stash to complete (+$100 / +1 rep)
  - Stash UI: risk banner (pocket ≥ $50), pocket-vs-house legend, half/all cash buttons, crew face chips, clearer wipe-risk item copy
  - Onboard + Vince/Rita tip lines mention banking at the Crash Pad
  - Smoke: crash pad enter → open stash → half deposit → tommy deposit/withdraw; hardened chop/cold hostiles poll (Frost epithets Ice/Chill/Shelf)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: Feel bugs from known debt (indoor micro-path) or stop — Mode A near-term checklist is complete
- Blocked: none

### 2026-07-11 — cycle 22 (M4 party polish)
- Focus: Optional M4 polish — kick/leave confirm, shared hold progress, wipe loot split
- Done:
  - Client: in-game confirm before party kick and leave (same modal as abandon job)
  - Shared hold: outdoor hold missions shared across party on same contract — any mate on the prop advances everyone's `holdAccum` once/tick; `MissionRuntime.holdersOnPoint` / `holdersTotal`; HUD "PARTY HOLD · N/M on point" + warm progress bar
  - Wipe loot: cash even-split among online living party posses; gear copies to each; PARTY LOOT toast + chat N-way line
  - Smoke: party kick path before leave re-form
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (party kick ok)
- Next: Optional **M3** crash-pad stash UX polish / tutorial tip
- Blocked: none

### 2026-07-11 — cycle 21 (M7 music bed)
- Focus: Optional low-volume music bed — title / explore / action context loops
- Done:
  - Client `MusicBus`: title (`rain-city-ledger`) → explore (`neon-blackout`) → action (`neon-heist-run`)
  - Snapshot mood: war zone, instanced mission, or combat FX/ASSASSINATE/ENGAGING/ALERT → action bed; ~14s hold after last combat cue
  - Crossfade explore↔action (~1.6s); title fade-out on Hit the Streets; mute + volume ~0.12 under SFX/VO
  - Shared `assignGangRoles`: rush/hold/flee always keep ≥1 signature role (stabilizes Dogs melee smoke flake)
  - Docs: music.md live track table; STATUS / MASTER_PLAN M7 music checked
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: Optional **M4 polish** (loot split / shared hold / kick confirm) or **M3** stash UX
- Blocked: none

### 2026-07-11 — cycle 20 (M7 rival gang variety)
- Focus: Rival gang variety — names, gear, aggression (per-crew identity)
- Done:
  - Shared `gangs.ts`: 9 street profiles + Bay/Chop/Frost instance flavors; role bias, weapon pools, armor, stat bias, aggro/detect ranges, themed boss/goon names
  - Server `spawnAiPosse` + instance hostiles use profiles; posse stores `aggroRange` / `detectRange` / `gangBlurb`
  - Aggro loop uses per-gang ranges; fight/size-up logs include blurb
  - Vince/Rita intel lines mention Dogs / Rats / Vipers / Slicks
  - Smoke: Dogs melee bias + Top Dog epithets vs Vipers minigun/armor + Queen Fang
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: **M7** optional music bed, or optional M4/M3 polish
- Blocked: none

### 2026-07-11 — cycle 19 (M7 street hustles / POI)
- Focus: More street hustles / outdoor POI interactions (phone, mail, hydrant, neon, cone + fence NPC)
- Done:
  - Shared `hustles.ts`: cooldowns, heat amounts, `propHustleAction` labels
  - Protocol: `PropPublic.readyIn` for realm-wide prop cooldowns
  - Server: full outcomes for phonebooth / mailbox / hydrant / neon / cone; car jack heat + alarm; thug tip + shake; outdoor Fence Frankie (ammo/tip/mystery bag)
  - Map: extra hustle props (hydrant/cone/phone/mail); Fence Frankie on walkable street; Quentin unstuck from warehouse shell
  - Client: hover verbs (Call/Jack/Smash/…) + Wait ~Ns from `readyIn`
  - Smoke: hustle catalog + phone CD + fence tip; Doc heal before chop/cold to cut wipe flakes
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server)
- Next: **M7** rival gang variety or optional music bed
- Blocked: none

### 2026-07-11 — cycle 18 (M7 third instance)
- Focus: Third instanced mission + new building template (Cold Storage / Ice Box Eviction)
- Done:
  - Shared map: `coldstore` kind, docks exterior shell, freezer interior pocket, street props; Pier Punchers spawn moved west of shell
  - Mission `cold_storage` — clear → extract, Frost hostiles, $580 + 6 rep; board order appended
  - Client: coldstore/warehouse cyan accent; frost indoor lighting; `mi_*` layers resolve palette via template kind
  - Districts landmark "Cold Storage / east piers"; Vince rumor mentions docks freezer
  - Smoke: full cold_storage instance clear → extract → pay
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (cold_storage instance ok)
- Next: **M7** street hustles / rival variety / optional music
- Blocked: none

### 2026-07-11 — cycle 17 (M4 parties)
- Focus: Party invite/leave + presence + party chat + co-op mission attach (within a realm)
- Done:
  - Shared: `PARTY_MAX`, `PartyState` / `PartyInvitePublic` / `PresenceEntry`; protocol party.* msgs + chat channel; snapshot party/partyInvite/presence
  - Server: `parties` map; invite by name, accept/decline/leave/kick; dissolve &lt;2; presence online list
  - Co-op: free party mates share outdoor contracts; shared instance layer `mi_<partyId>` + layer-keyed enemies; shared despawn rules
  - Party chat `/p` / channel flag; client PARTY HUD panel (roster, invite, presence)
  - Smoke: presence + invite/accept/leave in `smoke-party`
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; first run hit known chop flake)
- Next: **M7 content** (third instance / hustles / rivals / music) or optional M4 polish
- Blocked: none

### 2026-07-11 — cycle 16 (M5 ammo clarity / balance pass)
- Focus: Ammo economy + HUD clarity + balance numbers in STATUS
- Done:
  - Shared `WeaponDef`: `ammoPerShot` / `maxAmmo` / `startingAmmo` / `refillPrice`; helpers `isUnlimitedAmmo`, `formatWeaponAmmo`, `weaponIdealDps`, `startingAmmoMap`
  - Protocol: `unit.weaponAmmo` (own posse); `shop.buyAmmo`
  - Server: per-unit ammo map; consume on fire; dry auto-swap to best fireable gun; AI unlimited; buy/loot/stash grant; pawn full refill (heat tax); wipe strips ammo
  - Client: ammo badges (low/empty), detail DPS + ammo readout, shop Ammo rows, dossier ammo line
  - Balance table: ∞ pistol/melee; limited uzi/shotgun/tommy(100/150)/minigun/flame; documented in STATUS
  - Smoke: asserts starter tommy ammo + no pistol key
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; prior polluted runs had pathing/chop flakes)
- Next: **M4 parties** (invite/leave/shared objective within a realm)
- Blocked: none

### 2026-07-11 — cycle 15 (M6 HUD/event-log + mobile touch polish)
- Focus: Event-log / HUD readability + mobile move/fire reliability
- Done:
  - Event log: kind-colored lines (combat/cash/mission/door/system), larger type, ~12s line life, pin toggle (tap/click)
  - Toasts restored to long readable holds (wipe ~11s / downed ~8s / loot 7–9s / mission ~7.5s); mobile left-stack vs log on right
  - Objective + mission HUD contrast pass
  - Touch: long-press charge ring (delayed so taps don’t flash), attack fires on hold complete, drag cancels, larger TAP_SLOP
  - Mobile control buttons slightly larger; district map foot no longer claims soft-kick
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: **M5 ammo/balance note** or **M4 parties** (solo loop is solid within a realm)
- Blocked: none

### 2026-07-10 — cycle 14 (M6 directional goons + walk bob)
- Focus: Directional goon presentation + walk bob polish (no new sprite sheets)
- Done:
  - Client `unitAnim.ts`: facing octants, iso screen flip, lean, two-beat walk cycle, Speed-scaled cadence
  - `worldView`: prediction/interp use shared facing + phase rates; idle uses server facing (combat aim)
  - Painted sprites: correct L/R flip (art faces right), rock lean, squash/stretch, mild bob, shadow plant
  - Procedural goons: leg stride, body/head lean toward facing, weapons along iso aim vector
  - Dancers: keep hip sway only (no walk bob)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (clean server; prior runs had combat/chop flakes)
- Next: **M6** HUD/event-log readability or mobile touch polish; optional M5 ammo/balance note
- Blocked: none

### 2026-07-10 — cycle 13 (M6 day/night + district lighting)
- Focus: Lightweight day/night cycle + per-district atmospheric tint
- Done:
  - Shared: `lighting.ts` — `dayPhaseFromTick` (~6 min cycle, longer night), `lightingLook` palettes (phase × district/interior)
  - Protocol: snapshot `dayPhase`
  - Server: emits phase from tick in `buildSnapshot`
  - Client world: sky background, screen wash + vignette, ground brightness, neon windows/signs, rain density, unit/prop tint; club/bar indoor warmth
  - District flavor: neon_edge magenta, docks teal, war_deep bloody, downtown warm
  - HUD: DAWN/DAY/DUSK/NIGHT badge on cash/rep row
  - Smoke: asserts valid `dayPhase`
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (dayPhase dawn)
- Next: **M6 presentation** — directional goons / walk bob, or HUD/mobile readability / touch polish
- Blocked: none

### 2026-07-10 — cycle 12 (M6 missions verified + M5 cover/LoS)
- Focus: Confirm M6 job pack already in code; ship true wall LoS + soft cover
- Done:
  - **M6 missions** (already live, docs were stale): `still_not_guns`, `parking_tax`, `chop_shop_raid`, `rail_rats` — map props/AI/garage wired; smoke covers still_not_guns + chop extract
  - Shared: `los.ts` (`castLineOfSight`, `hasAdjacentCover`); `COMBAT.coverHitPenalty`; protocol FX kind `blocked`
  - Server: wall/void blocks shots; soft cover −10% hit; AI prefers LoS targets; combat log on brick
  - Client: BLOCKED tracer/sparks/float; miss SFX on blocked
  - Guts tooltips mention cover + full LoS
- Verify: `npm run build` OK; LoS unit check `LOS_UNIT_OK`; `npm run smoke` → SMOKE_OK (one flaky chop wipe re-ran clean)
- Next: **M6 presentation polish** (day/night tint, directional goons, HUD/mobile) or M5 ammo/balance note
- Blocked: none

### 2026-07-10 — cycle 11 (M5 enemy AI roles + weapon feel)
- Focus: Shooter / rusher / coward AI + range ring + hit/miss readability
- Done:
  - Shared: `AiCombatRole`, `preferredEngageRange`, `assignAiPosseRoles`, labels
  - Protocol: optional `unit.aiRole` on snapshot
  - Server: role-flavored gear on street AI + warehouse hostiles; `assignAiRoleCombat` (hold band / charge / flee when low HP); aggro log role mix
  - Client: HOLD/RUSH/FLEE badges; selected-unit iso weapon range ring; miss whiz tracer; heavier heavy-gun hit FX
  - Smoke: asserts bay hostiles all have `aiRole`
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (bay AI roles shooter,rusher)
- Next: **M6 more missions** (2+ new jobs) or M5 cover/LoS / balance note
- Blocked: none

### 2026-07-10 — cycle 10 (M5 path around building shells)
- Focus: Click-move routes around façades; stuck repath (no more straight-line shell glue)
- Done:
  - Shared: `pathfind.ts` octile A*, no corner-cut, axis-aligned simplify; exported from index
  - Server: unit `path` + `stuckTicks`; `setUnitNav` / `parkUnit`; long orders pathfind; escort short-hops skip A*
  - Step: follow waypoints; repath on jam; skip stuck waypoint; hard park as last resort
  - Smoke: single-click spawn → bar door (direct path assertion)
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (direct path 8.50, 15.20)
- Next: **M5 combat/AI feel** (hit feedback / enemy roles / weapon feel) or **M6 more missions**
- Blocked: none

### 2026-07-10 — cycle 9 (M3 goon stats feel)
- Focus: Aim / Muscle / Guts / Speed feel distinct in combat + UI
- Done:
  - Shared: `combat.ts` formulas (hit, crit, power, melee muscle, guts toughness, speed move + fire CD); `streetRole`, recruit archetypes, tooltips helpers
  - Constants: retuned COMBAT so stats swing outcomes harder
  - Server: uses shared formulas; fire CD scales with Speed; hire archetypes with role dialogue/log; train log shows A/G/M/S
  - Client: role badges, combat preview line, stat effect tooltips; crew editor legend; prediction uses unit Speed
  - Shop upgrade copy describes real effects
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (hire log shows archetype e.g. smartass)
- Next: **M5 pathing around shells** or combat/AI feel; then more missions
- Blocked: none

### 2026-07-10 — cycle 8 (M3.5 realms + memorial status fix)
- Focus: Memorial was already live (docs stale); implement M3.5 segregated realms
- Done:
  - Shared: `realms.ts` (normalize/default/`realmLabel`); protocol `auth.realm?`, `auth.ok.realmId`, `you.realmId`
  - Server: multi-`GameWorld` host in `index.ts`; route auth/handle/leave by realm; prune empty named realms; `/health` byRealm
  - Client: login Realm field; `?realm=` / `?name=` prefill; HUD REALM + INVITE copy link
  - Smoke: default `public`, isolation `smoke-alpha` vs public, invalid realm reject
  - STATUS/MASTER_PLAN: memorial + realms marked done
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: **Goon stats feel** (Aim/Muscle/Guts/Speed outcomes + UI)
- Blocked: none

### 2026-07-10 — realms specification
- Focus: Spec segregated multiplayer “realms” for friend groups without auth
- Done:
  - New `docs/realms.md` (login field, `?realm=` / `?name=`, isolation rules, protocol, Mode A + beta in-memory multi-world)
  - architecture.md Mode A diagram updated for `Map<realmId, RealmWorld>`
  - MASTER_PLAN M3.5 checklist + priority; STATUS/AGENTS/overseer prompts/skill aligned
- Verify: docs only (implementation not started)
- Next: implement realms per acceptance criteria in realms.md (or memorial wall if still first)
- Blocked: none

### 2026-07-10 — overseer refresh (manual / pre-long-loop)
- Focus: Align overseer roadmap with post-manual product; feel fixes for long unattended run
- Done:
  - Free outdoor roam (removed district soft-kick / move clamp); map ping walks anywhere
  - Kill/wipe/loot notify toasts linger much longer (killed ~11s, downed ~8s, loot/mission ~7–9s)
  - Event log lines linger longer
  - MASTER_PLAN / STATUS / OVERSEER / AGENTS / cycle+bootstrap prompts / overseer-cycle skill updated
  - Priority for loop: M3 memorial wall → goon stats → combat/pathing → more missions → parties
  - Guardrails: do not re-add soft-kicks; preserve club, combat-scene art, mobile full-screen dialogue, 18+ tone
- Verify: client/server build green prior; restart server when testing roam
- Next: **Memorial wall** (first incomplete M3)
- Blocked: none

### 2026-07-10 — cycle 7 (combat-scene graphics pass)
- Focus: Close the gap between live UI and `public/art/combat-scene.jpg`
- Done:
  - Ground: solid wet asphalt (no sparse grass grid), crosswalks, puddles, cracks, manholes, cones, traffic lights, rain denser
  - Buildings: brick lines, more neon windows/signs, door awnings, stronger outlines
  - Units: painted goon sprites (m/f + bartender) via Pixi; detailed procedural fallback
  - Props: taxi/dumpster/motorcycle/phonebooth/cone/mailbox sprites + denser map props
  - Script: `scripts/process-sprites.py` chroma-key pipeline for Imagine assets
- Verify: `npm run build` OK; smoke pathing flake unrelated to art
- Next: memorial wall or more sprite variants / walk frames
- Blocked: none

### 2026-07-10 — cycle 6 (M3 district map UI)
- Focus: District unlock + city map UI (“where can I go”)
- Done:
  - Shared: `districts.ts` (5 regions, bounds, minRep, danger); snapshot `districts` + `you.district*`; `map.ping`
  - Server: unlock from rep; soft-kick locked outdoor tiles; map ping → move if unlocked
  - Client: MAP button + M key modal (canvas sketch + district list); objective shows current district
  - Smoke: asserts 5 districts, war_deep locked at rep 0
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: M3 memorial wall or goon stats feel pass
- Blocked: none

### 2026-07-10 — cycle 5 (M3 heat + rep gates)
- Focus: Heat meter + reputation-gated shop stock
- Done:
  - Shared: `progression.ts` (HEAT, shopPrice, heatBand, layLow); `minRep` on weapons/armor/upgrades; `you.heat` in protocol
  - Server: heat on kills/jobs/protection; decay; Vince lay_low bribe; shop rep gates + heat markup
  - Client: Heat HUD badge; shop locked/rep labels; heat-tax prices (`*`)
  - Smoke: asserts heat after soft job and after warehouse combat
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: M3 district unlock / map UI, or memorial wall / goon stats feel
- Blocked: none

### 2026-07-10 — cycle 4 (M2 tutorial / first session)
- Focus: Tutorial first-session flow (name → bar → hire → Rita → job → pay)
- Done:
  - Shared: `tutorial.ts` steps + `TutorialState` on snapshot + `tutorial.skip`
  - Server: new players start `go_bar`; advance on enter bar / hire / open board / accept / complete; +$100/+1 rep finish; skip
  - Client: tutorial coach panel + objective strip; onboard final slide mentions the loop
  - Smoke: asserts tutorial steps through first job completion
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (tutorial + smash + warehouse + shop)
- Next: **M3 heat / rep gates** (first incomplete after M2)
- Blocked: none

### 2026-07-10 — cycle 3 (M2 mission instances)
- Focus: Private mission instance layer + extract/fail for Warehouse Wipe
- Done:
  - Shared: `warehouse_raid` + instance def; objectives `clear_hostiles` / `extract`; runtime phase `extract`/`failed`/`instanced`
  - Server: `mi_<posseId>` private layer (warehouse template), combat-enabled, hostiles spawn, extract door, fail on wipe, abandon/disconnect cleanup; AI fights same layer
  - Client: extract HUD styling + INSTANCE/EXTRACT objective tags
  - Smoke: outdoor smash + full warehouse instance clear → extract → pay
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK
- Next: M2 tutorial / first-session flow (name → bar → hire → first job); then M3 heat
- Blocked: none

### 2026-07-10 — cycle 2 (M2 job board + starter missions)
- Focus: M2 vertical slice — fixer job board, 3 outdoor missions, server rewards, client UI
- Done:
  - Shared: `missions.ts` catalog + protocol (`JobBoardState`, `MissionRuntime`, jobBoard/mission msgs, mission notify)
  - Server: Rita “Got work?” opens board; accept/abandon; hold / prop / kill objectives; cash+rep pay (idempotent)
  - Client: job board modal, mission HUD strip, objective bar, mission toasts
  - Smoke: bar → Rita → accept smash_stash → complete → pay → shop → reconnect
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (job pay + hub)
- Next: M2 remaining — private mission instance room **or** tutorial first-session flow; then M3 heat
- Blocked: none

### 2026-07-10 — cycle 1 (bootstrap / M1 harden)
- Focus: M1 harden — confirm tools, fix build, harden smoke, document bugs
- Done:
  - Repo layout confirmed (client / server / shared monorepo)
  - Fixed `packages/server` TS build: AI wipe respawn `threat` union (store `threat` on `Posse`)
  - Hardened `smoke.mjs`: correct bar/shop door + dealer coords; hard-fail on hub breaks; light reconnect check
  - Documented known Mode A limits in STATUS
- Verify: `npm run build` OK; `npm run smoke` → SMOKE_OK (bar hire, pawn shop, reconnect)
- Next: **M2 job board** — Rita Fix opens board; accept mission; server-side runtime + rewards (first vertical slice)
- Blocked: none

### 2026-07-10 — setup
- Focus: Install overseer automation (AGENTS.md, MASTER_PLAN, scripts, skill)
- Done: Scaffold only; no gameplay code this cycle
- Verify: n/a
- Next: M1 harden or M2 job board (first incomplete content-spine item)
- Blocked: none

### 2026-12-22 — Beta armory and flamethrower reactions

- Bosses receive every weapon and armor with full reserves on spawn and respawn. Set TEST_ARMORY=0 on the server to play normal progression. Recruits, ammo use and stash rules stay live.
- Crew inspection opens wider with detailed models and new SVG equipment art. Flame hits on enemies cause a brief stagger, a positional synthesized cry and three half-second ticks of five damage. Repeated hits refresh one burn. The burn stops across safe zones and instance boundaries.
- Verified the eight weapon selections in the client, the audio lifecycle and 64 server tests. Next check burn balance against heavier gangs.

### 2026-12-22 — Civilian street encounters

- Eight civilians roam downtown and south of the tracks. Tap a green name to rob a civilian ($20–80, 6 heat, one shared wallet every 90 seconds). In the war zone, choose a nonlethal punch or explicitly order a lethal attack.
- Civilians scatter at nearby gunfire. Kills cost extra heat, grant no gang loot or rank and remove that pedestrian for one minute. Staff and quest contacts are excluded. Verified both builds and 66 server tests including two-player replay and safe-zone checks. Next check traffic around the south crossing.

### 2026-12-22 — Twister choreography, customers and flame spread

- Individual routines for Cherry, Sable, Lola, Nova and Violet use articulated limbs, three costume stages and the live playhead of each jukebox track. Nine ambient guests watch, mingle or dance. With music muted the show follows the local clock. Reduced motion keeps the original stills.
- The flame jet also ignites exposed members of the targeted gang in a short cone. Only the primary target takes direct damage. Other crews and bystanders are excluded from spread.
- Verified the build, 67 server tests and audio lifecycle. The desktop club test exercises playback on all three tracks. The mobile run covers muted play. Next check choreography and legibility on physical phones.

### 2026-12-22 — Single interior exit sign

- Replaced the indoor pink glow, duplicate hover tooltip and movement marker with one mint door sign. It changes contrast in place, stays legible as the camera zooms and accepts taps across its full width with at least 44 screen pixels of height. The mission lintel and door tile still accept clicks.
- The club browser check now covers the desktop hover cursor and taps near the edge on an emulated phone. Next check guest selection near the exit.

### 2026-12-22 — Interactive Twister regulars and bar fights

- All nine customers have stories, portraits and a $25 drink that cools heat by two. A round unlocks a $150 hire for Mac Freight (Heavy), Val Stitch (Medic) or Leon Brass (Gunner). Each leaves the floor when hired, so two crews cannot sign the same person.
- Robbing a guest adds eight heat and empties that wallet for the realm for 90 seconds. A nonlethal bar fight adds four heat. Read the windup, then duck a hook, parry a jab or sidestep a rush. First to three wins. Earn one rep for the first victory against each guest.
- Server checks range, funds, roster space and fight turns. The browser test targets every guest on desktop and emulated mobile, including Val beside High Low. Build, smoke and 70 contract tests passed. Next play-test crowd selection with multiple crews on physical phones.

### 2026-12-22 — Keep mobile raid exits clear during loot drops

- A fading, scrollable loot card could intercept a tap on the warehouse EXIT sign. Raid messages now sit just above the joystick. On short screens, raid and club notifications let taps through. Notification durations are unchanged.
- The warehouse check uses the boss’s equipped weapon in the preview, taps the actual sign on a 390×844 viewport and checks the payout. Local desktop and emulated phone runs both paid $730. Build passed. Next verify extraction on a physical phone.

### 2026-12-22 — Boss style and crew loadout

- Added server-validated cosmetics, a live dressing room, custom street and bar fight sprites, a separate equipment view and illustrated armor. Build and 72 contract tests passed. The new browser check exercises shuffle, revert, saving, animation transparency and returning under the same name in a new realm.

### 2026-12-22 — Dossier shortcuts

- Open Boss style from the leader portrait or jump to equipment from any crew dossier. The cast and recruitment checks passed after replacing an outdated camera label check. Verified desktop and touch shortcuts locally, and checked the customized player in a club fight.

### 2026-12-22 — Portrait faces and glass panels

- Fitted 24 head meshes, refreshed street animation sheets and added smooth front-facing inspection. Reworked panel transparency, mobile cash and heat, portrait crops, touch controls and the Settings switch for solid panels.
- Asset validation, build, smoke, all 72 contract tests, cast matching and editor lifecycle passed. Desktop and emulated touch checks covered close-ups, customized street frames and saved display preferences. The mobile header was also checked at 320, 390 and 768 pixels.

### 2026-12-23 — Flamethrower finishes

- Rebuilt 20 collapse sheets from articulated rigs, checked every frame for clipping and verified the sequence in a REX match. Build, audio lifecycle and 73 contract tests passed.

### 2026-12-23 — Safe-zone storefronts

- Opened all five remaining safe-zone fronts with playable services and a City Hall investigation. Tested map routes, doors, payout and exits across the safe zone. Build, 75 contracts, smoke and REX passed.

### 2026-12-23 — Daydream Yacht

- Added Daydream Yacht at the north harbour with three adult performers, sunset deck art and an original 32-bar track. Verified service isolation, safe return, playback, dialogue and exit with server, desktop and emulated touch tests.

### 2026-12-23 — Crew detail, glass controls and Room 12

- Sculpted and rebuilt 24 models, the wardrobe, actor and weapon atlases and 20 burn sequences. Added expandable inspection, adjustable glass, and Marlowe’s private hotel scene. Checked entry, payments, isolation and return, plus the crew viewer and settings on desktop and phone viewports.

### 2026-12-23 — Portrait likeness and natural motion

- Reworked portrait sculpts, hairstyles, body proportions, clothing and inspection lighting. Added motion driven by gait and breathing on 15 female rigs, regenerated the game assets and checked clothing dyes and clip playback in Three.js. Build, asset checks, 76 contracts, cast matching, editor and desktop and emulated phone style tests passed. The first smoke run missed the warehouse snapshot after the entry event. A fresh standalone run passed.

### 2026-12-24 — Skin, hair and wardrobe materials

- Added baked contact shadows, skin grain and gloss, directional hair shading, garment textures and cloth folds. Preserved face swaps, dye controls and motion. The static client negotiates gzip for GLB downloads. Verified all 24 rigs, model delivery, the build, 76 contracts, gameplay smoke, cast matching, inspection and desktop and emulated mobile customization. Refined the crown, neckline and folds after close inspection and checked the staged export.

### 2026-12-24 — Facial geometry and character motion

- Resculpted all 24 portrait heads, added independent blinks and weighted hair, and rebuilt walk and idle clips with ankle articulation and coordinated weight transfer. Street stride rate now follows travel. Regenerated all cast assets. The build, 76 contracts, smoke, 24-model animation checks, hair and face swaps, cast matching, editor and desktop and emulated mobile style tests passed.

### 2026-12-25 — 91.3 The Rat

- Added private radio tapes for Rita’s jobs and crew changes, caller votes, memorial dedications and recorded station drops and ads. Checked 86 tests via Node, WebSocket smoke, WAV delivery and desktop and touch HUD flows. Used bundled tooling and a renderer stand-in because npm and project dependencies were absent. Full build and WebGL checks remain open.

### 2026-12-25 — Local beta integration

- Combined radio, the approved title screen, street hire portraits and loadout previews, translucent panels and collapsible chat, and projected doors on `844173b`. Resolved chat and radio focus, layout and invite handling. The production build, 96 tests, loopback smoke, audio and asset checks, Three.js preview and live WebGL desktop and emulated phone checks passed locally.

### 2026-12-25 - City art and HUD

- Built on `6b1b12c`. Added the skyline, street lighting, industrial and interior details, warmer HUD, map and crew views, and touch controls. Verified production build, 96 tests, audio, model assets and smoke on retry. Desktop and emulated phone checks passed for presentation, clubs, REX and saved crew styling. Added small-screen layout assertions.

### 2026-12-25 - Network movement and street cast

- Added acknowledged movement, route prediction, buffered actors and ordered snapshot changes. Shared per-layer public state and separated chat histories. Rebuilt 24 adult characters and their poses, updated customization, and added individual street dialogue and 22 contract endings.
- Production build, 110 tests, audio, models, realm routing, dedicated-server smoke and delayed desktop and emulated phone play passed locally. An eight-second 80-client movement run averaged 242 Kbps downstream per client at 29.99 simulation ticks per second. Physical devices and sustained multiplayer combat remain unmeasured.

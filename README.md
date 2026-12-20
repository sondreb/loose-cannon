# Loose Cannon

Browser-based crime game — isometric squad tactics (*Syndicate*), crew comedy (*Cannon Fodder*), gangster recruitment (*Kingpin*).

<p align="center">
  <img src="packages/client/public/art/combat-scene.jpg" alt="Loose Cannon combat concept art — rainy neon street shootout" width="920" />
</p>

<p align="center">
  <img src="packages/client/public/art/splash.jpg" alt="Loose Cannon splash concept art" width="460" />
  &nbsp;
  <img src="packages/client/public/art/gangster-male.jpg" alt="Gangster concept portrait" width="220" />
  &nbsp;
  <img src="packages/client/public/art/gangster-female.jpg" alt="Gangster concept portrait" width="220" />
</p>

<p align="center">
  <img src="packages/client/public/art/crew/goon-m-01.jpg" alt="Crew goon portrait" width="140" />
  <img src="packages/client/public/art/crew/goon-f-01.jpg" alt="Crew goon portrait" width="140" />
  <img src="packages/client/public/art/bartender-male.jpg" alt="Bartender concept" width="140" />
  <img src="packages/client/public/art/bartender-female.jpg" alt="Club hostess concept" width="140" />
  <img src="packages/client/public/art/club/profiles/portrait-a-0.jpg" alt="Club talent profile concept" width="140" />
</p>

## 18+ only — content warning

**Loose Cannon is an adult-only game (18+).** By playing you confirm you are **18 years of age or older**.

Expect throughout the game:

- **Strong / explicit language** (Kingpin-style profanity and crude humor)
- **Violence**, street crime, and permanent (or long-lasting) crew deaths
- **Sexual themes and suggestive content** (e.g. gentlemen’s club venues, flirtation, adult humor)
- Dark comedy about gangs, money, and disposable “meat” — not a kids’ game

If that is not for you, do not play. There is no family-friendly mode.

---

## Play (local)

```bash
npm install
npm run dev
```

- Client: http://localhost:5173  
- Server: ws://localhost:3001 (in-memory, reset on restart)

### Art and validation

```bash
npm run build
npm run smoke        # requires the local server
npm run test:presentation  # requires server + Vite; desktop/mobile screenshots
npm run test:contracts
npm run test:scheduler -w @loose-cannon/server
npm run test:audio
node scripts/realm-routing.test.mjs  # starts its own isolated server
npm run art:check
```

The full crew editor's **Crew inspection** panel shows the actual animated GLB: drag to rotate, choose Idle/Walk, or zoom. The world uses prerendered directional atlases to keep the isometric client lightweight. To edit/regenerate models, see [the local model studio](scripts/art/README.md). Generated facade image prompts and source reference are recorded in [provenance.json](packages/client/public/art/facades/provenance.json).

### Controls

| Input | Action |
|-------|--------|
| **WASD / arrow keys** | Free movement (screen-aligned; diagonals work) |
| Left click | Click-to-move / select your unit |
| Right click | **Attack-move** — chase target if out of range, then fire |
| E | Interact (doors, NPCs, shop counter) |
| 1–4 | Select posse member |
| 5–0 | Quick-equip weapons |
| Wheel, +/− or pinch | Zoom around your crew |
| Home | Reset outdoor zoom or fit the room |
| EDIT CREW (panel) | Open full crew loadout editor and 3D inspection |
| M | City district map |
| Enter | Focus proximity chat |
| Esc | Close dialogue / shop / editor |

**Quick fight** — On a safe street, select **REX Shootout** or click the cinema marquee. Take a solo crew without an active job. Click or tap a rival in red to open fire. Cash out at $100 or $350, or risk the take for $900 in the final round. You keep your wounds between rounds.

A wipe costs pocket cash and carried gear. You wake up at the Crash Pad after three seconds. Stashed goods survive.

### What works

- Large isometric city (multi-avenue Skidrow)
- Free WASD + click move; RMB **attack-move** (chase + fire)
- Free outdoor roam (district rep is advisory for hot zones; shops/jobs still gate gear)
- Bars (hire, drinks, lay low), pawn / gun / liquor (distinct stock), hospital, gym, **The Titty Twister**, church, **Chop Shop** (Tony chops jacked cars), **Old Warehouse** (Pallet Pete), **Cold Storage** (Frost Ida)
- Street hustles: dumpsters, crates, protection corners, cars, phone booths, mailboxes, hydrants, neon, cones; Fence Frankie
- Hire / recruit, shop with icons, crew loadout editor
- Combat scales with Aim / Muscle / weapons; wipe loot
- Job board / missions, heat meter, tutorial coach
- Spatial weapon SFX, movement footsteps, street/weather/interior ambience + offline NPC voice lines
- Original animated 3D crew and street models, 8-direction world sprites, rotatable crew inspection
- Fast/clean contract bonuses, S/A/B payday grades, and cash-only repeat raids
- Proximity chat

## Beta (Azure)

| | URL |
|--|-----|
| **Play** | https://loose-cannon-beta.azurewebsites.net |
| **Game server** | wss://loose-cannon-beta-server.azurewebsites.net |

Deploy: push to **`main`** → GitHub Actions builds and deploys both Web Apps.  
Setup (publish profiles + WebSockets): [`.github/DEPLOY.md`](./.github/DEPLOY.md)

```bash
npm run build:azure   # produces deploy/client + deploy/server
```

## Concept art

| | |
|--|--|
| Street combat (rain, neon, guns) | ![combat](packages/client/public/art/combat-scene.jpg) |
| Splash / title mood | ![splash](packages/client/public/art/splash.jpg) |

More portraits and club art live under [`packages/client/public/art/`](./packages/client/public/art/).

## Docs

- [Game design](./docs/game-design.md)
- [Architecture](./docs/architecture.md)
- [Realms](./docs/realms.md) — segregated instances via login / `?realm=` (specified)
- [PRD](./docs/prd.md)
- [Status](./docs/STATUS.md) · [Master plan](./docs/MASTER_PLAN.md)
- [Automated overseer](./docs/OVERSEER.md) (Grok Build continuous development)
- [Azure deploy](./.github/DEPLOY.md)

### Keep developing with Grok (overseer)

```powershell
# Interactive goal mode
grok
# then: /goal … (see docs/OVERSEER.md)

# One headless cycle / continuous loop
.\scripts\overseer\run-cycle.ps1
.\scripts\overseer\overseer-loop.ps1 -Yolo -MaxCycles 5
```

## Inspiration

[`inspiration/`](./inspiration/)

# Loose Cannon

[![Loose Cannon title screen with name, realm and Hit the Streets controls](docs/screenshots/title.jpg)](https://loose-cannon-beta.azurewebsites.net/)

**[Play the browser beta](https://loose-cannon-beta.azurewebsites.net/)** · **18+ only** · Violence, strong language and sexual themes

Run a crew through Skidrow in this isometric multiplayer crime game. Hire a gunner, pick up a job from Rita Fix and decide how much cash to carry into a fight. Downtown is safe from other players. The war zone is open for PvP.

![A flashbang arcs over a rain-soaked intersection, with pink and blue neon reflected in the street](docs/screenshots/neon-crossfire.jpg)

*Neon Crossfire in play. Hold H to hide the HUD. The fight keeps going.*

## Your first run

1. **Hit the streets.** Leave Realm blank for the public city, or share a realm code with friends. Open the map and head to The Rusty Nail.
2. **Put a crew together.** Talk to Vince or open **Crew Loadout** to hire help. Choose a gunner, heavy or medic and inspect their gear in 3D.
3. **Get paid.** Call Rita for a contract or try the REX Shootout. Between rounds, bank the winnings or risk them for a bigger payout.
4. **Stash your take.** A wipe costs pocket cash and carried gear. What you put in the Crash Pad stays safe through a wipe.

| Downtown after dark | Crew Loadout |
| --- | --- |
| ![Three crew members outside Pawn-O-Matic with shop lights reflected on the wet pavement](docs/screenshots/pawn-o-matic.jpg) | ![Della’s portrait, 3D model, weapon and specialist options in Crew Loadout](docs/screenshots/crew-loadout.jpg) |

**Beta saves are temporary.** Disconnecting ends your crew’s session. Restarting the server clears all realms.

## Controls

| Action | Desktop |
| --- | --- |
| Move | WASD, arrows or click the street |
| Use a door or talk | Click the target or press E nearby |
| Attack | Right-click to chase and fire |
| Select crew / equip weapon | 1–4 / 5–0 |
| Crew / jobs / map | C / J / M |
| Chat / pirate radio | Enter / B |
| Zoom / reset | Wheel or + and − / Home |
| Close a panel | Esc or × |

On a phone, steer with the stick or tap to move. Switch **Use** to **Attack** to fire. Pinch to zoom. Tap the crew icon to open or fold the roster.

## Run locally

With Node.js 20+ and npm installed, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The PixiJS client connects to the in-memory game server on port 3001.

Run `npm run build` for a production build. With the local game running, use `npm run smoke` for the server and `npm run test:presentation` for desktop and touch browser checks. The browser checks use Edge on Windows or Playwright Chromium.

[Project status](docs/STATUS.md) · [Roadmap](docs/MASTER_PLAN.md) · [Game design](docs/game-design.md) · [Architecture](docs/architecture.md) · [Realms](docs/realms.md) · [Model studio](scripts/art/README.md) · [Azure deployment](.github/DEPLOY.md)

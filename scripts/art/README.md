# Original model studio

The game uses exportable glTF 2.0 models rendered into transparent directional atlases. Pixi loads the cast's WebP sheets on first sight and uses PNGs for props. Opening the crew editor loads Three.js and the selected character GLB for an interactive, animated model preview. The GLBs can also be imported into Blender or any glTF viewer for further modeling.

```bash
npm install
node scripts/art/generate-models.mjs --proof
npm run art:cast
node scripts/art/generate-models.mjs
node scripts/art/verify-models.mjs
# With npm run dev already running:
node scripts/art/test-preview.mjs
node scripts/art/test-preview-game.mjs
npm run test:cast
```

The generator uses local Microsoft Edge on Windows. Elsewhere install Chromium once with `npx playwright install chromium`. Everything is modeled and rendered locally. No external model service, account, or API key is required.

- Edit `portrait-cast.js` for the 20 crew and seven staff looks. Landmarks give pupil centers, eye line, nose, mouth and chin in the source grid cell. The grid used 362 px cells for men and 313–314 px for women, with a three-pixel border removed. The rig projects the portrait onto a sculpted head with a 640 × 400 texture. Hair and accessories move with the head. Use `--proof` to inspect `playtest-out/cast-proof.png` alongside the front views in `playtest-out/heads.png`.
- The first 16 profiles are the customizable looks in `styleCatalog.ts`. Keep their skin and coat colors in sync with the catalog. Rebuild the outfit picker with `node scripts/art/generate-models.mjs --wardrobe`.
- Run `node scripts/art/generate-models.mjs --burns` after changing the cast or `burn-sheet.js`. This builds and checks 24 unarmed poses per street character for lethal fire.
- Run `npm run art:cast` to export the 27 GLBs, `models/cast-preview.webp`, WebP sheets and `sprites/models/cast.json`. For changes to a single costume, pass `--only=goon-m-05` (or the appropriate ID) with `--cast` and `--burns`. Rebuild the entire cast for changes to shared geometry, lighting or weapons. The plain generator command rebuilds the original prop kit and four legacy models. Both use the same projection and exporter in `model-studio.js`.
- Four named profiles reserve `goon-f-09` through `goon-f-12`. The current portraits and city textures were generated from the supplied cast and location sheets. The older prompts in vice-recruits.json refer to the previous designs. The torso mesh uses continuous fitted panels, with separate materials for skin, fabric and trim. Run `npm run test:recruits` to verify all four in desktop and touch layouts.
- The game server chooses an unused crew portrait and includes it in unit snapshots and memorials. `crewPortraits.ts` resolves those IDs and the special staff photos for the street, roster, editor and conversations.
- `packages/client/public/art/sprites/models/`: transparent PNG atlases and `manifest.json` with frame dimensions, display scale and foot anchor.
- `packages/client/src/modelSprites.ts`: cached Pixi atlas loading, stable crew appearance, direction/frame selection and prop metrics.
- `packages/client/src/crewModelPreview.ts`: lazy 3D preview with drag/keyboard orbit, zoom, walk/idle controls, responsive layout and explicit GPU/resource cleanup. Call `syncCrewModelPreview(host, unit, open)` from the editor lifecycle; false closes and disposes. Hidden panels and background tabs stop drawing.

All models use meters, Y-up, positive Z forward. The camera elevation is 30 degrees, matching the world's 2:1 dimetric projection. Atlas rows match server facing octants `0=W, 1=NW, 2=N, 3=NE, 4=E, 5=SE, 6=S, 7=SW`. Crew columns 0–3 are a breathing idle and 4–11 are one walking cycle. Props have one column. Preserve anchors when changing display size.

The exported GLB uses the named `sidearm` node as a hand socket, with a default pistol for standalone viewers. The editor replaces its children with the selected weapon from `weaponModels.ts`. Street sprites use a separate synchronized sheet per weapon. The baker hides the default pistol, then renders each weapon against a depth-only reference body. This keeps rear views occluded and avoids baking eight copies of each character. Grip alignment is approximate on broader or slimmer builds. Armor preserves each character’s signature outfit.

Street sheets render at 1.5 times the target resolution before downsampling and applying the ink pass. Ready poses stagger both feet, bend the knees and bring the support arm under the weapon. The same pose is applied to the depth mask. The crew editor keeps the relaxed studio pose. See [Neon Crossfire](neon-crossfire.md) for the intersection art and prompt.

Run `npm run art:cast` after changing the pose or weapon recipes. Keep the barrel offsets in `combatEffects.ts` aligned with that rig. Run `npm run art:check` and, against a running local client and server, `npm run test:cast` to verify the viewer and street sprites.

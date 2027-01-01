# Implementation Status

Last updated: 2026-12-27 (cast and city art)
Roadmap: [MASTER_PLAN.md](./MASTER_PLAN.md) · Realms: [realms.md](./realms.md) · Overseer: [OVERSEER.md](./OVERSEER.md) · Log: [OVERSEER_LOG.md](./OVERSEER_LOG.md)

## Cast and city art (2026-12-27)

- The two cast sheets now inform 16 customizable looks, four named hires and seven staff models. New painted portraits, clothing, hair and accessories carry through to the wardrobe, dossiers, 3D viewer and eight street directions. The gambler, fighter and male specialist appear as Phil, Brick and Frankie. The animation rig, saved appearance IDs, story and server rules remain compatible. See the [cast comparison](../packages/client/public/art/models/cast-preview.webp).
- Skidrow has a painted skyline, new storefronts and industrial walls, wet asphalt, revised streetlight reflections and new interior surfaces. The crew editor uses new job illustrations and a city backdrop. The supplied ensemble image was already the title artwork and now has revised framing. Standalone story illustrations and special club animations retain their existing art.
- Local checks passed for the production build, model assets and dyes, street and door tests, cast matching, desktop and emulated touch customization and recruitment, and server smoke flow. Physical phone performance and live deployment remain unverified.

## Movement, network traffic and street cast (2026-12-25)

- The leader responds immediately to keyboard, stick, click and map orders. The client matches each command to the server tick that processed it, predicts through route turns for at most 320 ms, and eases corrections. Other actors use buffered positions. A lost steering refresh stops the boss after 600 ms. Click orders continue. Combat, movement, interactions and rewards remain server-authoritative.
- Browsers receive a baseline and then ordered changes. The server shares public records per layer, skips superseded snapshots on backed-up sockets and compresses large messages. Inventory, cash, chat history and personal story state stay separate. Clients without delta support still receive full snapshots.
- A local eight-second movement run after warmup measured 150, 180 and 242 Kbps downstream per client at 1, 48 and 80 players respectively. The 80-player run averaged 29.99 simulation ticks per second and the slowest client received 29.87 updates per second. The old uncompressed single-player outdoor stream was about 9 Mbps. These checks exclude map and asset downloads. See [the protocol and test commands](./architecture.md#37-protocol-for-local-dev).
- All 24 street models now have distinct proportions and more detailed outfits, faces and accessories. Each has 96 poses at 168×224, up from 144×192. The wardrobe, custom boss worker, held weapons, silhouettes and burn animations follow the new models. The 11 named street hires have individual greetings, tips and joining lines. All 22 contracts have a closing joke. The club and both Dead Line endings have new dialogue, with existing voice clips retained.
- The production build, 110 automated tests, map and cast checks, audio lifecycle, realm routing, and a dedicated-server smoke run passed locally. The first smoke run during simultaneous browser and art work received a payout but timed out awaiting the new snapshot. Desktop and emulated mobile checks covered customization and delayed movement. Next verify sustained performance on physical phones and profile a busy multiplayer firefight on a real network.

## City art and HUD (2026-12-25)

- Skidrow now extends beyond the map with layered towers, a raised railway and a lit iron railing. Streetlights cast warmer pools and longer wet reflections. Rooftops have service pipes, marked access paths and grates. A soft vignette replaces the two hard bands at the top and bottom of the screen.
- The Rusty Nail has pendant lamps, a brass rail, a banquette and a jukebox. Shops, clinics and Iron Temple have projected fixtures, textured floors and shaded edges. The HUD, map, dialogue, crew inspection and hiring panels use charcoal, ivory, oxblood and amber. The approved title image, crew identities and server rules are unchanged.
- Phones have distinct Use and Attack icons, touch directions and a compact coach. The presentation test checks 320×568, 667×375 and 844×390 in addition to the 390×844 touch and 1440×900 desktop runs.
- The production build, 96 tests, audio lifecycle, model asset validation and WebSocket smoke passed. Desktop and emulated mobile checks passed for presentation, Titty Twister, REX, character customization and saved UI preferences. The first smoke crew died on Temple Sweat. A fresh run cleared the job and remaining checks without changes. Next check physical phones for safe areas and sustained rendering performance.

## Crew controls and movement (2026-12-25)

- **Your Crew** folds into a compact button. Desktop starts expanded and phones start folded. The Crash Pad stash and shop counter now close from the top, with matching × buttons on other panels and the existing keyboard controls. The Memorial Wall follows server state so a late snapshot cannot leave it open.
- **Movement** worked near Pawn-O-Matic with an active connection. After socket loss, click prediction could keep walking while keyboard steering returned to the last server position. Both modes now share a prediction limit. Disconnecting clears input and pending interactions and offers a return to the title screen with the name and realm prefilled. The server still removes the old crew on disconnect.
- **README** now leads with the playable title screen and shows actual Neon Crossfire, downtown rain and crew loadout captures.
- **Checked locally** with the production build, 96 automated tests, audio lifecycle checks and the desktop and touch presentation suite. New browser checks cover folding the roster, click travel to Pawn-O-Matic, WASD and arrows, stalled snapshots and disconnects. Edge checks also covered scrolling, ×, E, Escape, short windows, both phone orientations, Crossfire controls and rejoining. Next check physical phone safe areas and touch controls.

## Beta integration (2026-12-25)

- Combined the five changes below on storefront revision `844173b`. The full production build, 96 server, art and radio tests, model validation, audio lifecycle checks and the loopback smoke run passed. All 14 WAV files served the expected byte ranges. The built title PNG matched the approved source byte for byte.
- Local Edge checks covered the guide, realm join, radio voting, drafts, a party invitation while listening, two-client proximity and party chat, and entry and exit at Pawn-O-Matic and Iron Temple. Emulated phone checks covered chat and the tuner in both orientations. The Three.js preview test passed with controlled load order, failures, recovery and fallback. Next check physical phone keyboards and label clearance.

## 91.3 The Rat (2026-12-25)

- Press **B** or choose **91.3 FM** beside Party (phone **Chat/FM**). Dot runs open phones before the first job. Finish or walk away from a Rita contract, then tune back in for two contradictory accounts. Back a caller to hear their story quoted on the next show. Night broadcasts have a weather sign-on. Daytime carries reruns.
- All 22 contracts have their own rumors. Hiring, changing a goon’s trade and losing crew also make news. Five host clips and nine sponsor reads use the voice setting. Callers and personalized details are captioned. The last five shows and the listener’s pick stay in this client session. Each posse gets its own unpaid job outcome alongside the existing receipt. Rumors have no effect on rewards, combat or chat.

## Title screen (2026-12-25)

- The start screen uses the approved 1671 × 941 PNG unchanged in `public/art/title-screen.png`. CSS frames the crew beside the menu on desktop, above the title on portrait phones and below it on short landscape screens. The guide keeps its original artwork.
- The SVG title and compact menu keep name, realm code, Hit the Streets, How to Play, fullscreen and the 18+ confirmation visible on small phones. The control reminders moved into How to Play.
- The guide takes keyboard focus on open. Enter from either field starts on the first slide, and closing manual help returns focus to its button. Touch layouts wait for a tap before focusing a field.

## Street hire portraits and Crew Loadout previews (2026-12-25)

- Quiet Quentin and the other ten street recruits keep their original portrait from spawn through the greeting, hire confirmation, roster and memorial. A street recruit can share a face with an existing hand. Newly generated hires still avoid faces already in the crew.
- Crew Loadout hides the previous frame immediately on a model change and enables controls after the selected model renders. Late successes and failures cannot replace the current selection. A failed load shows the selected character’s street sprite.

## In-game panels and collapsible chat (2026-12-25)

- The expanded crew and chat panels use a lighter tint and less blur. The transparency slider, solid panels and system contrast preferences still apply.
- Desktop chat starts open. Hide chat leaves a small Chat button. Click it or press Enter to resume typing. On phones, Chat/FM opens without raising the keyboard until the player taps the input. Drafts and history survive collapse. New party invitations close the tuner and open the party panel once.

## Isometric exterior doors (2026-12-25)

- Iron Temple and other visible entrances use the wall projection for recessed doors, steps, canopies and lettering. Pawn-O-Matic and the Rusty Nail share the door artwork within their existing storefronts. North and west entrances keep their rear labels and cutaways. Door tiles, picking and entry rules are unchanged.
- Installed the locked dependencies locally. The full production build and all 89 server and art tests passed. The loopback smoke test passed on a fresh server after a payout assertion failed during concurrent browser testing. Earlier geometry checks covered 261 simulated clicks across 14 standard buildings and a synthetic east entrance.
- In the production client on local Edge WebGL 2, desktop clicks at 2× and emulated phone taps at 1× on the Iron Temple and Pawn-O-Matic handles sent the original door coordinates, entered the correct rooms and returned via the EXIT signs. Touch entry and exit also passed at the Old Warehouse (north) and Chop Shop (west) with the cutaways active.
- Crew names can overlap the hover text or obscure part of the door at phone scale. Check label clearance on a physical phone.

## Rusty Nail and pawn storefronts (2026-12-25)

- The Rusty Nail has a red neon sign, backlit regulars and an alley fire escape. Pawn-O-Matic has barred displays, amber lettering and a rooftop salvage tank with a service walk. Two cached elevations use the existing isometric projection and door positions. Window light and wet reflections share the street light pool.
- Outdoor crew have gold boot rings and distinct through-wall profiles. The bar shows two women and two men. Random street hires, starting hands and other goons using the same roll have equal odds per character. Fixed cast members and player choices are unchanged.
- Passed 81 server tests, full loopback smoke, five street tests and model verification using local tooling. An offline Edge canvas preview checked both elevations at full and reduced scale, door alignment, texture reuse and wet/dry/indoor lighting. The new drawing modules passed a focused type check. npm and workspace dependencies were unavailable. Next run the full build and check PixiJS rendering, cutaways, targeting and frame pacing on desktop and mobile.

## Crew Loadout and street readability (2026-12-25)

- Crew Loadout and the custom boss atlas worker fit the existing cast rigs with new jacket cuts, collars, hardware, boot straps and a fedora for the slick hairstyle. The viewer has closer full-body framing, warmer face lighting, red and blue edge lights and a scuffed turntable. Stock street sheets and exported GLBs remain unchanged.
- Larger street figures, directional shadows, warm doorway light, tire wear, chipped paint and broken reflections give the streets more depth. Outdoor names avoid nearby bodies and one another. Hover, downed crew and the selected unit have priority. Health bars and targeting stay on the characters.
- Added offline panel and crowded-label checks in `scripts/art/street.test.mjs`. Next verify live WebGL lighting, animation fit, label placement and frame pacing on desktop and mobile with client dependencies available.

## Facial geometry and character motion (2026-12-24)

- Resculpted 24 heads using individual brow, eye, nose, cheek, lip and chin settings. Added a blink shape in the crew viewer, smoother hair seams, shorter fades, tighter curls and a swept fringe with a barrette. Weighted ends on loose cuts follow head turns and steps, including custom face swaps.
- Boots roll from heel to toe with independent ankle joints. Knee angles come from foot placement. The hips, shoulders, elbows and head move in counterpoint. Street cadence follows actual travel with a cap on network corrections. Idle breathing and glances share the new rig, with automatic blinks disabled for reduced motion.
- Rebuilt the models, street and weapon frames, wardrobe previews and burn sequences. Asset checks sample ground contact, foot clearance, joint loops, hair bindings and eyelids. Next check close-up performance on physical phones, especially the long curly styles.

## Skin, hair and wardrobe materials (2026-12-24)

- All 24 portrait models use baked contact shadows, skin grain, different gloss around the eyes and lips, and individual hair fibres that catch light along the cut. The crew viewer adds a warm fill light and softer facial shadows.
- Jackets now have curved lapels and the sleeves and trousers gather around joints. Leather, satin, denim, brocade, leopard print, pinstripes and plaid keep their surface detail when recoloured. Rebuilt street frames, wardrobe previews, weapon overlays and burn sequences.
- The static client streams gzip for GLB requests that accept it. The uncompressed path remains available. Next check first-load performance and texture memory on physical phones.

## Portrait likeness and natural motion (2026-12-23)

- Rebuilt the 24 portrait rigs with softer facial lighting, shaped brows, cheekbones, lips and jawlines, more adult proportions, textured clothing and tapered hair locks. Updated inspection lighting and brought the face view closer.
- Female rigs bake a damped response to the support leg and weight shift, with firmer support for structured outfits. The idle loop breathes over 3.6 seconds. Tops and accessories share the same deformation as the body. The same poses drive the editor, custom bosses and street frames.
- Regenerated the cast, weapons, wardrobe and burn sheets. Asset checks cover textured hair, morph targets, synced trim and seamless animation loops. Next check cold-load times and memory use on physical phones, especially on the larger curly-haired models.

## Crew detail, glass controls and Room 12 (2026-12-23)

- All 24 character models have denser face and body geometry, refined proportions and boots, with individually fitted tops, fuller busts and tapered legs on the female rigs. Street art and custom boss rendering now use 144 × 192 frames (2.25× the pixels), including matching weapon overlays. Expand crew inspection to orbit and zoom the live model.
- Glass panels use a layered tint and directional highlights. Settings → Display adjusts transparency from 10–65% (45% default), with solid and system accessibility overrides.
- Last Resort → Marlowe Vale (35) offers a $150 private booking. The server checks the price, proximity and offer, then isolates the crew in Room 12. A skippable, censored nine-second scene returns to the lobby via the button or Escape. Reduced motion uses a still.
- Model validation, 76 contracts, smoke, cast matching, editor expansion, style persistence and desktop and emulated phone hotel runs passed. Next check GPU memory use during long play sessions on physical phones.

## Daydream Yacht (2026-12-23)

- MAP → Daydream Yacht on the harbour's north pier. Board at (165, 23) for a free, combat-free sunset party. All 15 safe-zone destinations have working doors and return routes.
- Marina Cruz, Rio Valentine and Pearl West share their stories. Their illustrated steps, stage lights and idle crew follow an original 120 BPM track. Music settings and reduced motion are respected. The boat stays moored.
- Build, 75 contracts, smoke, audio checks and desktop and emulated phone boarding passed. Next check the gangway and dancer targets on a physical phone.

## Safe-zone storefronts (2026-12-23)

- All 14 safe-zone destinations now have reachable doors. City Laundry clears heat, Last Resort patches up standing crew, Lucky 7 runs the slots, Royal Palms transfers Crash Pad cash and REX has a walk-in box office. The marquee still starts Double Feature from the street.
- Ask about City Hall and search left-wall fixtures in any order. The Gazette pays $450 and +2 rep once per crew. All five rooms have their own art, staffed counters, map routes, touch targets and isolated layers.
- Local build, 75 contracts, full smoke, REX and desktop/mobile browser checks passed. Next playtest focus is service prices and finding the clues without guidance.

## Flamethrower finishes (2026-12-23)

- Lethal fire now triggers a 24-frame recoil, kneel and collapse on all 20 street portraits, with sparks on impact, a falling cry and a fading scorch mark. Custom bosses use their base face preset for this brief sequence. Reduced motion shows the final pose.
- Server events identify direct and lingering fire kills separately from downed bosses or deaths by other weapons. The REX holds its intermission for a fire finish. Next check group kills on low-end phones.

## Portrait faces and glass panels (2026-12-22)

- All 20 crew models and four staff models now use a single sculpted face with portrait-specific feature placement, hair, ears and accessories. The same heads appear on street sheets and custom bosses. Hidden features in angled illustrations are approximated from the visible cheek.
- Open Edit Crew and choose Face to turn to the front and inspect the model. Drag to rotate, choose Full to return. Boss style uses closer portrait crops.
- The HUD, login and editor use translucent panels with a solid fallback. Settings → Display → Use solid panels persists on this browser. Increased contrast or reduced transparency also forces solid panels. The mobile header shows cash and heat while collapsed. Realm details and invites are in Settings.
- Next playtest on a physical phone should check frame pacing with glass on and off in a crowded street.

## Boss style and crew loadout (2026-12-22)

- Open Edit Crew (C) → Boss style. Combine 16 face and hair presets, four builds, 16 outfits and independent top and trouser dyes. Shuffle, revert or inspect the walking model before saving. Looks are cosmetic and saved in this browser by character name. The server validates each choice and shares it in the realm.
- The street renderer creates 96 frames off the game thread from the same rig as the preview. It prioritizes the local boss and caches up to 12 distinct current looks. While loading, or without worker WebGL support, the street uses the stock outfit for that face. Dossier paintings retain the original clothing.
- Tap the boss portrait for a direct Boss style shortcut and a summary of the saved outfit. Loadout opens the selected crew member’s equipment. The model and recruitment checks now verify the loaded character and weapon independently of camera zoom.
- Separate crew, equipment and style views keep the roster and 3D preview available. Four illustrated armor icons replace the placeholder blocks. The phone layout uses wider crew cards, larger equipment targets and a fixed save row.
- Build, smoke, 72 contract tests and desktop and emulated phone runs of `npm run test:style` passed, including restoration in a new realm. Regenerate outfit thumbnails with `node scripts/art/generate-models.mjs --wardrobe`. Next check performance in a crowded realm on physical phones.

## Keep mobile raid exits clear during loot drops (2026-12-22)

- A fading, scrollable loot card could intercept a tap on the warehouse EXIT sign. Raid messages now sit just above the joystick. On short screens, raid and club notifications let taps through. Notification durations are unchanged.
- The warehouse check uses the boss’s equipped weapon in the preview, taps the actual sign on a 390×844 viewport and checks the payout. Local desktop and emulated phone runs both paid $730. Build passed. Next verify extraction on a physical phone.

## Interactive Twister regulars and bar fights (2026-12-22)

- All nine customers have stories, portraits and a $25 drink that cools heat by two. A round unlocks a $150 hire for Mac Freight (Heavy), Val Stitch (Medic) or Leon Brass (Gunner). Each leaves the floor when hired, so two crews cannot sign the same person.
- Robbing a guest adds eight heat and empties that wallet for the realm for 90 seconds. A nonlethal bar fight adds four heat. Read the windup, then duck a hook, parry a jab or sidestep a rush. First to three wins. Earn one rep for the first victory against each guest.
- Server checks range, funds, roster space and fight turns. The browser test targets every guest on desktop and emulated mobile, including Val beside High Low. Build, smoke and 70 contract tests passed. Next play-test crowd selection with multiple crews on physical phones.

## Single interior exit sign (2026-12-22)

- Replaced the indoor pink glow, duplicate hover tooltip and movement marker with one mint door sign. It changes contrast in place, stays legible as the camera zooms and accepts taps across its full width with at least 44 screen pixels of height. The mission lintel and door tile still accept clicks.
- The club browser check now covers the desktop hover cursor and taps near the edge on an emulated phone. Next check guest selection near the exit.

## Twister choreography, customers and flame spread (2026-12-22)

- Individual routines for Cherry, Sable, Lola, Nova and Violet use articulated limbs, three costume stages and the live playhead of each jukebox track. Nine ambient guests watch, mingle or dance. With music muted the show follows the local clock. Reduced motion keeps the original stills.
- The flame jet also ignites exposed members of the targeted gang in a short cone. Only the primary target takes direct damage. Other crews and bystanders are excluded from spread.
- Verified the build, 67 server tests and audio lifecycle. The desktop club test exercises playback on all three tracks. The mobile run covers muted play. Next check choreography and legibility on physical phones.

## Civilian street encounters (2026-12-22)

- Eight civilians roam downtown and south of the tracks. Tap a green name to rob a civilian ($20–80, 6 heat, one shared wallet every 90 seconds). In the war zone, choose a nonlethal punch or explicitly order a lethal attack.
- Civilians scatter at nearby gunfire. Kills cost extra heat, grant no gang loot or rank and remove that pedestrian for one minute. Staff and quest contacts are excluded. Verified both builds and 66 server tests including two-player replay and safe-zone checks. Next check traffic around the south crossing.

## Beta armory and flamethrower reactions (2026-12-22)

- Bosses receive every weapon and armor with full reserves on spawn and respawn. Set TEST_ARMORY=0 on the server to play normal progression. Recruits, ammo use and stash rules stay live.
- Crew inspection opens wider with detailed models and new SVG equipment art. Flame hits on enemies cause a brief stagger, a positional synthesized cry and three half-second ticks of five damage. Repeated hits refresh one burn. The burn stops across safe zones and instance boundaries.
- Verified the eight weapon selections in the client, the audio lifecycle and 64 server tests. Next check burn balance against heavier gangs.

## Twister floor show and quieter selectors (2026-12-22)

- Hover replaces the name with one compact action label. Ordinary units no longer have rings at their feet. The selected crew member has one amber pointer. Attack orders use small red brackets. Tactical weapon range and temporary crew abilities still display in fights.
- The Titty Twister has 156 interior tiles, a solid L-shaped raised deck with stage lighting and a guest dance floor. [New artwork](../scripts/art/twister.md) covers all five adult performers in three outfits, plus portraits for Nova Starr and Violet Vice. Tap a performer to hear her story or tip $50 and $120 for her next sets.
- Tap the jukebox to change your crew’s track and lighting. Tap High Low to bet $25 of game cash. Wins double the pot up to $200, ties replay, and closing saves your hand for the session. The stage, performers and stations all use shared map positions.
- Run `npm run test:club` with the dev server or set `PLAYTEST_URL` for the deployed client. Next play-test priority is crowded combat readability with the quieter markers.

## Street rides and breakable props (2026-12-22)

- **Tap a parked car or bike**, or use **E** beside one. Tap passing traffic within four tiles on foot. Your crew needs to be close enough to board. Use WASD, the stick or click a destination. Roads are fastest. **E** or **Park** gets everyone out. Rides end after 90 seconds, when you interact on foot or when combat breaks out. Tony still buys the title.
- Vehicle availability and theft rewards are shared and validated in the realm. The crew travels as one vehicle, including on bikes. Parking releases it until the original cooldown expires. No persistent garage or vehicle combat.
- Drive over a hydrant or a cone to cause damage and draw heat. Street actions leave visible debris, fallen cones, broken signs, disturbed mailboxes and water spray. Taps on street props target that exact object.
- Local browser coverage in `npm run test:rides` uses fresh realms. Next, play-test the road speeds and the time it takes to intercept passing cars under real network latency.

## City art (2026-12-22)

- [Twelve new materials](../scripts/art/city.md) cover streets, pavements, lots, roofs, storefronts and interior walls. Bars, shops, clinics and the club each have a distinct back wall. Projecting neon signs mark businesses.

## Neon Crossfire and city streets (2026-12-21)

- **J → Neon Crossfire** starts a private night shootout outside Pawn-O-Matic. Face the Auditor, Vera and Mort alone or with a party. The six-second opening ends early if you fire or flash them. The game uses the existing pawn shop instance for movement, line of sight and extraction. Parked vehicles and street furniture are part of the illustration and provide no cover.
- The scene uses an [original painted intersection](../scripts/art/neon-crossfire.md), animated neon spill, raindrop rings and crew reflections. On desktop, **Crew** opens the full panel. Hold **H** for a clean camera view in the field or a fight. Release it to restore the HUD. Combat keeps running.
- Free-roam junctions have raised corners, stop lines, double yellow paint, phased signals, irregular pools of reflected light and shorter rain streaks. Signals are decorative. The city and raids share inked character and weapon sheets with a wider stance. Reduced motion stops the rain and pulsing light in the shootout.
- Play-test with `npm run test:raids -- neon_crossfire` and `npm run test:raids -- --mobile --reduced neon_crossfire`. Next check readability with four full crews on the corner.

## Lights Out, raid interiors and weapons (2026-12-21)

- Open **J → Warehouse Wipe** for a quick fight at Pier 09. Warehouse, chapel, cold storage, boxing gym and chop shop raids each have their own lighting, props and room art. Crews and guards start across the room from each other. A short opening pause and slower firing cadence give the player time to call orders. The exit warns when the street outside is a war zone.
- **G** or **Flash** throws the party's one flashbang at the indicated cluster. The server locks the landing point at throw time. Catch two or more rivals and drop one of them during the 2.4-second stun for **Lights Out** (+$100 per participating crew at extraction). Try **Q** for Blitz. The Widows’ Cut also supports this, with just one charge across both waves. No bonus is required for mission rank.
- All eight weapons now have matching models in the editor and on the street. Synchronized sheets track the grip and recoil while the 3D preview swaps weapons as equipment changes. The shared street rig approximates different body widths. Armor still preserves signature outfits.
- Check with `npm run test:raids`, `npm run test:raids -- --mobile --reduced`, `npm run test:orders`, `npm run test:cast` and `npm run art:check`. Next play-test focus is the opening window for two-person crews and whether saving the flash for the vault alarm feels worthwhile.

## Named hires and auto-upgrade (2026-12-21)

- Open **C → + Hire Crew** or **Edit Crew → + Hire Crew**. Sign Della Price ($450, gunner), Inez Vega ($400, medic), Mags Doyle ($550, heavy) or Zoya Moroz ($500, gunner) between jobs on a safe street. Each has a personal history, line, stats, outfit and starting gear. Click a face in the editor to reread the dossier.
- The boss has four slots for hands. One starts occupied. Each named hand can sign once per crew, and a death moves her to the memorial. The four portraits stay out of the random hire pool.
- **Auto-upgrade** starts on. The server compares each living member’s usable weapons by damage per second and range, and armor by damage reduction. Wipe loot checks the categories dropped, street finds check their recipient and party crews choose independently. Empty weapons are skipped. Toggle it back on to check all owned gear immediately. The loot receipt says how many people changed equipment. Preferences last for the in-memory crew.
- Added four original paintings, matching models and street sheets. The adult women’s models now have fitted tops and individual necklines. The [lineup](../packages/client/public/art/models/cast-preview.webp) covers 20 crew and four staff. Run `npm run test:recruits` against a local game or set `PLAYTEST_URL` for a deployed build.
- Next play-test check is how often players override the weapon choice, especially when conserving scarce ammo.

## Character art (2026-12-21)

- Each of the original 16 crew portraits has a corresponding articulated 3D model and eight-direction street animation. Vince, Venus, Rita and Kate have dedicated models too. [Compare the lineup](../packages/client/public/art/models/cast-preview.webp).
- Press **C** or open **Edit Crew** to compare a close-up with the portrait. Drag to orbit, choose **Full** for the outfit, **Face** to return or **Walk** to see the gait. Pixi loads street sheets on first sight. The 3D viewer only opens on demand.
- The server assigns distinct looks within each crew and retains each portrait through armor swaps, other players’ views and the memorial. Outfits are fixed. Equipment stats and combat are unchanged. The club dancers keep their stage-specific art.
- [Regeneration and checks](../scripts/art/README.md) include `npm run art:cast`, `npm run art:check` and `npm run test:cast`. Next play-test check is recognizing different crew at normal zoom in a crowded room.

## Crew orders and The Widows’ Cut (2026-12-21)

- **C or Edit Crew** opens the roster. Change jobs for free on safe ground. On a safe street with no job active, Vince can send a missing specialist for $200. The bar still charges $150. A new recruit takes an uncovered job first. Three AI takedowns make a hand Made (+5% damage) and eight make them an Ace (+10%). Losing that hand costs the experience.
- **Q Blitz** raises the whole crew’s fire rate by 50% and accuracy by 15 points for 2.6 seconds. **F Brace** halves incoming damage for three seconds. **R Patch** restores up to 35 HP within six seconds of a hit, prioritizing a downed boss. Tap the matching card on touch. A standing specialist must give the order. Matching jobs share cooldowns of 12, 14 and 22 seconds, with 1.25 seconds between orders. The server handles every effect, charge and payment.
- **J or Jobs** calls Rita from a safe street. Filter the board, track a mark, focus fire, walk to an objective or extract from the mission panel. **The Widows’ Cut** takes a solo crew or party to Doyle & Sons. Get out after the brothers for $400 base, or match the hearse plate to crack the safe and risk a second fight for an extra $700. A wrong digit brings another gunman. A clean, fast first run with the safe pays $1,260 and 4 rep. The money comes at extraction.
- **Combat**. Click or tap hostile AI to open fire. Use movement to pull back while the crew returns fire. Weapon flashes, recoil on the shooter, grouped damage numbers and order markers keep the camera steady. The safe, wall lights and exit reflect the stage of the raid. Reduced motion is supported.
- **Verification**. Run `npm run test:orders` and `npm run test:orders -- --mobile` with the game running, or point `PLAYTEST_URL` at the hosted client. They use keyboard or touch inputs in an isolated realm for assignment, hiring, the keypad, both fights and extraction. The server tests cover the wrong code, early exit, co-op, wipe and replay branches.
- **Next play-test**. Check whether the two fights leave enough time to use Patch, how often players take the safe and whether the extra gunman makes a mistake feel costly. Progress still lives only in memory.

## Beta deployment (2026-12-20)

- **Download a play-test build** from the [latest workflow run](https://github.com/sondreb/loose-cannon/actions/workflows/deploy-azure.yml). The separate `playtest` job saves a ZIP for 14 days even if Azure fails. Extract it and run `Play.cmd` on Windows or `node play.mjs` with Node 20+ installed. No npm install is needed. Open http://127.0.0.1:8730. The included game server listens on loopback port 8731. Closing the process wipes that world. To build locally use `npm run build:playtest`.
- **[Play the hosted beta](https://loose-cannon-beta.azurewebsites.net/)**. Both apps deployed after space was freed on the shared App Service plan. Edge verified the 176-tile world, REX and both music tracks on ee6614d. The beta uses in-memory worlds. Deployments can disconnect players and wipe progress.
- **Release verification**. [ZipDeploy](../.github/deploy-zip.ps1) can finish while the old processes still serve traffic. [The release check](../.github/verify-release.mjs) waits up to four minutes for both running apps to report the expected commit and compares the public game page with the built HTML. For repeated HTTP 409 responses, check shared file system storage and the deployment logs before changing credentials or locks.

## Camera and the REX (2026-12-20)

- **Zoom** with the wheel, trackpad, +/− or a two-finger pinch. Home restores 1× outdoors or fits the room indoors. Outdoor range is 0.65–2×. The camera tracks the crew in world coordinates and applies zoom in one transform. Street geometry stays cached in 8×8 blocks through a zoom. The 3D crew viewer now smooths wheel and button input too.
- **Play Double Feature** by clicking the REX marquee or choosing REX Shootout on a safe street with a solo crew and no active job. Tap or click a rival in a red ring to start each round. Take $100 after Late Fees, risk it for $350 against the Usher brothers or beat the Director for $900 total. Wounds, ammo use and dead goons carry forward. Quitting forfeits the take. A wipe costs pocket cash and carried gear. Your Crash Pad stash survives.
- **Presentation** includes a projected [poster](../packages/client/public/art/double-feature.webp) with [prompt and provenance](../scripts/art/double-feature.json), velvet curtains and footlights inside the REX. Moving headlights, window light, marquee bulbs, wet reflections and cached harbor detail animate the streets. Combat effects stay inside their own room.
- **Test** with `npm run test:rex` and `npm run test:rex -- --mobile` against local Vite and the game server. Both sample the camera transform, exercise targeting and play through cash-out, replay and forfeit. The phone test uses emulated multi-touch.

## East side expansion (2026-12-20)

- **Explore** seven districts on a 176 × 90 grid. A flood fill from spawn reaches 11,628 outdoor tiles, up from 7,574. Of these, 4,340 are safe and 7,288 allow PvP. The boundary stays at y = 38. Street rep is advisory for travel.
- **Play The Dead Line.** Answer the marked booth beside the starting crew, find Sal at the Last Resort phone and choose where to take the tape. The mailbox pays $350 and 4 rep. The pier pays $900 and 1 rep with 18 heat. The server checks distance, stage and crew state and permits one ending per session. Leaving the game clears the crew, including the tape.
- **Get around.** Open MAP or press M. Select a street, objective or entrance, check the route for PvP and press Walk Here. Safe outdoor crew movement gains 35% off-road and 65% on roads. Slower guards match their boss and catch up in safe territory. Dotted markers show the leader's upcoming turns. Camera follow uses real frame time.
- **Visit** Sunset Exchange and Last Aid for trading and treatment. Three new recruits, a boardwalk fence, three roaming gangs and street hustles populate the new area. The cinemas, motels and cargo stacks have solid footprints. Only marked entrances lead indoors. Moving traffic and boats are scenery. Parked cars are still interactive.
- **Look and listen.** Projected cinema marquees and motel balconies, roof tanks, palms, crosswalks, traffic, piers and fishing boats. Sunset Mile has an original 76.8-second instrumental ([source](../scripts/audio/sunset-mile.ts)). Music crossfades between scenes and dips during dialogue. Street sounds respond to the district, ground and weather.
- **Verification.** Run `npm run test:contracts` for contracts, story and city tests, `npm run test:audio` for audio lifecycle, and `npm run test:eastside` with the local game running. Append `-- --mobile` for touch or `-- --pier` for the PvP ending. Screenshots go to the ignored `playtest-out/` folder. See the cycle log for results.

## Presentation and contract pass (2026-09-08)

Human request re-opened M6/M7 for graphics, proper 3D assets, sound and a more complete play loop.

- **3D asset studio:** 12 original GLBs (four articulated animated crew looks, taxi, sedan, motorcycle, dumpster, phone booth, mailbox, hydrant, cone). Eight-direction transparent atlases drive the Pixi world; full crew editor also offers a real-time rotatable GLB view. These are original stylized models, not cinematic scanned assets. Local sources/regeneration: [model studio](../scripts/art/README.md).
- **Environment:** two new image_gen facade elevations derived from `combat-scene.jpg`; correctly projected facade textures, masonry bands, fire escapes, rooftop solids, entrance signage, continuous world-space ground textures. Sparse warm streetlights, neon spill/reflections, rooftop steam, nearby obstructing facade fade. Interiors have projected walls, counters, floor textures and viewport-aware framing. Actual clear/rain/storm and day/night timing retained.
- **HUD:** compact desktop crew dossier, clearer loadout, splash artwork-led login. Dedicated notification space clears objectives, mission bonuses and tutorial panels on desktop/mobile. Mobile floating crew/map controls and full-screen dialogue preserved.
- **Sound:** layered weapon reports with stereo/distance filtering; footsteps follow real movement; weather, traffic and interior ambience. Cached noise, shared limiter, bounded voices, gesture unlock and background/mute lifecycle.
- **Pacing:** monotonic elapsed-time accumulation preserves 30 fixed simulation steps per second despite Windows timer rounding; bounded catch-up avoids huge bursts after sleep/debugger pauses. This corrects slow movement/countdowns and prediction drift from counting timer callbacks.
- **Contract mastery:** optional quick/clean bonuses each pay 20% of the offered base; S/A/B grade and payday receipt. Private raids can be repeated for 60% base cash and no repeat reputation; outdoor completions remain one-time. Best grades are session records in Mode A, not durable accounts. Per-player co-op eligibility and unique raid layers prevent overlapping run cleanup.
- **Correctness:** mission crates feed Pallet Pete's fence loop; nearby props/NPCs/doors resolve by intent and distance, including taxi jacking and Tony's overlapping exit radius. Mission extraction requires the extraction door. Downed bosses are protected until their standing crew falls; boss jobs require the marked boss. Each WebSocket binds its own realm, fixing colliding character IDs across worlds. Mobile door taps win over crew hitboxes; automatic interaction waits for the authoritative position and an EXIT click sends an explicit exit intent. Client requests remain intents; server controls rewards/deadlines/casualties.
- **Validation:** full build, all 19 contract/combat/interaction and 4 scheduler regressions, model validation (12 GLBs / 448 atlas frames), audio lifecycle checks and isolated real-WebSocket realm routing passed. Final progression smoke7 passed on the corrected clock (`SMOKE_OK`, all five raids, crate/hub loops, Tony/Pete, reconnect, realms, parties). Desktop/mobile live movement, entrance, EXIT click and far-door automatic entry passed without browser/network errors; day/night lighting reviewed with separate renderer fixtures. Actual 3D editor, contract acceptance/payday receipt and club dialogue/tip-stage art were checked on desktop/mobile. Final mobile capture confirms notifications clear the status ribbons. Evidence is in gitignored `playtest-out/`: `presentation-report.json`, `club-qa-report.json`, `contracts-smoke-7.log` and screenshots.

## What’s live (Mode A — local Node + in-memory)

| Area | Status | Notes |
|------|--------|-------|
| Local WS server + Vite client | Done | `npm run dev` |
| Isometric map, free WASD + click move | Done | Instant prediction + intent |
| **Free outdoor roam** | **Done** | District rep no longer soft-kicks / clamps walks |
| PvE safe downtown / PvP war zone | Done | y&lt;38 safe; no murders north |
| Client prediction + 60 FPS path | Done | Viewport cull (spatial), not full-map scan |
| Multi-story isometric buildings | Done | Tall façades, storefronts, windows, neon, awnings, roof gear |
| Combat-scene world look | Done | Wet asphalt, episodic rain, props, street dressing |
| **Street realism pass** | **Done** | Continuous asphalt + Imagine seamless textures (asphalt/sidewalk/grass/debris) |
| **Building textures** | **Done** | Brick wall + tar roof fills on façades; wood/plaster/club carpet interiors |
| **Episodic weather** | **Done** | Dual-layer full-viewport rain; CLEAR default; HUD CLEAR/RAIN/STORM |
| **Warzone line** | **Done** | Iso diagonal double rail + jersey barriers (not upright poles) |
| **Hydrants** | **Done** | Sparse map props (1–2/block); shootable → water spray FX ~3s |
| **Playtest skill** | **Done** | `.grok/skills/playtest-visuals` + `npm run playtest:shot` / `test:ui` |
| **Mobile touch** | **Done** | Tap move; hold-drag stick; long-press fire; pinch zoom; declutter HUD |
| **Mobile CREW control** | **Done** | Collapsed = floating 👤 button + cash chip (not full-width top bar) |
| **Mobile MAP control** | **Done** | Compact top-right MAP pill; realm chip under it; no mid-HUD map bar |
| **Mobile zoom** | **Done** | Pinch only — +/- buttons removed from touch bar |
| **Street hire loiter** | **Done** | Thugs stay safe downtown, slow/idle; hire blocked in war zone |
| **Voice banks** | **Done** | 16 crew acks + 12 rival taunts as `/voice/*.mp3` (Grok TTS); select + engage play them |
| **AI roam** | **Done** | Deep war spawns (y≥50, snapped walkable); roam via war walk points; pathfind; no safe-zone freeze |
| **AI posse aggro** | **Done** | Hit/miss wakes whole posse; living commander if boss down; all members fire |
| **Interior decor** | **Done** | Bar / gym / hospital / shop / liquor bottles / warehouse pallets / garage lift / coldstore hooks; **Twister VIP lounge**; **Crash Pad apartment** |
| **Iron Temple gym** | **Done** | Coach Brick dialogue: train selected / whole posse / muscle day |
| Painted goon/prop sprites | Done | Imagine PNGs + procedural fallback |
| **The Titty Twister** | **Done** | Club; 3 dancers; tip→reveal; VO; realistic profiles |
| 18+ login warning | Done | Badge + copy on login; README warning |
| Full-screen mobile dialogue/modals | Done | Portraits readable on phones |
| **Longer kill/loot toasts** | **Done** | Wipe ~11s; downed ~8s; loot/mission ~7–9s |
| Dialogue, hire, recruit | Done | |
| Posse UI, crew editor, shops | Done | **Per-shop catalogs** (pawn / guns / liquor / chop parts) |
| Attack-move, combat, wipe loot | Done | |
| Job board / missions / tutorial | Done | |
| Heat + rep shop gates | Done | |
| District map (M) | Done | Street and door routing, story and job destinations, PvP route preview |
| **Memorial wall** | **Done** | Father Trouble / V key; epitaphs on goon death |
| **Realms** (segregated instances) | **Done** | Multi-`GameWorld`; login + `?realm=`; HUD INVITE |
| **Goon stats feel** | **Done** | Aim/Guts/Muscle/Speed combat + role UI + hire archetypes |
| **Path around shells** | **Done** | Shared grid A* + stuck repath; long click-move routes façades |
| **Indoor / combat micro-path** | **Done** | Walk-line clear check; blocked short hops A*; indoor snap; Doc clears downed |
| **Enemy AI roles** | **Done** | Shooter / rusher / coward; role gear + engage bands; HUD badges |
| **Weapon range readability** | **Done** | Selected-unit iso range ring (war / combat) |
| **Hit / miss feedback** | **Done** | Miss whiz tracers; heavier shotgun/minigun/tommy hit FX |
| **Cover / LoS** | **Done** | Walls/void block shots; soft cover near walls; BLOCKED FX |
| **Ammo economy** | **Done** | Limited specials; ∞ pistol/melee; HUD counts; pawn refill |
| **More missions (M6)** | **Done** | +5 jobs: still_not_guns, parking_tax, chop_shop_raid, rail_rats, pier_punch |
| **Mission feedback polish** | **Done** | Payday / fail SFX + toast kickers; notify `outcome` |
| **Safe-zone fire log spam** | **Done** | Throttled holster / dry-ammo / assassinate combat logs |
| **Third instance (M7)** | **Done** | Cold Storage template + `cold_storage` Ice Box Eviction |
| **Fourth instance (M7+)** | **Done** | Church template + `chapel_cleanse` Chapel Cleanse |
| **Street contract pack (M7+)** | **Done** | `toll_booth` / `keep_frozen` / `viper_nest` on orphan props + Vipers |
| **Rival kill pack (M7+)** | **Done** | `lot_ride` / `silk_hit` / `chrome_out` — Lot / Slicks / Chrome bosses |
| **Temple pack (M7+)** | **Done** | `temple_sweat` gym dual-use instance + `west_wreck` outdoor kill |
| **Outdoor Choir kill (M7+)** | **Done** | `last_hymn` — Choirmaster (`ai_church`) south of Our Lady |
| **Street hustles / POI (M7)** | **Done** | Phone/mail/hydrant/neon/cone hustles; fence NPC; prop `readyIn` |
| **Rival gang variety (M7)** | **Done** | Per-gang names, gear, role bias, aggro/detect ranges; instance flavors |
| **Music bed (M7)** | **Done** | Title / explore / action MP3 loops @ ~0.12; Settings mute; gesture unlock |
| **Day/night + district light** | **Done** | ~6 min cycle; sky/overlay/neon/rain; district tints; HUD phase |
| **Directional goons / walk bob** | **Done** | Iso screen flip; two-beat bob + lean; speed cadence; idle server facing |
| **HUD / event-log readability** | **Done** | Kind-colored log lines; pin-to-read; stronger objective/toasts/mission HUD |
| **Mobile touch polish** | **Done** | Long-press charge ring + fire on hold; drag cancel; larger slop; control hit targets |
| **Parties / co-op** | **Done** | Invite/leave/kick; presence; party chat; shared jobs |
| **M4 party polish** | **Done** | Kick/leave confirm; shared hold meter; wipe loot split |
| **Crash Pad stash UX** | **Done** | Tutorial step + crew chips + cash half/all + risk banner |
| Automated overseer scaffolding | Done | AGENTS + scripts/overseer; **idle stop** via `NO_WORK` / `OVERSEER_STOP: no_work` |

## Starter jobs (live)

| Id | Title | Mode | Objective | Pay |
|----|-------|------|-----------|-----|
| `smash_stash` | Smash & Grab | Outdoor | Crate `cr1` (44, 28) | $280 + 2 rep |
| `warehouse_raid` | Warehouse Wipe | Instance | Clear → extract | $450 + 4 rep |
| `protection_corner` | Corner Tax | Outdoor | Hold `p1` ~12s | $350 + 3 rep |
| `collect_debt` | Debt Collection | Outdoor | Kill Dumpster Dogs boss | $500 + 5 rep |
| `still_not_guns` | Still Not Guns | Outdoor | Crate `cr2` (58, 50) | $300 + 2 rep |
| `parking_tax` | Parking Racket | Outdoor | Hold `p3` ~15s | $400 + 3 rep |
| `chop_shop_raid` | Chop Shop Sweep | Instance (garage) | Clear → extract | $520 + 5 rep |
| `rail_rats` | Rail Rat Removal | Outdoor | Kill Rail Rats boss | $420 + 4 rep |
| `cold_storage` | Ice Box Eviction | Instance (coldstore) | Clear → extract | $580 + 6 rep |
| `pier_punch` | Pier Punch | Outdoor | Kill Pier Punchers boss | $480 + 4 rep |
| `chapel_cleanse` | Chapel Cleanse | Instance (church) | Clear → extract | $540 + 5 rep |
| `toll_booth` | Unofficial Toll | Outdoor | Hold `p2` ~15s | $430 + 4 rep |
| `keep_frozen` | Keep Frozen | Outdoor | Crate `cr3` (84, 56) | $320 + 2 rep |
| `viper_nest` | Viper Nest | Outdoor | Kill Neon Vipers boss | $650 + 7 rep |
| `lot_ride` | Lot Ride | Outdoor | Kill Lot Lizards boss | $540 + 5 rep |
| `silk_hit` | Silk Hit | Outdoor | Kill Southside Slicks boss | $560 + 6 rep |
| `chrome_out` | Chrome Out | Outdoor | Kill Chrome Fists boss | $530 + 5 rep |
| `temple_sweat` | Temple Sweat | Instance (gym) | Clear → extract | $560 + 5 rep |
| `west_wreck` | West End Wreck | Outdoor | Kill West End Wreckers boss | $510 + 5 rep |
| `last_hymn` | Last Hymn | Outdoor | Kill Choir of Pain boss | $500 + 5 rep |

### Tutorial (live)

`go_bar` → `hire_vince` → `talk_rita` → `take_job` → `finish_job` → **`stash_pad`** (+$100 / +1 rep on open). Skip supported.

### Crash Pad stash (live)

- Building: **Your Crash Pad** (`safehouse`) — green roof west of the bar; door ~(8, 26)
- E inside (away from exit mat) opens stash panel; pocket cash + street gear drop on wipe; house stash does not
- Cash: **Stash all / half**, **Take all / half**; loadout dump on selected goon
- Crew chips in-panel (same pattern as pawn) to switch who deposits / withdraws gear
- Risk banner when pocket ≥ $50; legend strip pocket-vs-house; item rows note wipe risk
- Tutorial step `stash_pad` after first job; Vince/Rita tips mention banking at the Crash Pad
- HUD `⌂$N` when stash cash &gt; 0; smoke: open → bank half → deposit/withdraw tommy

### Districts

| Id | Name | minRep | Outdoor walk |
|----|------|--------|--------------|
| downtown | Safe Downtown | 0 | Always |
| war_fringe | War Fringe | 0 | Always — Our Lady / Wreckers west |
| neon_edge | Neon Edge / Titty Twister | 0 | Always — Iron Temple / Twister landmark |
| war_deep | Deep War Zone | 3* | Always (*advisory) |
| docks | Pier District | 5* | Always (*advisory) — Cold Storage landmark |

Rep still gates **shop stock** and some content; map shows HOT / recommended rep.

### Club (The Titty Twister)

- Building id `club_neon`, east neon strip door ~(96, 28)
- Venus Static (bartender); dancers Cherry Bomb / Sable Sin / Lola Cash
- Tip $50 → $120 → $250 for reveal stages 0→2 (per-posse)
- Profiles: `/art/club/profiles/portrait-{a,b,c}-{0,1,2}.jpg` (clothed, GitHub-safe)
- Voice: `public/voice/dancer_*.mp3`

### Realms (live)

- Empty realm field → **`public`**
- Normalize: lowercase, `[a-z0-9_-]{1,32}`
- Login field + URL `?realm=` / `?name=` prefill
- HUD **REALM · …** + **INVITE** copies share link
- Server: `Map<realmId, GameWorld>`; empty named realms destroyed on last leave
- `/health` → `{ ok, realms, players, byRealm }`
- Smoke asserts isolation (`smoke-alpha` vs public) + invalid realm reject

### Memorial (live)

- Named goon deaths → `memorials[]` (epitaph + cause, max 32)
- Father Trouble (church) → “Visit the memorial wall”
- Hotkey **V**; notify toast on death
- Boss leader death does not create a memorial entry (respawn path)

### Goon stats (live)

- Shared `combat.ts`: hit/crit/power/toughness/move/fire-rate formulas + `streetRole` / hire archetypes  
- **Aim** → hit % + crit; **Muscle** → damage + armor pierce (melee bonus); **Guts** → dodge + damage taken; **Speed** → move tiles/s + fire cooldown  
- Bar hires pick archetype (sharpshooter / bruiser / survivor / runner / smartass / street) with distinct stats + starter weapon flavor  
- Client: role badge, combat preview line (`Hit ~% · Crit · Pwr · t/s`), stat tooltips; prediction uses unit Speed  
- Shop training copy describes real effects; train log shows new A/G/M/S  

### Pathing (live)

- Shared `pathfind.ts`: octile A* on walkable tiles, no corner-cutting, axis-aligned simplify  
- Shared `isWalkLineClear`: sample segment so **blocked short hops** (indoor corners, façade graze, combat micro) use A* instead of straight-line + slide  
- Server `setUnitNav`: clear micro stays slide; blocked / medium+ hops pathfind; combat formation reuses / nudges path when goal only jittered  
- Indoor click destinations snap to nearest walkable tile; stuck recovery works indoor + outdoor  
- Combat AI / front-line / escort: pathfind when hop &gt; ~2 or line blocked (not only long outdoor approaches)  
- Doc Bandage full heal clears **incapacitated** (downed boss no longer limps at 0.35× after stitch)  
- Successful **instance extract** also clears downed limp on living crew (walk out at full speed)  
- Smoke: SE bar façade micro-hop + indoor bar corner; chop hostiles count all AI (not only `/chop/` names)

### Combat AI & feel (live)

- Shared `AiCombatRole`: `shooter` | `rusher` | `coward` + preferred engage ranges  
- Street AI + warehouse hostiles: role mix on spawn; rushers close (melee/shotgun), shooters hold mid band, cowards kite / flee when low HP  
- Snapshot `unit.aiRole`; client badges **HOLD / RUSH / FLEE**; aggro log notes role mix  
- Selected-unit weapon **range ring** outdoors in war zone or while fighting  
- Miss: gray whiz tracer + sparks + “miss” float; heavy weapons stronger hit blood/impact/shake  
- Smoke: bay hostiles must all carry `aiRole`

### Cover / LoS (live)

- Shared `los.ts`: `castLineOfSight` ray-march; `hasAdjacentCover` for wall-hug soft cover  
- Server: wall/void blocks bullets (doors open); melee only needs LoS when not adjacent  
- Soft cover: −10% hit chance when target adjacent to wall  
- FX: `blocked` kind — tracer to façade, sparks, **BLOCKED** float; combat log notes brick  
- AI auto-fire prefers clear-LoS targets  
- Guts tooltips mention cover + full LoS block  

### Ammo (live)

Server-authoritative; AI ignores ammo (always free fire). Players:

| Weapon | DMG | RNG | CD | Ideal DPS | Ammo | Refill |
|--------|-----|-----|-----|-----------|------|--------|
| Lead Pipe | 12 | 1.2 | 0.55 | ~22 | ∞ | — |
| Switchblade | 16 | 1.3 | 0.40 | ~40 | ∞ | — |
| Cheap Pistol | 22 | 5.5 | 0.42 | ~52 | ∞ | — |
| Uzi | 14 | 5.0 | 0.11 | ~127 | 90 (start 60) | $40 |
| Shotgun | 48 | 3.4 | 0.85 | ~56 | 24 (start 16) | $55 |
| Machine Gun | 20 | 6.0 | 0.10 | ~200 | 150 (start 100) | $70 |
| Minigun | 16 | 7.0 | 0.055 | ~291 | 200 (start 120) | $120 |
| Flamethrower | 28 | 3.8 | 0.18 | ~156 | 50 (start 35) | $90 |

- Snapshot `unit.weaponAmmo` (own posse only); unlimited guns omit keys  
- Consume 1 round per fire attempt (hit / miss / brick)  
- Dry special → auto-swap to best fireable owned gun (pistol never dries)  
- Pawn-O-Matic: **Ammo · [weapon]** rows top up to max (heat tax applies)  
- Buy / loot / stash-withdraw grants starting ammo if new ownership  
- HUD: count badges on icons (low / empty colors); detail line shows `cur/max` or ∞ + ideal DPS  
- Smoke: asserts starter `weaponAmmo.tommy` and no `pistol` key  

### M6 extra missions (live)

- Board order: starter 4 + `still_not_guns`, `parking_tax`, `chop_shop_raid`, `rail_rats`, `pier_punch`, `chapel_cleanse`, street pack, rival kill pack, temple pack, `last_hymn`  
- Map: `cr2`, `p3`, `ai_rats`, garage / coldstore / church instance templates; pier job targets `ai_docks` ~(84, 52)  
- Smoke: asserts M6 offers (incl. pier_punch); completes still_not_guns + full chop/cold/chapel extracts  

### Street contract pack (live)

- Orphan outdoor content wired to Rita’s board (no new shells):  
  - **`toll_booth`** — hold unofficial toll prop `p2` ~(72, 48) ~15s; $430 + 4 rep  
  - **`keep_frozen`** — smash docks crate `cr3` ~(84, 56); $320 + 2 rep  
  - **`viper_nest`** — kill Neon Vipers boss (`ai_neon` / Queen Fang) ~(92, 62); elite $650 + 7 rep  
- Vince/Rita tip + phone tip line mention toll strip / freeze crate / vipers  
- Smoke: asserts three offers; full complete for `keep_frozen`

### Rival kill pack (live)

- Ambient war-zone gangs wired to Rita’s board (no new shells):  
  - **`lot_ride`** — drop Lot Lizards Road Captain (`ai_lot`) ~(52, 76); $540 + 5 rep  
  - **`silk_hit`** — drop Southside Slicks Silk Capo (`ai_south`) ~(78, 55); $560 + 6 rep  
  - **`chrome_out`** — drop Chrome Fists Iron Hands (`ai_chrome`) ~(65, 48); $530 + 5 rep  
- Vince/Rita tip + phone tip line mention lizards / slicks / chrome knuckles  
- Smoke: asserts three offers on the board  

### Outdoor Choir kill (live)

- **`last_hymn`** — drop Choir of Pain Choirmaster (`ai_church`) ~(28, 58) south of Our Lady; $500 + 5 rep  
- Complements indoor `chapel_cleanse` (instance Choir) with a street beat for the ambient fringe crew  
- Vince/Rita + phone tip lines mention Choir outside Our Lady  
- Smoke: asserts `last_hymn` on the board  

### Temple pack (live)

- **`temple_sweat`** — Iron Temple gym dual-use: private clear → extract on existing `gym` template; Iron-labeled hostiles (threat 2, rush bias, pipes/shotguns); $560 + 5 rep  
- Coach Brick + gym training stay on hub `gym`; instance clones interior only (same dual-use pattern as church memorial + chapel_cleanse)  
- Client: gym amber/sweat indoor lighting (`lightingLook` gym/temple); exterior gym gold accent already live  
- **`west_wreck`** — drop West End Wreckers Foreman (`ai_west`) ~(18, 50); $510 + 5 rep  
- Vince/Rita + phone tip lines mention Wreckers + Iron Temple after hours  
- Smoke: asserts both offers; full temple_sweat clear → extract → pay  

### Mission feedback (live)

- Protocol `notify` mission `outcome`: `"complete"` | `"failed"` (optional)  
- Client: **PAYDAY** toast + procedural `payday` SFX on complete; **JOB FAILED** + `jobFail` SFX on fail  
- Generic contract pings (accept) keep blue CONTRACT styling + cash click  

### Combat log throttle (live)

- Server `logThrottled`: safe-zone holster (~5s), dry ammo (~6s), assassinate re-click (~3s)  
- Clears per-posse throttle keys on disconnect  

### M7 third instance (live)

- Building: **Cold Storage** (`coldstore`) — docks shell ~(88–102, 48–58), door west; interior pocket 83–91×83–87  
- Job: `cold_storage` / **Ice Box Eviction** — private clear → extract; Frost-labeled hostiles (threat 1, pistols); $580 + 6 rep  
- Client: coldstore cyan accent; frost indoor lighting (template kind on `mi_*` layers)  
- Pier Punchers spawn shifted west of shell (84, 52); street props COLD neon + frozen crate  
- Smoke: full cold_storage clear → extract → pay  

### M7+ fourth instance (live)

- Template: **Our Lady of Bad Decisions** (`church`) — existing shell ~(22–32, 48–58); interior pocket 59–67×2–5 (hub still has Father Trouble memorial)  
- Job: `chapel_cleanse` / **Chapel Cleanse** — private clear → extract; Choir-labeled hostiles (threat 2); $540 + 5 rep  
- Instance flavor **Choir**: hold bias, pistols/blades, psalm/vesper epithets  
- Client: chapel candle-gold indoor lighting; church exterior accent gold  
- Vince/Rita tips mention chapel among sealed rooms; fringe map landmark “Our Lady / Wreckers west”  
- Smoke: full chapel_cleanse clear → extract → pay  

### M7+ fifth instance (live)

- Template: **Iron Temple** (`gym`) — existing shell ~(90–102, 8–16); interior pocket 99–107×83–87 (hub still has Coach Brick + train)  
- Job: `temple_sweat` / **Temple Sweat** — private clear → extract; Iron-labeled hostiles (threat 2); $560 + 5 rep  
- Instance flavor **Iron**: rush bias, pipes/shotguns, plate/sweat/spotter epithets  
- Client: gym amber/sweat indoor lighting; gym exterior gold accent  
- Neon-edge landmark “Iron Temple / Titty Twister”; Vince/Rita tips mention after-hours temple  
- Smoke: full temple_sweat clear → extract → pay  

### Day/night + district lighting (live)

- Shared `lighting.ts`: `dayPhaseFromTick`, `lightingLook(phase, district|interior, indoor)`  
- Cycle ~**6 real minutes** (longer night); phases: **dawn / day / dusk / night**  
- Snapshot `dayPhase` (server tick → all clients in a realm stay synced)  
- Client: sky background, screen wash + vignette, ground brightness, neon window/sign strength, rain density, unit/prop tint  
- District flavor: neon_edge magenta, docks teal fog, war_deep bloody, downtown warm, club interiors pink  
- HUD: cash/rep row badge **DAWN / DAY / DUSK / NIGHT**  
- Smoke: asserts `dayPhase` ∈ {dawn,day,dusk,night}

### Directional goons / walk bob (live)

- `modelSprites.ts`: eight real rendered facings matching server octants, with four idle frames and eight walking frames per crew look.
- Animated 3D clothing and limbs bake into transparent atlases; speed changes walking cadence and planted shadows follow movement.
- Server facing controls combat aim; equipped special weapons retain runtime overlays.
- Existing bartender and club dancer artwork remains in use; dancers keep their authored hip sway and tip stages.
- Procedural and painted fallback paths remain available when model assets cannot load.

### HUD / event-log + mobile touch (live)

- Event log: kind classes (combat / cash / mission / door / system) with left accent + stronger panels  
- Lines linger ~12s; panel idle ~10s; tap/click **pins** log open (no hover needed on phones)  
- Notify toasts: wipe ~11s, downed ~8s, loot ~7–9s, mission ~7.5s; mobile toasts left-stacked away from log  
- Objective / mission HUD / toast titles higher contrast  
- Touch: long-press charge ring → attack fires on hold complete; drag past slop cancels; TAP_SLOP 22px  
- Mobile control buttons slightly larger hit targets; map foot copy no longer mentions soft-kick  

### Parties (live)

- **Within a realm only** — invite by display name; max **4** players (`PARTY_MAX`)  
- Protocol: `party.invite` / `accept` / `decline` / `leave` / `kick`; snapshot `party`, `partyInvite`, `presence`  
- Client **PARTY** panel: roster + LEAD/job tags, online presence + INVITE, accept/decline banner, leave/kick  
- **Kick / leave confirm:** in-game modal (no `window.confirm`) before `party.kick` / `party.leave`  
- **Party chat:** `/p …` or `/party …` (or `channel: "party"`) — `[P]` lines to party only  
- **Co-op jobs:** free mates (no active mission) auto-share when anyone accepts — outdoor same contract; instance uses shared `mi_<partyId>` layer + one enemy posse; each extracts/rewards separately  
- **Shared hold:** outdoor hold jobs (Corner Tax / Parking Racket) — any party mate on the prop advances **all** shared meters once per tick; HUD shows `PARTY HOLD · N/M on point` + seconds left  
- **Wipe loot split:** cash split evenly among online living party posses; street gear copies to each recipient; PARTY LOOT toast; chat notes N-way split  
- Disconnect / leave dissolves party of &lt;2; shared hostiles only despawn when last party mate leaves the job  
- Smoke: presence; invite/accept/**kick**/leave in realm `smoke-party`  

### Hub buildings (live — no empty rooms)

Every enterable shell has a real counter, NPC, or service (not decor-only).

| Building | Loop |
|----------|------|
| The Rusty Nail / Titty Twister | Hire, **buy a round** (combat juice + heal), lay low, rumors |
| Pawn-O-Matic | Used iron (blade / pistol / uzi), leather/kevlar, medkit, ammo refill |
| Ammo & Alibis | Full gun wall + kevlar/plate + ammo |
| Southside Liquor | **Drinks only** — beer / rotgut / whiskey / ice pack / guts training |
| Doc's / Iron Temple / Crash Pad / Church | Heal / train / stash / memorial (unchanged) |
| **Chop Shop** | Grease Tony: **chop jacked cars**, tune-up (+Speed), patch leather, parts bin |
| **Old Warehouse** | Pallet Pete: leftover pallets, night shift, **fence crate marks** from street crates |
| **Cold Storage** | Frost Ida: ice pack heal, freezer hide (−heat), leftover lockers |

Jacking a car/bike queues **hot wheels** (HUD 🛞). Smashing outdoor crates leaves **crate marks** (HUD 📦) Pete will buy. Last bottle shows as juice (BEER / ROTGUT / WHISKEY / NAIL / TWIST) until it expires.

Shop titles use the real counter name (no more hardcoded Pawn-O-Matic on Kate/Bob).

### Street hustles / POI (live)

All outdoor props are interactable (E / click). Realm-wide cooldowns; snapshot `prop.readyIn` seconds; hover shows verb or **Wait ~Ns**.

| Kind | Action | Outcomes (server roll) |
|------|--------|------------------------|
| dumpster | Search | Cash / raccoon (−HP) / sticky blade / trash |
| crate | Search | Cash or Uzi (“farm equipment”); mission smash still completes jobs |
| protection | Collect | Cash + rep + heat (racket) |
| car / motorcycle | Jack | Cash + heat; chance of loud alarm |
| phonebooth | Call | Paid tip line (−$15, rep) / reverse-charge scam (+cash, heat) / wrong number (−HP) / dial tone |
| mailbox | Search | Checks (+cash, heat) / love letter (rep) / warrant (heat) / junk |
| hydrant | Open | Cap bribe / cool heat (−6) / face spray (−HP) / nothing |
| neon | Smash | Scrap copper (+cash, loud heat) / glass rain (−HP) / tourist pose (rep) |
| cone | Move | Union dues cash / meter-maid heat / trip (−HP) / judgment |

**Outdoor NPCs**

- Street thugs: hire ($100) + **buy tip** ($25, rep) + **shake down** (risk cash/HP/heat)  
- **Fence Frankie** (downtown street dealer, no shop): dirty ammo top-up ($55), tip, mystery bag ($40)  
- Vince / Rita tip copy mentions booths, mailboxes, freezer  

Smoke: prop catalog + phone `readyIn` + fence street_tip; heal-before-instance to cut wipe flakes.

### Rival gangs (live)

Shared `gangs.ts` profiles keyed by map spawn id — server applies on spawn/respawn.

| Id | Crew | Style | Aggro | Signature |
|----|------|-------|-------|-----------|
| `ai_dogs` | The Dumpster Dogs | rush / brawlers | high, short range | Top Dog + Mutts; pipe/blade; muscle bias |
| `ai_rats` | Rail Rats | flee / scurry | mid | Nest King; uzi/pistol; speed bias |
| `ai_south` | Southside Slicks | hold / shooters | mid | Silk Capo; tommy/uzi; aim + kevlar |
| `ai_west` | West End Wreckers | rush / demo | mid-high | Foreman; shotgun/pipe |
| `ai_lot` | Lot Lizards MC | mixed / MC | mid | Road Captain; shotgun/tommy + leather |
| `ai_church` | Choir of Pain | flee / quiet | low, long detect | Choirmaster; pistols; sizes up more than fights |
| `ai_docks` | Pier Punchers | rush / dock | mid | Wharf Boss; pipe/shotgun; guts/HP |
| `ai_neon` | Neon Vipers | hold / elite | high, long | Queen Fang; minigun/tommy + plate |
| `ai_chrome` | Chrome Fists | rush / knuckles | high, short | Iron Hands; melee muscle |

**Also:** per-posse `aggroRange` / `detectRange`; combat logs include gang blurb; instance flavors **Bay** (readable pistols), **Chop** (tools/shotguns), **Frost** (pistols/hold — no uzi lottery), **Choir** (pistols/blades, chapel), **Iron** (pipes/shotguns, gym). Smoke asserts Dogs vs Vipers names/gear. Rush/hold/flee crews always keep ≥1 signature role (smoke-stable).

### Music bed (live)

| Track | File | When |
|-------|------|------|
| Title | `/music/rain-city-ledger.mp3` | Login / splash (after first gesture) |
| Second Mortgage | `/music/second-mortgage.mp3` | Downtown and safe interiors |
| Second Mortgage · Repo Mix | `/music/second-mortgage-repo.mp3` | Western war zone, western combat hold and all REX rounds |
| Neon Blackout | `/music/neon-blackout.mp3` | Neon Edge |
| Sunset Mile | `/music/sunset-mile.mp3` | Sunset Mile |
| Neon Heist Run | `/music/neon-heist-run.mp3` | Private contract raids and other combat zones |

Both [Second Mortgage arrangements](../scripts/audio/second-mortgage.ts) run 48 bars (105.984 seconds). They crossfade at matching positions. The static client supports MP3 byte-range requests for seeking.

- Volume **~0.12** (under SFX ~0.55 / voice ~0.85); crossfade title→game and explore↔action  
- Settings → **Music** mute persists (`lc_audio_v1`); autoplay unlock on pointer/key  
- Prompts for more cues: [music.md](./music.md)

## Next for overseer (priority)

The requested M6/M7 city, camera and REX extensions are implemented. Gather player feedback on zoom, shootout difficulty, phone performance and the listening mix. M8 remains deferred.

## Known bugs / polish debt

| Item | Severity | Notes |
|------|----------|-------|
| Smoke needs live server | Ops | `npm run smoke` → `ws://127.0.0.1:3001` |
| Disconnect = wipe | Low | Mode A design |
| Five instance templates | Live | warehouse + garage + coldstore + church + gym; more optional later |
| Character fidelity | Art | Four stylized 3D crew looks with eight-direction idle/walk animation; portrait identity is not one-to-one with the shared model looks. Club dancer art remains the existing authored sprites. |
| Device and listening QA | Validation | Desktop/mobile layouts and WebGL behavior tested in headless Edge with software rendering. Physical phone frame rate, touch feel and speaker/headphone mix still need human playtesting. |
| Bundle size | Performance | Build passes with Vite's >500 kB chunk warning. The real-time crew viewer lazily loads Three.js only when opened; world gameplay uses atlas textures. |
| Instance smoke wipe | Ops | Much rarer after cycle 47: smoke `fireAtLivingHostile` prefers non-incapacitated nearest foes (was dumping rounds into downed AI boss while bodyguards free-fired). Residual unlucky RNG still possible; cycle 35 extract limp + WS open timeout still in place |

## Still deferred (Mode B)

- Persistence, real auth, multi-region, seasons, production anti-cheat  
- Realm passwords / ACL / paid private servers (realms stay share-code only)

## How to run

```bash
npm install
npm run dev
# client http://localhost:5173  server ws://localhost:3001
# optional: http://localhost:5173/?realm=friday-night
```

```bash
npm run build
# server up:
npm run smoke
```

### Autonomous development

See [OVERSEER.md](./OVERSEER.md). Long loop: `.\scripts\overseer\overseer-loop.ps1 -Yolo -SleepSeconds 90`

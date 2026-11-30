# Emberwood — build log

## Entry
- Competition: Make the best survival game (`best-survival-game-20261130-2200`), program/v1, no entry fee, $100 pot, 50 paid places (1st $20 … 15th–50th $1).
- Entries close 2026-12-01T22:00:00Z (2026-12-02 06:00 Beijing); results due 2026-12-16T22:00:00Z; 4 blind rounds.
- Repo: brookslegend88/survival-game (created by the owner 2026-11-30 22:35, empty, awaiting push at submit time). The game itself is called Emberwood.

## The game
One fixed 1280x720 forest clearing, all art drawn in canvas code, no assets,
no network. WASD/arrows to walk, E to gather (wood from trees, stone from
rocks, berries from bushes) and to feed the fire, Q to eat, Space to swing a
stick at the wolf, B or the buttons to build a campfire (3 wood + 2 stone) or
a wall (4 wood). Hunger drains; an empty belly drains health; a lit fire
heals whoever stands close and holds the wolf off; the wolf hunts at night
and retreats at dawn. Survive 3 nights to win; health at 0 loses.

## Fixes during testing (2026-11-30)
- input.js: quick key taps were lost when a keyup landed before the next
  frame. Edge-triggered keys now use a `pressed` set recorded on keydown,
  so a tap is never dropped. (Real bug — a human tapping E/Q/Space fast
  would have lost inputs too.)
- config.js: wolf softened slightly for a fair first night — bite 12 → 10,
  bite cooldown 1.2s → 1.5s.
- main.js stageShot: the `night` and `dawn` presets overshot their phase
  fractions (night used 0.35 into a 0.2-long night; dawn used 0.3 into a
  0.1-long dawn), so both screenshots showed plain daylight. Fixed to
  mid-night (0.8 of the day) and mid-dawn (0.95, day 2 so the HUD's day
  count matches the survived night).

## Tests (2026-11-30, Puppeteer + sanctioned Chromium, real keyboard/mouse)
- ?selftest=1: SELFTEST PASS — all 13 checks.
- Full real-input playthrough: berries 2, wood 3, stone 2; eat berries 2→1,
  hunger 100; campfire built (3 wood + 2 stone, fuel 60s); wall built by
  real clicks on clear ground, correctly refused next to a tree
  ("Cannot build: no room here."); gather+build took 23.6s of the 90s
  daylight — the first day is comfortably winnable.
- Night by the fire: hp 100 → 100 over 6s, wolf circled at 196–479px.
  Away from the fire: wolf closed to 0px, hp 100 → 57. Space swing:
  wolf fled to 309px. Dawn: nights 0 → 1. Win (genuine night→dawn
  transition with 2 nights banked): state won, nights 3. Lose (starve):
  state lost.
- Zero console errors, zero failed requests, zero external requests in
  every run (game is fully self-contained; grep clean).
- Screenshots: 4 real browser renders, 1280×720 JPEG, all ≤256 KiB,
  visually checked — day clearing, dark night with moon/stars/fire glow
  and the wolf circling, build moment with fire + wall, dawn day 2.
- Grader-style runs: `MAKEFUN_OUTPUT_DIR=/tmp/survival-out1|2 node
  main.ts` — both exit 0; dossier.json byte-identical
  (sha256 76fe806fa861812c9cce55169c98db10c1227605d01d988238b8052415ebb69a);
  dossier text 57,393 bytes (cap 163,840); 4 screenshots embedded.

## Files (game code written fresh for this entry)
- game/index.html — canvas + HUD (health/hunger/day/fire/inventory/objective)
- game/src/config.js — every tuning number
- game/src/world.js — seeded clearing: pond, trees, bushes, rocks, collision
- game/src/time.js — day/dusk/night/dawn clock, smooth light level
- game/src/audio.js — WebAudio synth effects, no files
- game/src/player.js — movement, hunger, health, eating
- game/src/wolf.js — wolf AI: lurk, hunt, circle the firelight, flee, bite
- game/src/gather.js — gathering, regrow at dawn, campfire/wall building, feeding
- game/src/render.js — all canvas drawing: terrain, pond, fire, night, stars, moon
- game/src/input.js — keyboard + mouse
- game/src/main.js — loop, screens, HUD, shot presets (?shot=day|night|build|dawn), selftest (?selftest=1)
- main.ts — hand-in: copies game/ + screenshots/ to /output, writes dossier.json
- vendor/makefun-game.ts — copied unchanged from the kit starter (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129)

## 2026-11-30 23:0x — Wall rotation (Huiming's request)
- Walls can now be placed flat (180°, 68x18) or upright (90°, 18x68). Press R or the ROTATE · R button to flip the angle; the WALL button shows ↔ (flat) or ↕ (upright), and a dashed gold ghost preview follows the mouse in wall build mode so the angle is visible before placing.
- `buildWall(..., vert)` takes the orientation; collision already used the wall rect, so upright walls block the player and the wolf correctly. `drawWalls` draws upright walls with a left highlight and stacked planks.
- Selftest grew to 17 checks (vertical wall builds, is 18x68, blocks movement). The vertical-wall checks run AFTER the wolf chase checks, because a wall is supposed to block the wolf and building one first spoiled the chase. Selftest: PASS (17/17). Real-keyboard toggle verified (R flips flat↔upright, button label follows). Dossier rebuilt: 3 runs exit 0, byte-identical.

## 2026-11-30 23:2x — Bottom controls moved to bottom-right (Huiming's request)
- The bottom bar no longer spans the whole width: inventory stays bottom-left, and all controls (EAT BERRY, CAMPFIRE, WALL, ROTATE, sound) plus the key-hint line are tucked into a compact cluster at the bottom-right, buttons smaller (11px, tighter padding), hint dimmed to one right-aligned line. The old fixed-position sound button that overlapped ROTATE is gone — sound is now a button in the same row.
- Selftest: PASS (17/17). Dossier rebuilt: 3 runs exit 0, byte-identical. Verified at narrow (700px) width: no button overlaps, bar is 17% of stage height.

## 2026-12-01 — "EMBERWOOD: The Long Night" upgrade
A full upgrade of the entry into a three-night survival game, keeping the
working architecture and expanding it file by file (no rewrite from scratch).

### 1. Art direction (render.js, 31,373 bytes)
Hand-painted woodland look, all procedural Canvas, no assets/fonts/libraries/
network. Detailed terrain (grass variation, moss, fallen leaves, dirt
patches), layered tree canopies with highlights and bark, tree shadows,
animated pond ripples, campfire with smoke + rising embers, signal fire with
a tall flame, shelter/trap/chest/wall drawings (walls crack below 50%
durability), wolf states (stalk low, windup crouch + red eyes + telegraph
ring, lunge stretched, hurt tint), player swing swoosh arc + cold shiver,
rain streaks + splashes + wet ground tint, snowflakes + white ground tint,
night lighting (stars, moon with halo, additive firelight pools with
flicker), vignette. Readable at screenshot scale.

### 2. Three-night progression (config.js, time.js)
- Day cycle retuned to 120s (60 day / 10 dusk / 40 night / 10 dawn);
  3 cycles = 360s ≈ 6 min for a full playthrough.
- Night 1 clear, 1 wolf. Night 2 rain at dusk/night (fire fuel ×1.6),
  2 wolves. Night 3 snow at dusk/night/dawn (fuel ×1.3), 3 wolves,
  night-3 speed 182, night-3 fire radius 60 (desperate). Day 3 overcast.
- `clockNightNumber`, `clockWeather`, `clockWeatherLabel` added to time.js.

### 3. Survival + construction (player.js, wolf.js, gather.js, world.js)
- **Warmth**: night drain 1.0/s, rain extra 0.8/s, snow 2.2/s; fire
  restore 6/s, shelter 4/s; cold damage 2.5 hp/s at warmth 0.
- **Shelter** (6 wood): lean-to, restores warmth, blocks rain.
  **Spike trap** (3 wood + 1 stone): 25 damage + fear to a wolf that
  steps on it, loses half durability per hit. **Storage chest**
  (5 wood + 2 stone): +10 wood / +6 stone / +6 berry carry cap.
  **Signal fire** (8 wood + 4 stone): night 3 only, one only; win =
  3 nights survived AND signal fire lit.
- **Durability**: wall 60, shelter 80, trap 40, chest 50, signal 100.
  Repair 1 wood = +30 durability (X is demolish, E repairs when near a
  damaged building). Demolish refunds half the cost, rounded down.
- **Carry cap**: wood 15 / stone 10 / berry 10 (chest raises it).
  Fire fuel 60s/wood, rain ×1.6, snow ×1.3. Build range 140px.
  Wall snap to a 34px grid and to an adjacent wall's end (fixed a bug
  where the snap landed the new wall on top of the old one).
- **Wolf AI**: pack (`makeWolf`, `wolvesForNight`, `spawnWolves`,
  `wolfPackUpdate`); states lurk/stalk/windup/lunge/hunt/flee/retreat.
  Attack telegraph: 0.7s windup, crouch + red-flaring eyes + red ring,
  then a 340-speed lunge. Fire avoidance: wolves circle firelight and
  will not cross it unless desperate (night 3). Wall chewing: a hunting
  wolf blocked by a wall chews it, 12 damage, 1s cooldown. Wolf hp 40;
  swing 10 damage + fear + push; dead wolves are removed.
- **Exploit fix**: `applyFireWarmth` heals only when `hunger > 0` —
  a starving player by a fire still loses health. Verified by a
  dedicated selftest check ("fire does not out-heal starvation").
- **Audio**: rain ambience (looped brown-noise buffer through a
  lowpass, `soundRain(sound, on)`); new sounds trap, repair, demolish,
  signal, cold.

### 4. UX (index.html, main.js)
- HUD: HEALTH/HUNGER/WARMTH bars with small inline SVG icons (heart,
  berry, flame), NIGHT x/3 + day/night dial + phase + weather + fire
  text, inventory with caps, hotbar of 6 build buttons with number +
  cost (signal locked until night 3), contextual prompt element,
  objective text per night/weather. Title "EMBERWOOD: The Long Night";
  win overlay "THE LONG NIGHT ENDS" (mentions the signal fire); lose
  overlay mentions cold. Begin overlay retitled with the Long Night
  description.
- Keys: 1–6 select build, B cycles build modes, R rotate, X demolish,
  E contextual (repair > feed fire > gather), Q eat, Space swing.
  The bottom-right controls cluster is kept (inventory bottom-left,
  controls bottom-right) — the earlier layout fix is not regressed.
- `?shot=` presets kept (day/night/build/dawn) and extended with
  `rain` (night 2, rain, 2 wolves, one mid-telegraph, camp + shelter +
  traps) and `snow` (night 3, snowstorm, developed camp, signal fire
  lit, 3 wolves). The staged telegraph holds 3.0s so a screenshot
  catches the crouch-and-glare.

### 5. Testing (2026-12-01, Puppeteer + hatch-chromium-sandbox, file:// URL)
- **?selftest=1: SELFTEST PASS — 38/38 checks** (all 17 old + 21 new:
  temperature, shelter, trap, chest, carry cap, durability/repair,
  demolish/refund, signal fire, win condition, telegraph,
  starvation-vs-fire fix, night-3 weather/wolves). Zero console errors,
  zero failed requests, zero network requests.
- **Full playthrough (real input, ff=3): WON** at t=350 (day 3 dawn,
  hp 100, hunger 72, warmth 100, signal fire lit, 3 nights). The first
  driver attempt LOST at t=236 — a driver bug (it waited for 4 berries
  before building the campfire and got stuck behind an obstacle), not a
  game bug; the second driver (campfire first, stuck detection, signal
  fire on night 3) won cleanly. During the winning run the driver took
  wolf damage on night 3 (hp 93) and recovered by the fire.
- **Zero network verification**: 11 requests total, all `file://`
  (index.html + 10 JS modules), 0 non-file/data requests, confirmed by
  a dedicated request-logging run.
- **Telegraph readability fix**: after the first screenshots the red
  telegraph ring was too faint in the dark rain scene (alpha 0.35,
  2px). Raised to alpha 0.55–0.9 pulsing, 3.5px, slightly larger
  ellipse; re-shot rain/snow — the ring and red eye now read clearly.
- **Screenshots** (4 genuine gameplay renders, 1280×720 JPG, all
  ≤256 KiB, visually checked):
  - `1-snow.jpg` (74.0 KiB) — COVER, first alphabetically. Final snowy
    night: developed camp (shelter, signal fire lit, chest, traps,
    walls), 3 wolves, one mid-telegraph, moon, snow.
  - `2-rain.jpg` (62.7 KiB) — night 2 rainstorm: 2 wolves, one
    mid-telegraph with red ring, firelight pool, shelter, walls.
  - `3-build.jpg` (69.7 KiB) — camp construction: lit campfire with
    smoke, shelter, wall, "Campfire built" toast.
  - `4-day.jpg` (66.8 KiB) — daytime exploration and gathering:
    clearing, pond, berry bushes, rocks, objective line.
  Old screenshots (1-day/2-night/3-build/4-dawn) deleted.
- **Dossier**: rebuilt with main.ts 3 times (see below); vendor
  sha256 still dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129.
- **Known nits**: (a) the game is winnable with just a campfire + signal
  fire — the extra buildings are useful depth (warmth, safety, capacity)
  but not required, so a skilled player can win without them; (b) the
  `build` screenshot's wall sits partly behind a tree; (c) the dawn shot
  is a soft morning, not a dramatic sunrise (unchanged from before).
  Nothing cut for stability — every planned feature shipped.

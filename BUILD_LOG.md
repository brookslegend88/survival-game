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

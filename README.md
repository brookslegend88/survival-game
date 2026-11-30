# EMBERWOOD: The Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/brookslegend88/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/brookslegend88/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberwood: The Long Night is a tiny survival game in one forest clearing. Gather wood, stone and berries by day, raise a campfire before dark, and keep it fed through the night — but the long night has three faces. Night 1 is a single wolf in the dark. Night 2 brings heavy rain: the fire burns faster, the cold bites, and two wolves hunt. Night 3 is a snowstorm with three desperate wolves — and the only way home is a signal fire on the hill. Survive all three nights **and** light the signal fire to win. No install, no network — just a browser, a keyboard and a mouse.

## What is new in The Long Night

- **Three distinct nights** — Night 1 clear with one wolf; Night 2 heavy rain (fire fuel burns ×1.6, two wolves); Night 3 snowstorm (white ground, freezing cold, three faster wolves). A 120-second day/night cycle; a full playthrough runs about 6 minutes.
- **Warmth** — cold drains at night, faster in rain and snow. Stand by a lit fire or under a shelter to warm up; at warmth 0 you take cold damage. A fire never out-heals starvation: if your hunger is empty you still lose health by the fire.
- **Build more than a fire** — a lean-to **shelter** (restores warmth, blocks rain), **spike traps** (25 damage to any wolf that steps on one), a **storage chest** (raises your carry cap), **walls** (now with snap-to-grid and snap-to-wall placement, flat or upright), and the **signal fire** (night 3 only — light it to win).
- **Buildings wear out** — walls and traps lose durability when a wolf chews or steps on them. Repair with 1 wood (+30 durability) or demolish for a half refund.
- **Smarter wolves** — packs of 1, 2, then 3; they circle the firelight and will not cross it unless desperate, path around trees and buildings, chew through walls that block them, and telegraph every attack: crouch, red-flaring eyes, a red ring — then lunge.
- **Hand-painted woodland look** — layered tree canopies, moss and fallen leaves, tree shadows, an animated pond, smoke and rising embers, rain streaks and splashes, falling snow, moonlight, and firelight pools that flicker against the dark.
- **Redesigned HUD** — health / hunger / warmth bars with drawn icons, a day/night dial with the weather, night 1/2/3 progression, an inventory hotbar with costs, contextual prompts ("E — gather wood", "E — feed fire"), and a clear objective line.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrows | Walk |
| E | Gather / feed fire / repair (contextual) |
| Q | Eat a berry (+20 hunger) |
| Space | Swing your stick (drives a wolf back) |
| 1–6 | Select building: fire · wall · shelter · trap · chest · signal |
| B | Cycle building |
| R | Rotate wall (flat ↔ upright) |
| X | Demolish the building under the cursor (half refund) |
| Click | Build the selected building / gather |
| P / M | Pause / mute |

Build only near the player (140 px). A ghost preview follows the mouse — green means it fits, red means it does not. The signal fire unlocks on night 3 and only one can be built; it must be lit when dawn breaks after night 3, or the night simply continues into day 4.

## Run it

```sh
python3 -m http.server --directory game 8000
```

Then open http://localhost:8000 in desktop Chrome. No install, no network.

---

Entered on [make.fun](https://make.fun/?ref=269x11k3&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards

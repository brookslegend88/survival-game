// Emberwood tuning: every number the game balances on lives here, so a
// single file answers "how fast", "how much" and "how long" for the rest.
const EMBERWOOD_CONFIG = {
  worldWidth: 1280,
  worldHeight: 720,

  // One full day is 150 seconds: 90 day, 15 dusk, 30 night, 15 dawn.
  dayLengthSec: 150,
  dayFrac: 0.60,
  duskFrac: 0.10,
  nightFrac: 0.20,
  dawnFrac: 0.10,
  winNights: 3, // survive three nights and the game is won

  playerSpeed: 185, // px per second
  playerRadius: 14,

  hungerDrainPerSec: 0.45, // a full belly lasts about three and a half minutes
  berryHunger: 26, // hunger restored by eating one berry
  healthRegenPerSec: 1.2, // only while hunger is above 50
  starveDrainPerSec: 2.0, // health lost per second on an empty stomach

  wolfSpeed: 168, // a touch slower than the player, so it can be outrun
  wolfBite: 10,
  wolfBiteCooldownSec: 1.5,
  wolfFireRadius: 150, // the wolf will not come closer to a lit campfire
  swingRange: 64, // the stick swing that drives the wolf back
  swingCooldownSec: 1.5,
  swingPush: 130, // px the wolf is shoved by a swing

  fireFuelSec: 60, // one wood keeps the campfire lit this long
  fireWarmRadius: 120, // standing this close to a lit fire heals
  fireWarmPerSec: 2.0,

  gatherRange: 56, // how close the player must stand to work a node
  gatherCooldownSec: 0.45,

  costs: {
    campfire: { wood: 3, stone: 2 },
    wall: { wood: 4 },
  },
};

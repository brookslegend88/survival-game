// EMBERWOOD: The Long Night — tuning. Every number the game balances on
// lives here, so a single file answers "how fast", "how much" and "how long".
const EMBERWOOD_CONFIG = {
  worldWidth: 1280,
  worldHeight: 720,

  // One full day is 120 seconds: 60 day, 10 dusk, 40 night, 10 dawn.
  // Three cycles is six minutes — one complete playthrough.
  dayLengthSec: 120,
  dayFrac: 0.50,
  duskFrac: 0.0833,
  nightFrac: 0.3334,
  dawnFrac: 0.0833,
  winNights: 3, // survive three nights and light the signal fire to win

  playerSpeed: 185, // px per second
  playerRadius: 14,

  hungerDrainPerSec: 0.45, // a full belly lasts about three and a half minutes
  berryHunger: 26, // hunger restored by eating one berry
  healthRegenPerSec: 1.2, // only while hunger is above 50
  starveDrainPerSec: 2.0, // health lost per second on an empty stomach

  // Warmth: the cold is the second clock. It falls at night, faster in
  // rain, fastest in the snowstorm; a lit fire or a shelter brings it back.
  // At zero warmth the cold itself eats health.
  warmthMax: 100,
  warmthDrainNightPerSec: 1.0,
  warmthDrainRainPerSec: 0.8, // extra, on top of the night drain
  warmthDrainSnowPerSec: 2.2, // snow replaces the night drain, not adds to it
  warmthRestoreFirePerSec: 6.0,
  warmthRestoreShelterPerSec: 4.0,
  coldDrainPerSec: 2.5, // health lost per second at zero warmth

  // The night's wolves: one, then two in the rain, then three in the snow.
  wolvesPerNight: [1, 2, 3],
  wolfSpeed: 168, // a touch slower than the player, so it can be outrun
  wolfSpeedNight3: 182, // the last night's wolves are desperate and faster
  wolfHp: 40,
  wolfBite: 10,
  wolfBiteCooldownSec: 1.5,
  wolfFireRadius: 150, // the wolf will not come closer to a lit campfire
  wolfFireRadiusNight3: 60, // desperate wolves press almost to the fire
  swingRange: 64, // the stick swing that drives the wolf back
  swingCooldownSec: 1.5,
  swingPush: 130, // px the wolf is shoved by a swing
  swingDamage: 10,
  telegraphSec: 0.7, // the crouch-and-glare before a lunge
  lungeSpeed: 340,
  wolfChewDamage: 12, // damage a wolf does to a wall it is chewing
  wolfChewCooldownSec: 1.0,

  fireFuelSec: 60, // one wood keeps the campfire lit this long
  fireFuelRainMult: 1.6, // rain drinks the fire faster
  fireFuelSnowMult: 1.3,
  fireWarmRadius: 120, // standing this close to a lit fire warms and heals
  fireWarmPerSec: 2.0, // health restored by firelight — only while fed

  gatherRange: 56, // how close the player must stand to work a node
  gatherCooldownSec: 0.45,
  buildRange: 140, // a building must go up this close to the player
  wallSnap: 34, // walls snap to this grid so they tile neatly

  // Pockets are limited; a chest is how you carry more.
  carryCap: { wood: 15, stone: 10, berry: 10 },
  chestBonus: { wood: 10, stone: 6, berry: 6 },

  costs: {
    campfire: { wood: 3, stone: 2 },
    wall: { wood: 4 },
    shelter: { wood: 6 },
    trap: { wood: 3, stone: 1 },
    chest: { wood: 5, stone: 2 },
    signal: { wood: 8, stone: 4 },
  },
  // What a demolition gives back: half the cost, rounded down.
  demolishRefund: 0.5,
  repairWood: 1, // one wood restores this much durability
  repairAmount: 30,

  // How much punishment a building takes before it breaks.
  durability: {
    wall: 60,
    shelter: 80,
    trap: 40,
    chest: 50,
    signal: 100,
  },
  trapDamage: 25, // what a spike trap does to a wolf that steps on it
};

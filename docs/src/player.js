// Emberwood survivor: where the player stands, how hungry, hurt and cold
// they are, and what they carry. Movement is keyboard (or the on-screen
// arrows in spirit: the same keys), the body slides around obstacles, and
// hunger is the slow clock the player is always racing. Warmth is the
// second clock: it falls at night, faster in rain and snow, and a lit fire
// or a shelter brings it back. At zero warmth the cold eats health.
function makePlayer() {
  return {
    x: 640, y: 560, facing: -Math.PI / 2, moving: false,
    hp: 100, hunger: 100, warmth: 100,
    inv: { wood: 0, stone: 0, berry: 0 },
    swingCd: 0, gatherCd: 0, hurtFlash: 0, swingAnim: 0,
    steps: 0, gathered: 0, built: 0,
  };
}

function carryCap(player, world) {
  const cfg = EMBERWOOD_CONFIG;
  const chests = world.chests.length;
  return {
    wood: cfg.carryCap.wood + chests * cfg.chestBonus.wood,
    stone: cfg.carryCap.stone + chests * cfg.chestBonus.stone,
    berry: cfg.carryCap.berry + chests * cfg.chestBonus.berry,
  };
}

function playerUpdate(player, input, world, clock, dt, sound) {
  const cfg = EMBERWOOD_CONFIG;
  let dx = 0, dy = 0;
  if (input.keys['arrowup'] || input.keys['w']) dy -= 1;
  if (input.keys['arrowdown'] || input.keys['s']) dy += 1;
  if (input.keys['arrowleft'] || input.keys['a']) dx -= 1;
  if (input.keys['arrowright'] || input.keys['d']) dx += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    dx /= len; dy /= len;
    player.facing = Math.atan2(dy, dx);
    const speed = cfg.playerSpeed * dt;
    worldMove(world, player, dx * speed, dy * speed, cfg.playerRadius);
    player.steps += speed;
  }

  // Hunger always falls; an empty belly eats health instead.
  player.hunger = Math.max(0, player.hunger - cfg.hungerDrainPerSec * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - cfg.starveDrainPerSec * dt);
  } else if (player.hunger > 50 && player.hp < 100) {
    player.hp = Math.min(100, player.hp + cfg.healthRegenPerSec * dt);
  }

  // Warmth: cold falls at night, rain and snow make it worse, a lit fire
  // or a shelter brings it back. A shelter also keeps the rain off.
  const phase = clockPhase(clock);
  const weather = clockWeather(clock);
  const underShelter = world.shelters.some((s) => {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    return Math.hypot(cx - player.x, cy - player.y) < 70;
  });
  const nearFire = world.fires.some((f) => f.fuel > 0
    && Math.hypot(f.x - player.x, f.y - player.y) < cfg.fireWarmRadius);
  const nearSignal = world.signalFires.some((f) => f.fuel > 0
    && Math.hypot(f.x - player.x, f.y - player.y) < cfg.fireWarmRadius + 40);
  let warm = 0;
  if (phase === 'night' || phase === 'dusk') {
    if (weather === 'snow') warm -= cfg.warmthDrainSnowPerSec;
    else {
      warm -= cfg.warmthDrainNightPerSec;
      if (weather === 'rain' && !underShelter) warm -= cfg.warmthDrainRainPerSec;
    }
  } else if (weather === 'snow') {
    warm -= cfg.warmthDrainSnowPerSec * 0.4; // a snowy dawn is still cold
  }
  if (nearFire || nearSignal) warm += cfg.warmthRestoreFirePerSec;
  if (underShelter) warm += cfg.warmthRestoreShelterPerSec;
  player.warmth = Math.max(0, Math.min(cfg.warmthMax, player.warmth + warm * dt));
  if (player.warmth <= 0) {
    player.hp = Math.max(0, player.hp - cfg.coldDrainPerSec * dt);
  }

  if (player.swingCd > 0) player.swingCd -= dt;
  if (player.swingAnim > 0) player.swingAnim -= dt;
  if (player.gatherCd > 0) player.gatherCd -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

function playerEat(player, sound) {
  if (player.inv.berry <= 0) return false;
  player.inv.berry -= 1;
  player.hunger = Math.min(100, player.hunger + EMBERWOOD_CONFIG.berryHunger);
  soundEat(sound);
  return true;
}

function playerHurt(player, amount, sound) {
  player.hp = Math.max(0, player.hp - amount);
  player.hurtFlash = 0.5;
  soundHurt(sound);
}

// Emberwood survivor: where the player stands, how hungry and hurt they
// are, and what they carry. Movement is keyboard (or the on-screen arrows in
// spirit: the same keys), the body slides around obstacles, and hunger is the
// slow clock the player is always racing.
function makePlayer() {
  return {
    x: 640, y: 560, facing: -Math.PI / 2, moving: false,
    hp: 100, hunger: 100,
    inv: { wood: 0, stone: 0, berry: 0 },
    swingCd: 0, gatherCd: 0, hurtFlash: 0,
    steps: 0, gathered: 0, built: 0,
  };
}

function playerUpdate(player, input, world, dt, sound) {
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

  if (player.swingCd > 0) player.swingCd -= dt;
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

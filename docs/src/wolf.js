// Emberwood wolf: the threat. By day it keeps to the treeline and watches.
// At dusk it comes out, and at night it hunts the player — unless a lit
// campfire holds it off, or a swung stick sends it running. It is slower
// than the player on purpose: the danger is being cornered or careless, not
// being outrun.
function makeWolf() {
  return {
    x: 90, y: 90, facing: 0,
    state: 'lurk', // lurk | hunt | flee | retreat
    biteCd: 0, fear: 0, growlCd: 4, visible: true,
  };
}

function wolfUpdate(wolf, player, world, clock, dt, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const phase = clockPhase(clock);
  const night = phase === 'night' || phase === 'dusk';

  if (wolf.biteCd > 0) wolf.biteCd -= dt;
  if (wolf.fear > 0) wolf.fear -= dt;
  if (wolf.growlCd > 0) wolf.growlCd -= dt;

  // Dawn sends the wolf home; day keeps it at the treeline.
  if (!night) {
    if (wolf.state !== 'lurk') {
      wolf.state = 'retreat';
    }
    const tx = 90, ty = 90;
    const d = Math.hypot(tx - wolf.x, ty - wolf.y);
    if (d > 12) {
      const sp = cfg.wolfSpeed * 0.8 * dt;
      wolf.x += ((tx - wolf.x) / d) * sp;
      wolf.y += ((ty - wolf.y) / d) * sp;
      wolf.facing = Math.atan2(ty - wolf.y, tx - wolf.x);
    } else {
      wolf.state = 'lurk';
    }
    return;
  }

  // Night: pick the nearest lit fire and keep out of its light.
  let fire = null, fireDist = Infinity;
  for (const f of world.fires) {
    if (f.fuel <= 0) continue;
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d < fireDist) { fireDist = d; fire = f; }
  }
  const playerNearFire = fire && fireDist < cfg.wolfFireRadius + 60;

  if (wolf.fear > 0) {
    wolf.state = 'flee';
    const d = Math.hypot(player.x - wolf.x, player.y - wolf.y) || 1;
    const sp = cfg.wolfSpeed * 1.15 * dt;
    worldMove(world, wolf, ((wolf.x - player.x) / d) * sp, ((wolf.y - player.y) / d) * sp, 14);
    wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    return;
  }

  if (playerNearFire) {
    // Circle the firelight, looking for an opening, never stepping in.
    wolf.state = 'hunt';
    const ang = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.5;
    const want = cfg.wolfFireRadius + 25;
    const tx = fire.x + Math.cos(ang) * want;
    const ty = fire.y + Math.sin(ang) * want;
    const d = Math.hypot(tx - wolf.x, ty - wolf.y);
    if (d > 4) {
      const sp = Math.min(d, cfg.wolfSpeed * 0.7 * dt);
      worldMove(world, wolf, ((tx - wolf.x) / d) * sp, ((ty - wolf.y) / d) * sp, 14);
    }
    wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    if (wolf.growlCd <= 0) { soundGrowl(sound); wolf.growlCd = 7; }
    return;
  }

  // Open hunt: close on the player and bite when close.
  wolf.state = 'hunt';
  const d = Math.hypot(player.x - wolf.x, player.y - wolf.y) || 1;
  const sp = cfg.wolfSpeed * dt;
  worldMove(world, wolf, ((player.x - wolf.x) / d) * sp, ((player.y - wolf.y) / d) * sp, 14);
  wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
  if (d < 30 && wolf.biteCd <= 0) {
    wolf.biteCd = cfg.wolfBiteCooldownSec;
    playerHurt(player, cfg.wolfBite, sound);
  }
  if (d < 260 && wolf.growlCd <= 0) { soundGrowl(sound); wolf.growlCd = 8; }
}

// The stick swing: a short arc in front of the player that shoves the wolf
// back and scares it off for a couple of seconds.
function wolfSwing(wolf, player, sound) {
  const cfg = EMBERWOOD_CONFIG;
  if (player.swingCd > 0) return false;
  player.swingCd = cfg.swingCooldownSec;
  soundSwing(sound);
  const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
  if (d < cfg.swingRange + 30) {
    const ux = (wolf.x - player.x) / (d || 1);
    const uy = (wolf.y - player.y) / (d || 1);
    wolf.x += ux * cfg.swingPush;
    wolf.y += uy * cfg.swingPush;
    wolf.fear = 2.0;
    return true;
  }
  return false;
}

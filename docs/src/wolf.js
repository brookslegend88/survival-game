// Emberwood wolves: the threat. By day they keep to the treeline and
// watch. At dusk they come out, and at night they hunt the player — unless
// a lit campfire holds them off, a spike trap bites back, or a swung stick
// sends them running. They are slower than the player on purpose: the
// danger is being cornered or careless, not being outrun. Each night adds
// one more wolf, and the last night's wolves are desperate: the fire alone
// will not hold them.
//
// A wolf's states: lurk | stalk | windup | lunge | hunt | flee | retreat.
// Windup is the attack telegraph: the wolf crouches and its eyes flare for
// a beat before it lunges, so the player can see the hit coming and dodge.
function makeWolf(x, y) {
  return {
    x: x === undefined ? 90 : x, y: y === undefined ? 90 : y, facing: 0,
    state: 'lurk', // lurk | stalk | windup | lunge | hunt | flee | retreat
    biteCd: 0, fear: 0, growlCd: 4, hp: EMBERWOOD_CONFIG.wolfHp,
    maxHp: EMBERWOOD_CONFIG.wolfHp,
    windup: 0, lungeX: 0, lungeY: 0, lungeT: 0,
    chewCd: 0, stalkT: 0, visible: true,
  };
}

// How many wolves the current night sends. Called at dusk; the pack grows
// as the nights go on and never shrinks again until dawn.
function wolvesForNight(night) {
  const per = EMBERWOOD_CONFIG.wolvesPerNight;
  return per[Math.min(night - 1, per.length - 1)];
}

function spawnWolves(wolves, night) {
  const want = wolvesForNight(night);
  const spots = [[90, 90], [1190, 90], [90, 630], [1190, 630], [640, 80]];
  while (wolves.length < want) {
    const s = spots[wolves.length % spots.length];
    wolves.push(makeWolf(s[0], s[1]));
  }
}

function wolfPackUpdate(wolves, player, world, clock, dt, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const phase = clockPhase(clock);
  const night = phase === 'night' || phase === 'dusk';
  const nightNo = clockNightNumber(clock);
  const speed = nightNo >= 3 ? cfg.wolfSpeedNight3 : cfg.wolfSpeed;
  const fireRadius = nightNo >= 3 ? cfg.wolfFireRadiusNight3 : cfg.wolfFireRadius;

  for (let i = wolves.length - 1; i >= 0; i--) {
    const wolf = wolves[i];
    if (wolf.hp <= 0) {
      // A slain wolf is gone for the night; its body is never shown.
      wolves.splice(i, 1);
      continue;
    }
    wolfUpdateOne(wolf, player, world, clock, dt, sound, night, speed, fireRadius);
    // Spike traps: a wolf that steps on one is hurt and scared off.
    for (let j = world.traps.length - 1; j >= 0; j--) {
      const t = world.traps[j];
      if (Math.hypot(t.x - wolf.x, t.y - wolf.y) < t.r + 10) {
        wolf.hp -= cfg.trapDamage;
        wolf.fear = 2.5;
        wolf.state = 'flee';
        t.hp -= cfg.durability.trap / 2;
        soundTrap(sound);
        if (t.hp <= 0) world.traps.splice(j, 1);
        break;
      }
    }
  }
}

function wolfUpdateOne(wolf, player, world, clock, dt, sound, night, speed, fireRadius) {
  const cfg = EMBERWOOD_CONFIG;
  if (wolf.biteCd > 0) wolf.biteCd -= dt;
  if (wolf.fear > 0) wolf.fear -= dt;
  if (wolf.growlCd > 0) wolf.growlCd -= dt;
  if (wolf.chewCd > 0) wolf.chewCd -= dt;

  // Dawn sends the wolf home; day keeps it at the treeline.
  if (!night) {
    if (wolf.state !== 'lurk') wolf.state = 'retreat';
    const tx = 90, ty = 90;
    const d = Math.hypot(tx - wolf.x, ty - wolf.y);
    if (d > 12) {
      const sp = speed * 0.8 * dt;
      worldMove(world, wolf, ((tx - wolf.x) / d) * sp, ((ty - wolf.y) / d) * sp, 14);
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
  for (const f of world.signalFires) {
    if (f.fuel <= 0) continue;
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d < fireDist) { fireDist = d; fire = f; }
  }
  const playerNearFire = fire && fireDist < fireRadius + 60;

  if (wolf.fear > 0) {
    wolf.state = 'flee';
    const d = Math.hypot(player.x - wolf.x, player.y - wolf.y) || 1;
    const sp = speed * 1.15 * dt;
    worldMove(world, wolf, ((wolf.x - player.x) / d) * sp, ((wolf.y - player.y) / d) * sp, 14);
    wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    return;
  }

  // The telegraph: crouched, eyes flaring, then a lunge.
  if (wolf.state === 'windup') {
    wolf.windup -= dt;
    wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    if (wolf.windup <= 0) {
      wolf.state = 'lunge';
      wolf.lungeX = player.x; wolf.lungeY = player.y; wolf.lungeT = 0.45;
    }
    return;
  }
  if (wolf.state === 'lunge') {
    wolf.lungeT -= dt;
    const d = Math.hypot(wolf.lungeX - wolf.x, wolf.lungeY - wolf.y) || 1;
    const sp = cfg.lungeSpeed * dt;
    worldMove(world, wolf, ((wolf.lungeX - wolf.x) / d) * sp, ((wolf.lungeY - wolf.y) / d) * sp, 14);
    wolf.facing = Math.atan2(wolf.lungeY - wolf.y, wolf.lungeX - wolf.x);
    const pd = Math.hypot(player.x - wolf.x, player.y - wolf.y);
    if (pd < 30 && wolf.biteCd <= 0) {
      wolf.biteCd = cfg.wolfBiteCooldownSec;
      playerHurt(player, cfg.wolfBite, sound);
      wolf.state = 'hunt';
    } else if (wolf.lungeT <= 0) {
      wolf.state = 'hunt';
    }
    return;
  }

  if (playerNearFire) {
    // Circle the firelight, looking for an opening, never stepping in.
    wolf.state = 'stalk';
    const ang = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.5;
    const want = fireRadius + 25;
    const tx = fire.x + Math.cos(ang) * want;
    const ty = fire.y + Math.sin(ang) * want;
    const d = Math.hypot(tx - wolf.x, ty - wolf.y);
    if (d > 4) {
      const sp = Math.min(d, speed * 0.7 * dt);
      worldMove(world, wolf, ((tx - wolf.x) / d) * sp, ((ty - wolf.y) / d) * sp, 14);
    }
    wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    if (wolf.growlCd <= 0) { soundGrowl(sound); wolf.growlCd = 7; }
    return;
  }

  // Open hunt: close on the player. Near the player it stalks low, then
  // telegraphs the lunge instead of biting at once.
  const d = Math.hypot(player.x - wolf.x, player.y - wolf.y) || 1;
  if (d < 90 && wolf.biteCd <= 0) {
    wolf.state = 'windup';
    wolf.windup = cfg.telegraphSec;
    return;
  }
  wolf.state = 'hunt';
  const sp = speed * dt;
  const ox = wolf.x, oy = wolf.y;
  worldMove(world, wolf, ((player.x - wolf.x) / d) * sp, ((player.y - wolf.y) / d) * sp, 14);
  wolf.facing = Math.atan2(player.y - wolf.y, player.x - wolf.x);
  // A wall between the wolf and its prey gets chewed through.
  const moved = Math.hypot(wolf.x - ox, wolf.y - oy);
  if (moved < sp * 0.4 && wolf.chewCd <= 0) {
    for (const w of world.walls) {
      const cx = Math.max(w.x, Math.min(wolf.x, w.x + w.w));
      const cy = Math.max(w.y, Math.min(wolf.y, w.y + w.h));
      if (Math.hypot(cx - wolf.x, cy - wolf.y) < 42) {
        w.hp -= cfg.wolfChewDamage;
        wolf.chewCd = cfg.wolfChewCooldownSec;
        soundChop(sound);
        if (w.hp <= 0) world.walls.splice(world.walls.indexOf(w), 1);
        break;
      }
    }
  }
  if (d < 260 && wolf.growlCd <= 0) { soundGrowl(sound); wolf.growlCd = 8; }
}

// The stick swing: a short arc in front of the player that shoves the
// nearest wolf back, hurts it a little, and scares it off.
function wolfSwing(wolves, player, sound) {
  const cfg = EMBERWOOD_CONFIG;
  if (player.swingCd > 0) return false;
  player.swingCd = cfg.swingCooldownSec;
  player.swingAnim = 0.35;
  soundSwing(sound);
  let hit = false;
  for (const wolf of wolves) {
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d < cfg.swingRange + 30) {
      const ux = (wolf.x - player.x) / (d || 1);
      const uy = (wolf.y - player.y) / (d || 1);
      wolf.x += ux * cfg.swingPush;
      wolf.y += uy * cfg.swingPush;
      wolf.hp -= cfg.swingDamage;
      wolf.fear = 2.0;
      wolf.state = 'flee';
      hit = true;
    }
  }
  return hit;
}

// Emberwood gathering and building: what the hands do. A node gives up its
// yield one piece at a time and is spent; berries grow back at dawn. A
// campfire costs wood and stone and must be fed; a wall costs wood and
// stands between the player and the wolf. A shelter keeps the rain off and
// the cold out, a spike trap bites the wolf back, a chest lets the player
// carry more, and the signal fire is how the long night ends.
function nearestNode(world, x, y) {
  let best = null, bestD = Infinity;
  for (const n of world.nodes) {
    if (n.yields <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return { node: best, dist: bestD };
}

function gatherAt(player, world, sound) {
  const cfg = EMBERWOOD_CONFIG;
  if (player.gatherCd > 0) return null;
  const { node, dist } = nearestNode(world, player.x, player.y);
  if (!node || dist > cfg.gatherRange + node.r) return null;
  const cap = carryCap(player, world);
  const kind = node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : 'berry';
  if (player.inv[kind] >= cap[kind]) return { full: true, kind };
  player.gatherCd = cfg.gatherCooldownSec;
  node.yields -= 1;
  player.gathered += 1;
  if (node.kind === 'tree') { player.inv.wood += 1; soundChop(sound); return { got: 'wood', node }; }
  if (node.kind === 'rock') { player.inv.stone += 1; soundChop(sound); return { got: 'stone', node }; }
  player.inv.berry += 1; soundGather(sound); return { got: 'berry', node };
}

// Dawn brings the berries back.
function regrowAtDawn(world) {
  for (const n of world.nodes) {
    if (n.kind === 'bush') n.yields = n.maxYields;
  }
}

function canAfford(player, cost) {
  return Object.keys(cost).every((k) => player.inv[k] >= cost[k]);
}

function payCost(player, cost) {
  for (const k of Object.keys(cost)) player.inv[k] -= cost[k];
}

function inBuildRange(player, x, y) {
  return Math.hypot(player.x - x, player.y - y) <= EMBERWOOD_CONFIG.buildRange;
}

function buildCampfire(player, world, x, y, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.campfire;
  if (!inBuildRange(player, x, y)) return { ok: false, why: 'too far away — build closer to you' };
  if (!canAfford(player, cost)) return { ok: false, why: 'need 3 wood and 2 stone' };
  if (worldBlockedAt(world, x, y, 26)) return { ok: false, why: 'no room here' };
  if (world.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 90)) {
    return { ok: false, why: 'too close to another fire' };
  }
  payCost(player, cost);
  world.fires.push({ x, y, fuel: cfg.fireFuelSec });
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

function buildWall(player, world, x, y, sound, vert) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.wall;
  const s = snapWallPos(world, x, y, vert);
  const cx = s.x, cy = s.y;
  if (!inBuildRange(player, cx, cy)) return { ok: false, why: 'too far away — build closer to you' };
  if (!canAfford(player, cost)) return { ok: false, why: 'need 4 wood' };
  // vert=true: 90° upright (18 wide, 68 tall); vert=false: 180° flat (68 wide, 18 tall).
  const w = vert
    ? { x: cx - 9, y: cy - 34, w: 18, h: 68, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' }
    : { x: cx - 34, y: cy - 9, w: 68, h: 18, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' };
  const W = cfg.worldWidth, H = cfg.worldHeight;
  if (w.x < 10 || w.y < 10 || w.x + w.w > W - 10 || w.y + w.h > H - 10) {
    return { ok: false, why: 'too close to the edge' };
  }
  if (worldBlockedAt(world, cx, cy, 34)) return { ok: false, why: 'no room here' };
  payCost(player, cost);
  world.walls.push(w);
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

function buildShelter(player, world, x, y, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.shelter;
  if (!inBuildRange(player, x, y)) return { ok: false, why: 'too far away — build closer to you' };
  if (!canAfford(player, cost)) return { ok: false, why: 'need 6 wood' };
  if (worldBlockedAt(world, x, y, 40)) return { ok: false, why: 'no room here' };
  payCost(player, cost);
  world.shelters.push({ x: x - 36, y: y - 26, w: 72, h: 52, hp: cfg.durability.shelter, maxHp: cfg.durability.shelter, kind: 'shelter' });
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

function buildTrap(player, world, x, y, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.trap;
  if (!inBuildRange(player, x, y)) return { ok: false, why: 'too far away — build closer to you' };
  if (!canAfford(player, cost)) return { ok: false, why: 'need 3 wood and 1 stone' };
  if (worldBlockedAt(world, x, y, 22)) return { ok: false, why: 'no room here' };
  payCost(player, cost);
  world.traps.push({ x, y, r: 22, hp: cfg.durability.trap, maxHp: cfg.durability.trap, kind: 'trap' });
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

function buildChest(player, world, x, y, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.chest;
  if (!inBuildRange(player, x, y)) return { ok: false, why: 'too far away — build closer to you' };
  if (!canAfford(player, cost)) return { ok: false, why: 'need 5 wood and 2 stone' };
  if (worldBlockedAt(world, x, y, 30)) return { ok: false, why: 'no room here' };
  payCost(player, cost);
  world.chests.push({ x: x - 18, y: y - 13, w: 36, h: 26, hp: cfg.durability.chest, maxHp: cfg.durability.chest, kind: 'chest' });
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

function buildSignalFire(player, world, x, y, sound, nightNo) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.signal;
  if (nightNo < 3) return { ok: false, why: 'the signal fire is for the last night — wait for night 3' };
  if (world.signalFires.length > 0) return { ok: false, why: 'the signal fire is already standing' };
  if (!inBuildRange(player, x, y)) return { ok: false, why: 'too far away — build closer to you' };
  if (!canAfford(player, cost)) return { ok: false, why: 'need 8 wood and 4 stone' };
  if (worldBlockedAt(world, x, y, 34)) return { ok: false, why: 'no room here' };
  payCost(player, cost);
  world.signalFires.push({ x, y, fuel: cfg.fireFuelSec * 2, hp: cfg.durability.signal, maxHp: cfg.durability.signal, kind: 'signal' });
  player.built += 1;
  soundSignal(sound);
  return { ok: true };
}

// One shape for every build, so the ghost preview and the real build agree.
function buildAt(player, world, mode, x, y, sound, nightNo, vert) {
  if (mode === 'campfire') return buildCampfire(player, world, x, y, sound);
  if (mode === 'wall') return buildWall(player, world, x, y, sound, vert);
  if (mode === 'shelter') return buildShelter(player, world, x, y, sound);
  if (mode === 'trap') return buildTrap(player, world, x, y, sound);
  if (mode === 'chest') return buildChest(player, world, x, y, sound);
  if (mode === 'signal') return buildSignalFire(player, world, x, y, sound, nightNo);
  return { ok: false, why: 'nothing selected' };
}

// Where the ghost preview sits, and whether it is legal: the same checks
// the real build runs, minus the payment.
function previewBuild(player, world, mode, x, y, nightNo, vert) {
  const cfg = EMBERWOOD_CONFIG;
  let px = x, py = y;
  if (mode === 'wall') {
    const s = snapWallPos(world, x, y, vert);
    px = s.x; py = s.y;
  }
  const rect = buildRect(mode, px, py, vert);
  if (!inBuildRange(player, px, py)) return { ok: false, why: 'too far', rect };
  const cost = cfg.costs[mode === 'signal' ? 'signal' : mode];
  if (cost && !canAfford(player, cost)) return { ok: false, why: 'cannot afford', rect };
  if (mode === 'signal' && nightNo < 3) return { ok: false, why: 'night 3 only', rect };
  if (mode === 'signal' && world.signalFires.length > 0) return { ok: false, why: 'already built', rect };
  if (mode === 'campfire' && world.fires.some((f) => Math.hypot(f.x - px, f.y - py) < 90)) {
    return { ok: false, why: 'too close to a fire', rect };
  }
  const r = mode === 'trap' ? 22 : mode === 'campfire' ? 26 : mode === 'signal' ? 34 : 30;
  if (worldBlockedAt(world, px, py, r)) return { ok: false, why: 'blocked', rect };
  if (rect && (rect.x < 10 || rect.y < 10 || rect.x + rect.w > cfg.worldWidth - 10 || rect.y + rect.h > cfg.worldHeight - 10)) {
    return { ok: false, why: 'too close to the edge', rect };
  }
  return { ok: true, why: '', rect };
}

// The footprint a building would take at a point, for the ghost preview.
function buildRect(mode, x, y, vert) {
  if (mode === 'campfire') return { x: x - 20, y: y - 20, w: 40, h: 40, round: true };
  if (mode === 'wall') return vert ? { x: x - 9, y: y - 34, w: 18, h: 68 } : { x: x - 34, y: y - 9, w: 68, h: 18 };
  if (mode === 'shelter') return { x: x - 36, y: y - 26, w: 72, h: 52 };
  if (mode === 'trap') return { x: x - 22, y: y - 22, w: 44, h: 44, round: true };
  if (mode === 'chest') return { x: x - 18, y: y - 13, w: 36, h: 26 };
  if (mode === 'signal') return { x: x - 26, y: y - 26, w: 52, h: 52, round: true };
  return null;
}

// Mend a worn building: one wood for 30 durability.
function repairAt(player, world, sound) {
  const b = buildingAt(world, player.x, player.y, 80);
  if (!b) return { ok: false, why: 'no building near you' };
  if (b.hp >= b.maxHp) return { ok: false, why: 'it is already sound' };
  if (player.inv.wood < EMBERWOOD_CONFIG.repairWood) return { ok: false, why: 'need 1 wood to repair' };
  player.inv.wood -= EMBERWOOD_CONFIG.repairWood;
  b.hp = Math.min(b.maxHp, b.hp + EMBERWOOD_CONFIG.repairAmount);
  soundRepair(sound);
  return { ok: true, building: b };
}

// Pull a building down and take half its cost back.
function demolishAt(player, world, sound) {
  const b = buildingAt(world, player.x, player.y, 80);
  if (!b) return { ok: false, why: 'no building near you' };
  const cost = EMBERWOOD_CONFIG.costs[b.kind === 'signal' ? 'signal' : b.kind];
  const refund = {};
  for (const k of Object.keys(cost)) {
    const back = Math.floor(cost[k] * EMBERWOOD_CONFIG.demolishRefund);
    if (back > 0) { player.inv[k] += back; refund[k] = back; }
  }
  const lists = { wall: world.walls, shelter: world.shelters, trap: world.traps, chest: world.chests, signal: world.signalFires };
  const list = lists[b.kind];
  if (list) list.splice(list.indexOf(b), 1);
  soundDemolish(sound);
  return { ok: true, building: b, refund };
}

// Feed a lit fire: one wood, one more minute of light and warmth.
function feedFire(player, world, sound) {
  const cfg = EMBERWOOD_CONFIG;
  let best = null, bestD = Infinity;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  for (const f of world.signalFires) {
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  if (!best || bestD > 70) return false;
  if (player.inv.wood <= 0) return false;
  player.inv.wood -= 1;
  best.fuel += cfg.fireFuelSec;
  soundChop(sound);
  return true;
}

// Fires burn down; rain and snow drink them faster. A fire at zero fuel
// is cold stone until it is fed again.
function firesUpdate(world, dt, weather) {
  const cfg = EMBERWOOD_CONFIG;
  const mult = weather === 'rain' ? cfg.fireFuelRainMult : weather === 'snow' ? cfg.fireFuelSnowMult : 1;
  for (const f of world.fires) {
    if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt * mult);
  }
  for (const f of world.signalFires) {
    if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt * mult);
  }
}

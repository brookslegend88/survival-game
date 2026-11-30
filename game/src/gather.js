// Emberwood gathering and building: what the hands do. A node gives up its
// yield one piece at a time and is spent; berries grow back at dawn. A
// campfire costs wood and stone and must be fed; a wall costs wood and
// stands between the player and the wolf.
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

function buildCampfire(player, world, x, y, sound) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.campfire;
  if (!canAfford(player, cost)) return { ok: false, why: 'need 3 wood and 2 stone' };
  if (worldBlockedAt(world, x, y, 26)) return { ok: false, why: 'no room here' };
  if (world.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 90)) {
    return { ok: false, why: 'too close to another fire' };
  }
  player.inv.wood -= cost.wood;
  player.inv.stone -= cost.stone;
  world.fires.push({ x, y, fuel: cfg.fireFuelSec });
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

function buildWall(player, world, x, y, sound, vert) {
  const cfg = EMBERWOOD_CONFIG;
  const cost = cfg.costs.wall;
  if (!canAfford(player, cost)) return { ok: false, why: 'need 4 wood' };
  // vert=true: 90° upright (18 wide, 68 tall); vert=false: 180° flat (68 wide, 18 tall).
  const w = vert
    ? { x: x - 9, y: y - 34, w: 18, h: 68 }
    : { x: x - 34, y: y - 9, w: 68, h: 18 };
  const W = cfg.worldWidth, H = cfg.worldHeight;
  if (w.x < 10 || w.y < 10 || w.x + w.w > W - 10 || w.y + w.h > H - 10) {
    return { ok: false, why: 'too close to the edge' };
  }
  if (worldBlockedAt(world, x, y, 34)) return { ok: false, why: 'no room here' };
  player.inv.wood -= cost.wood;
  world.walls.push(w);
  player.built += 1;
  soundBuild(sound);
  return { ok: true };
}

// Feed a lit fire: one wood, one more minute of light and warmth.
function feedFire(player, world, sound) {
  const cfg = EMBERWOOD_CONFIG;
  let best = null, bestD = Infinity;
  for (const f of world.fires) {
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

// Fires burn down; a fire at zero fuel is cold stone until it is fed again.
function firesUpdate(world, dt) {
  for (const f of world.fires) {
    if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt);
  }
}

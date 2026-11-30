// Emberwood world: one seeded clearing. Everything the player can touch is
// a node with a kind, a position and a yield; everything that blocks movement
// is a circle or a rectangle the walker slides around. Nothing here is random
// at run time: the same seed grows the same clearing, so a screenshot can be
// retaken exactly.
function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeWorld(seed) {
  const random = makeSeededRandom(seed);
  const W = EMBERWOOD_CONFIG.worldWidth;
  const H = EMBERWOOD_CONFIG.worldHeight;

  // The pond sits top-right and blocks walking; the clearing keeps a margin
  // around it so the player can always pass.
  const pond = { x: 1010, y: 150, rx: 130, ry: 78 };

  const farFromPond = (x, y, r) => {
    const dx = (x - pond.x) / (pond.rx + r + 30);
    const dy = (y - pond.y) / (pond.ry + r + 30);
    return dx * dx + dy * dy > 1;
  };
  const farFromSpawn = (x, y, r) => {
    const dx = x - 640, dy = y - 560;
    return Math.hypot(dx, dy) > r + 90;
  };

  const scatter = (count, minX, maxX, minY, maxY, r) => {
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard++ < 400) {
      const x = minX + random() * (maxX - minX);
      const y = minY + random() * (maxY - minY);
      if (!farFromPond(x, y, r) || !farFromSpawn(x, y, r)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < r * 2 + 24)) continue;
      spots.push({ x, y });
    }
    return spots;
  };

  const trees = scatter(11, 70, W - 70, 80, H - 70, 26).map((s, i) => ({
    kind: 'tree', id: 'tree' + i, x: s.x, y: s.y, r: 24,
    yields: 3, maxYields: 3, sway: random() * Math.PI * 2,
  }));
  const bushes = scatter(7, 70, W - 70, 80, H - 70, 20).map((s, i) => ({
    kind: 'bush', id: 'bush' + i, x: s.x, y: s.y, r: 20,
    yields: 2, maxYields: 2,
  }));
  const rocks = scatter(6, 70, W - 70, 80, H - 70, 22).map((s, i) => ({
    kind: 'rock', id: 'rock' + i, x: s.x, y: s.y, r: 22,
    yields: 3, maxYields: 3,
  }));

  // Decoration only: grass tufts, flowers and pebbles, placed once per seed.
  const decor = [];
  for (let i = 0; i < 90; i++) {
    decor.push({
      x: 20 + random() * (W - 40), y: 20 + random() * (H - 40),
      kind: random() < 0.7 ? 'tuft' : (random() < 0.5 ? 'flower' : 'pebble'),
      shade: random(),
    });
  }

  return {
    seed, pond,
    nodes: [...trees, ...bushes, ...rocks],
    decor,
    walls: [], // built walls, rectangles {x, y, w, h}
    fires: [], // built campfires {x, y, fuel}
  };
}

// A point is blocked by the pond, a node, or a built wall.
function worldBlockedAt(world, x, y, r) {
  const p = world.pond;
  const dx = (x - p.x) / (p.rx + r);
  const dy = (y - p.y) / (p.ry + r);
  if (dx * dx + dy * dy < 1) return true;
  for (const n of world.nodes) {
    if (n.yields <= 0 && n.kind !== 'tree') continue;
    if (Math.hypot(n.x - x, n.y - y) < n.r + r - 4) return true;
  }
  for (const w of world.walls) {
    const cx = Math.max(w.x, Math.min(x, w.x + w.w));
    const cy = Math.max(w.y, Math.min(y, w.y + w.h));
    if (Math.hypot(cx - x, cy - y) < r) return true;
  }
  return false;
}

// Move a circle through the world, sliding along obstacles one axis at a
// time so the walker never gets stuck on a corner.
function worldMove(world, pos, dx, dy, r) {
  const W = EMBERWOOD_CONFIG.worldWidth;
  const H = EMBERWOOD_CONFIG.worldHeight;
  let nx = Math.max(r, Math.min(W - r, pos.x + dx));
  if (!worldBlockedAt(world, nx, pos.y, r)) pos.x = nx;
  let ny = Math.max(r, Math.min(H - r, pos.y + dy));
  if (!worldBlockedAt(world, pos.x, ny, r)) pos.y = ny;
}

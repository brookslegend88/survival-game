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

  // Decoration only: grass tufts, flowers, pebbles, moss, fallen leaves
  // and dirt patches, placed once per seed.
  const decor = [];
  for (let i = 0; i < 150; i++) {
    const roll = random();
    const kind = roll < 0.45 ? 'tuft' : roll < 0.58 ? 'flower' : roll < 0.68 ? 'pebble'
      : roll < 0.80 ? 'moss' : roll < 0.92 ? 'leaf' : 'dirt';
    decor.push({
      x: 20 + random() * (W - 40), y: 20 + random() * (H - 40),
      kind,
      shade: random(),
      rot: random() * Math.PI * 2,
    });
  }

  return {
    seed, pond,
    nodes: [...trees, ...bushes, ...rocks],
    decor,
    walls: [], // built walls, rectangles {x, y, w, h, hp, maxHp, kind:'wall'}
    fires: [], // built campfires {x, y, fuel}
    shelters: [], // lean-tos {x, y, w, h, hp, maxHp, kind:'shelter'}
    traps: [], // spike traps {x, y, r, hp, maxHp, kind:'trap'}
    chests: [], // storage chests {x, y, w, h, hp, maxHp, kind:'chest'}
    signalFires: [], // signal fires {x, y, fuel, hp, maxHp, kind:'signal'}
  };
}

// A point is blocked by the pond, a node, or a built wall, shelter, chest
// or signal fire. Spike traps never block: the wolf walks straight onto one.
function worldBlockedAt(world, x, y, r) {
  const p = world.pond;
  const dx = (x - p.x) / (p.rx + r);
  const dy = (y - p.y) / (p.ry + r);
  if (dx * dx + dy * dy < 1) return true;
  for (const n of world.nodes) {
    if (n.yields <= 0 && n.kind !== 'tree') continue;
    if (Math.hypot(n.x - x, n.y - y) < n.r + r - 4) return true;
  }
  const rectBlocked = (w) => {
    const cx = Math.max(w.x, Math.min(x, w.x + w.w));
    const cy = Math.max(w.y, Math.min(y, w.y + w.h));
    return Math.hypot(cx - x, cy - y) < r;
  };
  for (const w of world.walls) if (rectBlocked(w)) return true;
  for (const s of world.shelters) if (rectBlocked(s)) return true;
  for (const c of world.chests) if (rectBlocked(c)) return true;
  for (const f of world.signalFires) {
    if (Math.hypot(f.x - x, f.y - y) < 22 + r) return true;
  }
  return false;
}

// The building nearest a point, for repair, demolition and prompts.
// Fires are not buildings and are never returned here.
function buildingAt(world, x, y, maxDist) {
  let best = null, bestD = maxDist || 70;
  const consider = (b, bx, by) => {
    const d = Math.hypot(bx - x, by - y);
    if (d < bestD) { bestD = d; best = b; }
  };
  for (const w of world.walls) consider(w, w.x + w.w / 2, w.y + w.h / 2);
  for (const s of world.shelters) consider(s, s.x + s.w / 2, s.y + s.h / 2);
  for (const t of world.traps) consider(t, t.x, t.y);
  for (const c of world.chests) consider(c, c.x + c.w / 2, c.y + c.h / 2);
  for (const f of world.signalFires) consider(f, f.x, f.y);
  return best;
}

// Walls snap to a 34px grid so a row of them tiles neatly, and to the end
// of a wall already standing, so a fence grows straight.
function snapWallPos(world, x, y, vert) {
  const g = EMBERWOOD_CONFIG.wallSnap;
  let sx = Math.round(x / g) * g;
  let sy = Math.round(y / g) * g;
  for (const w of world.walls) {
    const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
    const wVert = w.h > w.w;
    if (wVert !== vert) continue;
    // The wall's two ends along its long axis; a new wall continues the
    // fence when its centre lands one full wall-length past an end.
    const ends = vert
      ? [[cx, cy - 68], [cx, cy + 68]]
      : [[cx - 68, cy], [cx + 68, cy]];
    const near = vert
      ? [[cx, cy - 34], [cx, cy + 34]]
      : [[cx - 34, cy], [cx + 34, cy]];
    for (let i = 0; i < 2; i++) {
      if (Math.hypot(near[i][0] - sx, near[i][1] - sy) < 26) {
        sx = ends[i][0]; sy = ends[i][1];
        return { x: sx, y: sy };
      }
    }
  }
  return { x: sx, y: sy };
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

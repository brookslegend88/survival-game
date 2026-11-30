// Emberwood rendering: every picture in the game is drawn here, from code —
// no image files, no fonts from the network, just canvas paths. The world is
// one fixed 1280x720 clearing, so every screenshot shows the whole of it.
// The look is hand-painted woodland: layered foliage, moss and fallen
// leaves, tree shadows, animated water, volumetric-looking firelight with
// smoke and embers, rain and snow, and cinematic night lighting.
const renderState = {
  particles: [], // embers and smoke, {x, y, vx, vy, life, max, kind, size}
  floats: [], // "+1 wood" notes, {x, y, text, life}
  stars: null, // fixed star positions, made once per seed
  rain: [], // rain streaks {x, y, len, speed}
  snow: [], // snowflakes {x, y, r, sway, speed, ph}
  splashes: [], // rain splash rings {x, y, life}
};

function renderInit(seed) {
  const random = makeSeededRandom(seed + 77);
  renderState.stars = [];
  for (let i = 0; i < 110; i++) {
    renderState.stars.push({
      x: random() * 1280, y: random() * 420,
      r: 0.6 + random() * 1.4, tw: random() * Math.PI * 2,
    });
  }
  renderState.particles = [];
  renderState.floats = [];
  renderState.rain = [];
  renderState.snow = [];
  renderState.splashes = [];
}

function spawnFloat(x, y, text) {
  renderState.floats.push({ x, y, text, life: 1.4 });
}

function render(ctx, game, dt) {
  const { world, player, wolves, clock } = game;
  const cfg = EMBERWOOD_CONFIG;
  const W = cfg.worldWidth, H = cfg.worldHeight;
  const t = clock.t;
  const light = clockLight(clock);
  const phase = clockPhase(clock);
  const weather = clockWeather(clock);

  drawTerrain(ctx, world, t, weather);
  drawNodes(ctx, world, t);
  drawBuildings(ctx, world, t);
  drawBuildPreview(ctx, game);
  drawFires(ctx, world, t, dt, weather);
  drawWolves(ctx, wolves, light, t);
  drawPlayer(ctx, player, t);
  drawFloats(ctx, dt);
  drawWeather(ctx, game, dt, weather);
  drawNight(ctx, clock, light, t, world, dt, weather);
  drawVignette(ctx, W, H);
}

function drawTerrain(ctx, world, t, weather) {
  const W = EMBERWOOD_CONFIG.worldWidth, H = EMBERWOOD_CONFIG.worldHeight;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (weather === 'snow') {
    // Snow has settled: the grass is pale under a white dusting.
    g.addColorStop(0, '#a8b89a');
    g.addColorStop(0.55, '#9fb092');
    g.addColorStop(1, '#8ba07e');
  } else if (weather === 'rain') {
    // Wet ground: darker, cooler, the rain has soaked in.
    g.addColorStop(0, '#6a8a4e');
    g.addColorStop(0.55, '#5d7f45');
    g.addColorStop(1, '#4e7038');
  } else {
    g.addColorStop(0, '#7da65c');
    g.addColorStop(0.55, '#6f9a52');
    g.addColorStop(1, '#5d8a48');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Ground detail, painted once per seed: moss, fallen leaves, dirt,
  // grass tufts, flowers and pebbles.
  for (const d of world.decor) {
    if (d.kind === 'tuft') {
      ctx.strokeStyle = d.shade < 0.5 ? 'rgba(46, 90, 38, 0.55)' : 'rgba(140, 170, 90, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x - 4, d.y);
      ctx.lineTo(d.x - 2, d.y - 7);
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + 1, d.y - 8);
      ctx.moveTo(d.x + 4, d.y);
      ctx.lineTo(d.x + 3, d.y - 6);
      ctx.stroke();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = d.shade < 0.5 ? '#e8e4f2' : '#f2d06b';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'moss') {
      ctx.fillStyle = d.shade < 0.5 ? 'rgba(52, 96, 44, 0.5)' : 'rgba(74, 120, 58, 0.45)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 14 + d.shade * 12, 7 + d.shade * 5, d.rot, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'leaf') {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.shade < 0.33 ? '#c98a3d' : d.shade < 0.66 ? '#b06a2e' : '#d9a44a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (d.kind === 'dirt') {
      ctx.fillStyle = 'rgba(110, 84, 52, 0.4)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 16 + d.shade * 14, 8 + d.shade * 6, d.rot, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(90, 90, 80, 0.5)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The pond, with a slow shimmer and drifting ripples.
  const p = world.pond;
  ctx.fillStyle = '#4d7ea8';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6a9cc4';
  ctx.beginPath();
  ctx.ellipse(p.x - 18, p.y - 12, p.rx * 0.62, p.ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const yy = p.y - 30 + i * 26 + Math.sin(t * 0.8 + i * 2) * 3;
    ctx.beginPath();
    ctx.ellipse(p.x - 10, yy, 34 - i * 8, 4, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // Ripples spreading across the pond.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  for (let i = 0; i < 2; i++) {
    const ph = ((t * 0.25 + i * 0.5) % 1);
    ctx.beginPath();
    ctx.ellipse(p.x + 30 - i * 50, p.y + 10, 8 + ph * 26, 4 + ph * 10, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.5 * (1 - ph);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(60, 90, 60, 0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx + 4, p.ry + 4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNodes(ctx, world, t) {
  for (const n of world.nodes) {
    if (n.kind === 'tree') drawTree(ctx, n, t);
    else if (n.kind === 'bush') drawBush(ctx, n);
    else drawRock(ctx, n);
  }
}

function drawTree(ctx, n, t) {
  // A long soft shadow, so the trees sit on the ground.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(n.x + 10, n.y + 16, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  if (n.yields <= 0) {
    // A stump: the tree has been felled.
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 6, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 4, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const sway = Math.sin(t * 0.7 + n.sway) * 3;
  // Trunk with bark lines.
  ctx.fillStyle = '#6d4c2a';
  ctx.fillRect(n.x - 4, n.y - 2, 8, 22);
  ctx.strokeStyle = 'rgba(40, 26, 12, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(n.x - 1, n.y - 2); ctx.lineTo(n.x - 1, n.y + 18);
  ctx.moveTo(n.x + 2, n.y - 2); ctx.lineTo(n.x + 2, n.y + 18);
  ctx.stroke();
  // Layered canopy: a dark back layer, then two lit layers, then a
  // sunlit crown, so the tree reads as painted, not flat.
  const layers = [
    { y: -58, w: 30, c: '#245c2c' }, { y: -38, w: 42, c: '#2f6b34' }, { y: -16, w: 54, c: '#3a7a3e' },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(n.x + sway * 0.4, n.y + l.y - 16);
    ctx.lineTo(n.x - l.w / 2 + sway, n.y + l.y + 12);
    ctx.lineTo(n.x + l.w / 2 + sway, n.y + l.y + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(120, 190, 90, 0.55)';
  ctx.beginPath();
  ctx.moveTo(n.x + sway * 0.4, n.y - 74);
  ctx.lineTo(n.x - 12 + sway, n.y - 46);
  ctx.lineTo(n.x + 12 + sway, n.y - 46);
  ctx.closePath();
  ctx.fill();
  // A few pine needles catching the light.
  ctx.fillStyle = 'rgba(170, 220, 120, 0.35)';
  ctx.beginPath();
  ctx.arc(n.x - 14 + sway, n.y - 30, 3, 0, Math.PI * 2);
  ctx.arc(n.x + 16 + sway, n.y - 22, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, n) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 10, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6132';
  ctx.beginPath();
  ctx.arc(n.x - 10, n.y + 4, 12, 0, Math.PI * 2);
  ctx.arc(n.x + 8, n.y, 13, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 6, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f7a3a';
  ctx.beginPath();
  ctx.arc(n.x - 10, n.y + 2, 12, 0, Math.PI * 2);
  ctx.arc(n.x + 8, n.y - 2, 13, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 8, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 190, 90, 0.4)';
  ctx.beginPath();
  ctx.arc(n.x - 4, n.y - 10, 6, 0, Math.PI * 2);
  ctx.fill();
  if (n.yields > 0) {
    ctx.fillStyle = '#d64545';
    const spots = [[-8, -4], [4, -8], [10, 2], [-2, 4], [14, -4]];
    for (let i = 0; i < Math.min(n.yields, 2) * 2 + 1 && i < spots.length; i++) {
      ctx.beginPath();
      ctx.arc(n.x + spots[i][0], n.y + spots[i][1], 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(n.x - 8, n.y - 5, 1.2, 0, Math.PI * 2);
    ctx.arc(n.x + 4, n.y - 9, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, n) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 10, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = n.yields > 0 ? '#8d8d94' : '#a9a9ae';
  ctx.beginPath();
  ctx.moveTo(n.x - 20, n.y + 8);
  ctx.lineTo(n.x - 14, n.y - 12);
  ctx.lineTo(n.x + 2, n.y - 18);
  ctx.lineTo(n.x + 18, n.y - 6);
  ctx.lineTo(n.x + 16, n.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(n.x - 12, n.y - 10);
  ctx.lineTo(n.x + 2, n.y - 16);
  ctx.lineTo(n.x + 8, n.y - 6);
  ctx.lineTo(n.x - 6, n.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 60, 70, 0.35)';
  ctx.beginPath();
  ctx.moveTo(n.x - 18, n.y + 6);
  ctx.lineTo(n.x - 8, n.y + 2);
  ctx.lineTo(n.x - 4, n.y + 10);
  ctx.closePath();
  ctx.fill();
}

// Every building the player raised: walls, shelters, traps, chests and the
// signal fire. A worn building shows its cracks.
function drawBuildings(ctx, world, t) {
  for (const w of world.walls) drawWall(ctx, w);
  for (const s of world.shelters) drawShelter(ctx, s);
  for (const tr of world.traps) drawTrap(ctx, tr, t);
  for (const c of world.chests) drawChest(ctx, c);
  for (const f of world.signalFires) drawSignalFire(ctx, f, t);
}

function drawWall(ctx, w) {
  const vert = w.h > w.w;
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(w.x, w.y, w.w, w.h);
  ctx.fillStyle = '#8f6d40';
  if (vert) ctx.fillRect(w.x + 3, w.y + 3, 5, w.h - 6);
  else ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 5);
  ctx.strokeStyle = '#5d4423';
  ctx.lineWidth = 2;
  ctx.strokeRect(w.x, w.y, w.w, w.h);
  if (vert) {
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w.x + 2, w.y + (w.h / 4) * i);
      ctx.lineTo(w.x + w.w - 2, w.y + (w.h / 4) * i);
      ctx.stroke();
    }
  } else {
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w.x + (w.w / 4) * i, w.y + 2);
      ctx.lineTo(w.x + (w.w / 4) * i, w.y + w.h - 2);
      ctx.stroke();
    }
  }
  drawCracks(ctx, w);
}

function drawCracks(ctx, b) {
  if (!b.maxHp || b.hp > b.maxHp * 0.5) return;
  ctx.strokeStyle = 'rgba(30, 18, 8, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w * 0.3, b.y + 3);
  ctx.lineTo(b.x + b.w * 0.45, b.y + b.h * 0.5);
  ctx.lineTo(b.x + b.w * 0.35, b.y + b.h - 3);
  ctx.moveTo(b.x + b.w * 0.7, b.y + 4);
  ctx.lineTo(b.x + b.w * 0.6, b.y + b.h * 0.6);
  ctx.stroke();
}

function drawShelter(ctx, s) {
  const cx = s.x + s.w / 2;
  // Shadow and a bedroll beneath the roof.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, s.y + s.h, s.w / 2, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(cx - 16, s.y + s.h - 14, 32, 9);
  ctx.fillStyle = '#a34a3a';
  ctx.fillRect(cx - 16, s.y + s.h - 16, 32, 4);
  // Two poles and a slanted thatch roof.
  ctx.strokeStyle = '#5d4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x + 6, s.y + s.h);
  ctx.lineTo(s.x + 10, s.y + 8);
  ctx.moveTo(s.x + s.w - 6, s.y + s.h);
  ctx.lineTo(s.x + s.w - 10, s.y + 8);
  ctx.stroke();
  ctx.fillStyle = '#8a6f3a';
  ctx.beginPath();
  ctx.moveTo(s.x - 4, s.y + 12);
  ctx.lineTo(s.x + s.w + 4, s.y + 12);
  ctx.lineTo(s.x + s.w - 8, s.y - 8);
  ctx.lineTo(s.x + 8, s.y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8874a';
  ctx.beginPath();
  ctx.moveTo(s.x - 4, s.y + 12);
  ctx.lineTo(s.x + s.w + 4, s.y + 12);
  ctx.lineTo(s.x + s.w - 6, s.y + 2);
  ctx.lineTo(s.x + 6, s.y + 2);
  ctx.closePath();
  ctx.fill();
  // Thatch strokes.
  ctx.strokeStyle = 'rgba(90, 66, 26, 0.6)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const fx = s.x + 8 + i * 13;
    ctx.beginPath();
    ctx.moveTo(fx, s.y + 2);
    ctx.lineTo(fx - 3, s.y + 11);
    ctx.stroke();
  }
  drawCracks(ctx, s);
}

function drawTrap(ctx, tr, t) {
  // A dark pit ringed with wooden spikes.
  ctx.fillStyle = 'rgba(20, 14, 8, 0.75)';
  ctx.beginPath();
  ctx.ellipse(tr.x, tr.y, tr.r, tr.r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6d4c2a';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const bx = tr.x + Math.cos(a) * (tr.r - 2);
    const by = tr.y + Math.sin(a) * (tr.r - 2) * 0.55;
    const tipX = tr.x + Math.cos(a) * (tr.r - 8);
    const tipY = tr.y + Math.sin(a) * (tr.r - 8) * 0.55 - 8;
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.moveTo(bx - 3, by);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(bx + 3, by);
    ctx.closePath();
    ctx.fill();
  }
}

function drawChest(ctx, c) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(c.x + c.w / 2, c.y + c.h, c.w / 2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.fillStyle = '#8f6d40';
  ctx.fillRect(c.x, c.y, c.w, 7);
  ctx.strokeStyle = '#5d4423';
  ctx.lineWidth = 2;
  ctx.strokeRect(c.x, c.y, c.w, c.h);
  // Iron bands and a lock.
  ctx.strokeStyle = '#4a4a52';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.x + 6, c.y);
  ctx.lineTo(c.x + 6, c.y + c.h);
  ctx.moveTo(c.x + c.w - 6, c.y);
  ctx.lineTo(c.x + c.w - 6, c.y + c.h);
  ctx.stroke();
  ctx.fillStyle = '#d9a44a';
  ctx.beginPath();
  ctx.arc(c.x + c.w / 2, c.y + c.h / 2 + 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  drawCracks(ctx, c);
}

function drawSignalFire(ctx, f, t) {
  // A big stone ring and a teepee of logs, with a tall flame that can be
  // seen across the whole clearing.
  ctx.fillStyle = '#7d7d84';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 26, f.y + Math.sin(a) * 18, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3f1e';
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(f.x + Math.cos(a) * 16, f.y + 6);
    ctx.lineTo(f.x + Math.cos(a + 0.5) * 6, f.y - 18);
    ctx.stroke();
  }
  if (f.fuel > 0) {
    const fl = 1 + Math.sin(t * 9 + f.x) * 0.12 + Math.sin(t * 23) * 0.06;
    const flame = (scale, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y + 2 - 52 * scale * fl);
      ctx.bezierCurveTo(f.x + 16 * scale, f.y - 14 * scale, f.x + 10 * scale, f.y + 10, f.x, f.y + 10);
      ctx.bezierCurveTo(f.x - 10 * scale, f.y + 10, f.x - 16 * scale, f.y - 14 * scale, f.x, f.y + 2 - 52 * scale * fl);
      ctx.fill();
    };
    flame(1.0, 'rgba(230, 110, 30, 0.9)');
    flame(0.65, 'rgba(245, 180, 60, 0.95)');
    flame(0.35, 'rgba(255, 230, 140, 0.95)');
    if (Math.random() < 0.5) {
      renderState.particles.push({
        x: f.x + (Math.random() - 0.5) * 18, y: f.y - 10,
        vx: (Math.random() - 0.5) * 8, vy: -34 - Math.random() * 26,
        life: 1.1, max: 1.1, kind: 'ember', size: 2.2,
      });
    }
  } else {
    ctx.strokeStyle = '#4a3a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x - 12, f.y - 8); ctx.lineTo(f.x + 12, f.y + 8);
    ctx.moveTo(f.x + 12, f.y - 8); ctx.lineTo(f.x - 12, f.y + 8);
    ctx.stroke();
  }
}

// Ghost preview of the building at the mouse: green where it can go, red
// where it cannot, dashed gold for the wall's snap. The preview uses the
// same validity check as the real build, so it never lies.
function drawBuildPreview(ctx, game) {
  if (game.state !== 'playing' || !game.buildMode) return;
  const mode = game.buildMode;
  const mx = game.input.mouse.x, my = game.input.mouse.y;
  const nightNo = clockNightNumber(game.clock);
  const pv = previewBuild(game.player, game.world, mode, mx, my, nightNo, game.wallVert);
  const r = pv.rect;
  if (!r) return;
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = pv.ok ? '#7fc46a' : '#d64545';
  if (r.round) {
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = pv.ok ? '#b8e6a0' : '#ff8a7a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (r.round) {
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
}

function drawFires(ctx, world, t, dt, weather) {
  for (const f of world.fires) drawCampfire(ctx, f, t, dt, weather);
  drawParticles(ctx, dt);
}

function drawCampfire(ctx, f, t, dt, weather) {
  // Stone ring.
  ctx.fillStyle = '#7d7d84';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (f.fuel <= 0) {
    // Cold: crossed logs and grey ash.
    ctx.strokeStyle = '#4a3a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x - 10, f.y - 6); ctx.lineTo(f.x + 10, f.y + 6);
    ctx.moveTo(f.x + 10, f.y - 6); ctx.lineTo(f.x - 10, f.y + 6);
    ctx.stroke();
    return;
  }
  // Logs.
  ctx.strokeStyle = '#5d3f1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 12, f.y + 4); ctx.lineTo(f.x + 12, f.y - 4);
  ctx.moveTo(f.x + 12, f.y + 4); ctx.lineTo(f.x - 12, f.y - 4);
  ctx.stroke();
  // Flame: three layered teardrops that flicker.
  const fl = 1 + Math.sin(t * 11 + f.x) * 0.12 + Math.sin(t * 23) * 0.06;
  const flame = (scale, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y + 2 - 30 * scale * fl);
    ctx.bezierCurveTo(f.x + 11 * scale, f.y - 8 * scale, f.x + 7 * scale, f.y + 8, f.x, f.y + 8);
    ctx.bezierCurveTo(f.x - 7 * scale, f.y + 8, f.x - 11 * scale, f.y - 8 * scale, f.x, f.y + 2 - 30 * scale * fl);
    ctx.fill();
  };
  flame(1.0, 'rgba(230, 110, 30, 0.9)');
  flame(0.65, 'rgba(245, 180, 60, 0.95)');
  flame(0.35, 'rgba(255, 230, 140, 0.95)');
  // Embers rising.
  if (Math.random() < dt * 14) {
    renderState.particles.push({
      x: f.x + (Math.random() - 0.5) * 14, y: f.y - 6,
      vx: (Math.random() - 0.5) * 8, vy: -28 - Math.random() * 22,
      life: 0.9, max: 0.9, kind: 'ember', size: 1.8,
    });
  }
  // Smoke curling up, thicker in the rain.
  const smokeRate = weather === 'rain' ? 10 : 5;
  if (Math.random() < dt * smokeRate) {
    renderState.particles.push({
      x: f.x + (Math.random() - 0.5) * 8, y: f.y - 18,
      vx: 4 + Math.random() * 6, vy: -16 - Math.random() * 10,
      life: 2.4, max: 2.4, kind: 'smoke', size: 5 + Math.random() * 5,
    });
  }
}

// Embers and smoke drift up and fade.
function drawParticles(ctx, dt) {
  for (let i = renderState.particles.length - 1; i >= 0; i--) {
    const p = renderState.particles[i];
    p.life -= dt;
    if (p.life <= 0) { renderState.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'smoke') {
      p.size += dt * 6;
      ctx.globalAlpha = Math.max(0, (p.life / p.max) * 0.28);
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size || 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, player, t) {
  // Cold shiver: at low warmth the figure trembles slightly.
  const shiver = player.warmth < 25 ? Math.sin(t * 22) * 1.5 : 0;
  const bob = player.moving ? Math.sin(t * 12) * 2 : 0;
  const px = player.x + shiver;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(px, player.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = player.hurtFlash > 0 ? '#b0503c' : '#4a6741';
  ctx.beginPath();
  ctx.moveTo(px, player.y - 16 + bob * 0.4);
  ctx.lineTo(px - 12, player.y + 12);
  ctx.lineTo(px + 12, player.y + 12);
  ctx.closePath();
  ctx.fill();
  // Cloak shading and a belt.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.moveTo(px + 4, player.y - 12 + bob * 0.4);
  ctx.lineTo(px + 12, player.y + 12);
  ctx.lineTo(px + 6, player.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6d4c2a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px - 9, player.y + 4);
  ctx.lineTo(px + 9, player.y + 4);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#3c5535';
  ctx.beginPath();
  ctx.arc(px, player.y - 14 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(px + Math.cos(player.facing) * 3, player.y - 13 + bob * 0.4 + Math.sin(player.facing) * 3, 5, 0, Math.PI * 2);
  ctx.fill();
  // Walking stick, pointing where the player faces.
  ctx.strokeStyle = '#6d4c2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + Math.cos(player.facing + 2.4) * 8, player.y + Math.sin(player.facing + 2.4) * 8 + 6);
  ctx.lineTo(px + Math.cos(player.facing + 2.4) * 16, player.y + Math.sin(player.facing + 2.4) * 16 - 12);
  ctx.stroke();
  // Swing swoosh: a bright arc in front of the player while the stick moves.
  if (player.swingAnim > 0) {
    const a = 1 - player.swingAnim / 0.35;
    ctx.save();
    ctx.globalAlpha = (1 - a) * 0.7;
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, player.y, 46, player.facing - 1.1 + a * 1.2, player.facing + 0.4 + a * 1.2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWolves(ctx, wolves, light, t) {
  for (const w of wolves) drawWolf(ctx, w, light, t);
}

function drawWolf(ctx, wolf, light, t) {
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + 10, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const dir = wolf.facing;
  const wag = Math.sin(t * 6) * 4;
  const crouch = wolf.state === 'windup' ? 4 : wolf.state === 'stalk' ? 2 : 0;
  const stretch = wolf.state === 'lunge' ? 1.35 : 1;
  // A telegraph ring under a wolf about to lunge, so the hit is readable.
  if (wolf.state === 'windup') {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 18);
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 10, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Tail.
  ctx.strokeStyle = '#5a5a62';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(wolf.x - Math.cos(dir) * 16, wolf.y - Math.sin(dir) * 16);
  ctx.quadraticCurveTo(
    wolf.x - Math.cos(dir) * 26, wolf.y - Math.sin(dir) * 26 - 6 + wag,
    wolf.x - Math.cos(dir) * 30, wolf.y - Math.sin(dir) * 30 - 2 + wag);
  ctx.stroke();
  // Body: low and long when stalking or lunging.
  ctx.fillStyle = '#6a6a72';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + crouch * 0.5, 20 * stretch, 11 - crouch * 0.5, dir, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.ellipse(wolf.x - Math.cos(dir) * 4, wolf.y - 3 + crouch * 0.5, 12 * stretch, 4, dir, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  const hx = wolf.x + Math.cos(dir) * 20;
  const hy = wolf.y + Math.sin(dir) * 20 - crouch;
  ctx.fillStyle = '#6a6a72';
  ctx.beginPath();
  ctx.arc(hx, hy - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.fillStyle = '#55555e';
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 8); ctx.lineTo(hx - 8, hy - 16); ctx.lineTo(hx - 1, hy - 10);
  ctx.moveTo(hx + 5, hy - 8); ctx.lineTo(hx + 8, hy - 16); ctx.lineTo(hx + 1, hy - 10);
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#7d7d86';
  ctx.beginPath();
  ctx.ellipse(hx + Math.cos(dir) * 8, hy + Math.sin(dir) * 8 - 1, 6, 4, dir, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: they glow at night, and flare bright red in the telegraph.
  const telegraph = wolf.state === 'windup';
  const eyeGlow = telegraph ? 1 : light < 0.5 ? 1 : 0.25;
  ctx.fillStyle = telegraph
    ? `rgba(255, 70, 40, ${eyeGlow})`
    : `rgba(255, 200, 60, ${eyeGlow})`;
  const er = telegraph ? 2.8 : 1.8;
  ctx.beginPath();
  ctx.arc(hx + Math.cos(dir) * 3 - Math.sin(dir) * 3, hy + Math.sin(dir) * 3 - Math.cos(dir) * 3 - 3, er, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(dir) * 3 + Math.sin(dir) * 3, hy + Math.sin(dir) * 3 + Math.cos(dir) * 3 - 3, er, 0, Math.PI * 2);
  ctx.fill();
  // Hurt flash.
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = `rgba(214, 69, 69, ${0.25 * (1 - wolf.hp / wolf.maxHp)})`;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y, 20, 11, dir, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloats(ctx, dt) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = renderState.floats.length - 1; i >= 0; i--) {
    const f = renderState.floats[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) { renderState.floats.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// Rain and snow, with the ground tint that sells the weather.
function drawWeather(ctx, game, dt, weather) {
  const W = EMBERWOOD_CONFIG.worldWidth, H = EMBERWOOD_CONFIG.worldHeight;
  if (weather === 'rain') {
    // A cool wash over the clearing.
    ctx.fillStyle = 'rgba(40, 60, 90, 0.08)';
    ctx.fillRect(0, 0, W, H);
    // Keep the streaks coming.
    while (renderState.rain.length < 90) {
      renderState.rain.push({
        x: Math.random() * (W + 100), y: -20 - Math.random() * 100,
        len: 12 + Math.random() * 10, speed: 520 + Math.random() * 180,
      });
    }
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = renderState.rain.length - 1; i >= 0; i--) {
      const d = renderState.rain[i];
      d.y += d.speed * dt;
      d.x += d.speed * 0.18 * dt;
      if (d.y > H + 20) {
        renderState.splashes.push({ x: d.x, y: H - 10 - Math.random() * 200, life: 0.4 });
        renderState.rain.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.18, d.y - d.len);
      ctx.stroke();
    }
    for (let i = renderState.splashes.length - 1; i >= 0; i--) {
      const s = renderState.splashes[i];
      s.life -= dt;
      if (s.life <= 0) { renderState.splashes.splice(i, 1); continue; }
      ctx.globalAlpha = s.life * 1.5;
      ctx.strokeStyle = 'rgba(200, 220, 250, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, (0.4 - s.life) * 30, (0.4 - s.life) * 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (weather === 'snow') {
    // Snow dusts the ground white.
    ctx.fillStyle = 'rgba(240, 245, 255, 0.10)';
    ctx.fillRect(0, 0, W, H);
    while (renderState.snow.length < 110) {
      renderState.snow.push({
        x: Math.random() * W, y: -10 - Math.random() * 60,
        r: 1.2 + Math.random() * 2.2, sway: 0.6 + Math.random() * 1.2,
        speed: 34 + Math.random() * 30, ph: Math.random() * Math.PI * 2,
      });
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = renderState.snow.length - 1; i >= 0; i--) {
      const f = renderState.snow[i];
      f.y += f.speed * dt;
      f.ph += dt * 1.5;
      const sx = f.x + Math.sin(f.ph) * f.sway * 14;
      if (f.y > H + 6) {
        f.y = -6;
        f.x = Math.random() * W;
        continue;
      }
      ctx.beginPath();
      ctx.arc(sx, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // The weather has cleared: let the particles thin out.
    renderState.rain.length = 0;
    renderState.snow.length = 0;
    renderState.splashes.length = 0;
  }
}

function drawNight(ctx, clock, light, t, world, dt, weather) {
  const W = EMBERWOOD_CONFIG.worldWidth, H = EMBERWOOD_CONFIG.worldHeight;
  const dark = 1 - light;
  if (dark <= 0.02) return;

  // The night itself.
  ctx.fillStyle = `rgba(8, 12, 40, ${(dark * 0.62).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);

  // Stars, only as it gets dark.
  if (dark > 0.25) {
    for (const s of renderState.stars) {
      const a = (0.35 + 0.3 * Math.sin(t * 1.5 + s.tw)) * Math.min(1, (dark - 0.25) * 2);
      ctx.fillStyle = `rgba(255, 255, 240, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // The moon, with a soft halo.
    const mg = ctx.createRadialGradient(1120, 84, 10, 1120, 84, 70);
    mg.addColorStop(0, 'rgba(240, 238, 220, 0.35)');
    mg.addColorStop(1, 'rgba(240, 238, 220, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(1120, 84, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(240, 238, 220, 0.9)';
    ctx.beginPath();
    ctx.arc(1120, 84, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 198, 180, 0.8)';
    ctx.beginPath();
    ctx.arc(1112, 78, 5, 0, Math.PI * 2);
    ctx.arc(1128, 92, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Firelight: warm pools that push the dark back, drawn additively.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 10, x, y, r);
    g.addColorStop(0, `rgba(255, 170, 60, ${alpha})`);
    g.addColorStop(0.5, `rgba(255, 130, 40, ${alpha * 0.4})`);
    g.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const f of world.fires) {
    if (f.fuel <= 0) continue;
    const flicker = 1 + Math.sin(t * 9 + f.x) * 0.06;
    glow(f.x, f.y, 190 * flicker, 0.34);
  }
  for (const f of world.signalFires) {
    if (f.fuel <= 0) continue;
    const flicker = 1 + Math.sin(t * 7 + f.x) * 0.08;
    glow(f.x, f.y, 300 * flicker, 0.42);
  }
  ctx.restore();

  // Fireflies drift near the bushes after dark.
  if (dark > 0.4) {
    for (const n of world.nodes) {
      if (n.kind !== 'bush') continue;
      const fx = n.x + Math.sin(t * 0.9 + n.x) * 26;
      const fy = n.y - 10 + Math.cos(t * 0.7 + n.y) * 12;
      const a = 0.35 + 0.35 * Math.sin(t * 3 + n.x);
      ctx.fillStyle = `rgba(190, 230, 120, ${Math.max(0, a).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawVignette(ctx, W, H) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

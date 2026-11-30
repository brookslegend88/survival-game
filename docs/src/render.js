// Emberwood rendering: every picture in the game is drawn here, from code —
// no image files, no fonts from the network, just canvas paths. The world is
// one fixed 1280x720 clearing, so every screenshot shows the whole of it.
const renderState = {
  particles: [], // embers and fireflies, {x, y, vx, vy, life, max, kind}
  floats: [], // "+1 wood" notes, {x, y, text, life}
  stars: null, // fixed star positions, made once per seed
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
}

function spawnFloat(x, y, text) {
  renderState.floats.push({ x, y, text, life: 1.4 });
}

function render(ctx, game, dt) {
  const { world, player, wolf, clock } = game;
  const cfg = EMBERWOOD_CONFIG;
  const W = cfg.worldWidth, H = cfg.worldHeight;
  const t = clock.t;
  const light = clockLight(clock);
  const phase = clockPhase(clock);

  drawTerrain(ctx, world, t);
  drawNodes(ctx, world, t);
  drawWalls(ctx, world);
  drawWallPreview(ctx, game);
  drawFires(ctx, world, t, dt);
  drawWolf(ctx, wolf, light, t);
  drawPlayer(ctx, player, t);
  drawFloats(ctx, dt);
  drawNight(ctx, clock, light, t, world, dt);
  drawVignette(ctx, W, H);
}

function drawTerrain(ctx, world, t) {
  const W = EMBERWOOD_CONFIG.worldWidth, H = EMBERWOOD_CONFIG.worldHeight;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7da65c');
  g.addColorStop(0.55, '#6f9a52');
  g.addColorStop(1, '#5d8a48');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Soft darker patches so the grass is not one flat colour.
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
    } else {
      ctx.fillStyle = 'rgba(90, 90, 80, 0.5)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The pond, with a slow shimmer.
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
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 16, 26, 8, 0, 0, Math.PI * 2);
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
  ctx.fillStyle = '#6d4c2a';
  ctx.fillRect(n.x - 4, n.y - 2, 8, 22);
  const layers = [
    { y: -58, w: 30 }, { y: -38, w: 42 }, { y: -16, w: 54 },
  ];
  ctx.fillStyle = '#2f6b34';
  for (const l of layers) {
    ctx.beginPath();
    ctx.moveTo(n.x + sway * 0.4, n.y + l.y - 16);
    ctx.lineTo(n.x - l.w / 2 + sway, n.y + l.y + 12);
    ctx.lineTo(n.x + l.w / 2 + sway, n.y + l.y + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(120, 190, 90, 0.5)';
  ctx.beginPath();
  ctx.moveTo(n.x + sway * 0.4, n.y - 74);
  ctx.lineTo(n.x - 12 + sway, n.y - 46);
  ctx.lineTo(n.x + 12 + sway, n.y - 46);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, n) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 10, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f7a3a';
  ctx.beginPath();
  ctx.arc(n.x - 10, n.y + 2, 12, 0, Math.PI * 2);
  ctx.arc(n.x + 8, n.y - 2, 13, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 8, 12, 0, Math.PI * 2);
  ctx.fill();
  if (n.yields > 0) {
    ctx.fillStyle = '#d64545';
    const spots = [[-8, -4], [4, -8], [10, 2], [-2, 4], [14, -4]];
    for (let i = 0; i < Math.min(n.yields, 2) * 2 + 1 && i < spots.length; i++) {
      ctx.beginPath();
      ctx.arc(n.x + spots[i][0], n.y + spots[i][1], 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRock(ctx, n) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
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
}

function drawWalls(ctx, world) {
  for (const w of world.walls) {
    const vert = w.h > w.w;
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#8f6d40';
    if (vert) {
      // Upright wall: highlight down the left edge, planks stacked.
      ctx.fillRect(w.x + 3, w.y + 3, 5, w.h - 6);
    } else {
      ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 5);
    }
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
  }
}

// Ghost preview of the wall at the mouse, in the current orientation, so
// the player sees the angle before clicking to place it.
function drawWallPreview(ctx, game) {
  if (game.state !== 'playing' || game.buildMode !== 'wall') return;
  const mx = game.input.mouse.x, my = game.input.mouse.y;
  const vert = game.wallVert;
  const w = vert ? { x: mx - 9, y: my - 34, w: 18, h: 68 } : { x: mx - 34, y: my - 9, w: 68, h: 18 };
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#c9a06a';
  ctx.fillRect(w.x, w.y, w.w, w.h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(w.x, w.y, w.w, w.h);
  ctx.restore();
}

function drawFires(ctx, world, t, dt) {
  for (const f of world.fires) {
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
      continue;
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
        life: 0.9, max: 0.9, kind: 'ember',
      });
    }
  }
  // Embers drift up and fade.
  ctx.fillStyle = '#ffb347';
  for (let i = renderState.particles.length - 1; i >= 0; i--) {
    const p = renderState.particles[i];
    p.life -= dt;
    if (p.life <= 0) { renderState.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, player, t) {
  const bob = player.moving ? Math.sin(t * 12) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = player.hurtFlash > 0 ? '#b0503c' : '#4a6741';
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - 16 + bob * 0.4);
  ctx.lineTo(player.x - 12, player.y + 12);
  ctx.lineTo(player.x + 12, player.y + 12);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#3c5535';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 14 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(player.x + Math.cos(player.facing) * 3, player.y - 13 + bob * 0.4 + Math.sin(player.facing) * 3, 5, 0, Math.PI * 2);
  ctx.fill();
  // Walking stick, pointing where the player faces.
  ctx.strokeStyle = '#6d4c2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(player.facing + 2.4) * 8, player.y + Math.sin(player.facing + 2.4) * 8 + 6);
  ctx.lineTo(player.x + Math.cos(player.facing + 2.4) * 16, player.y + Math.sin(player.facing + 2.4) * 16 - 12);
  ctx.stroke();
}

function drawWolf(ctx, wolf, light, t) {
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + 10, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const dir = wolf.facing;
  const wag = Math.sin(t * 6) * 4;
  // Tail.
  ctx.strokeStyle = '#5a5a62';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(wolf.x - Math.cos(dir) * 16, wolf.y - Math.sin(dir) * 16);
  ctx.quadraticCurveTo(
    wolf.x - Math.cos(dir) * 26, wolf.y - Math.sin(dir) * 26 - 6 + wag,
    wolf.x - Math.cos(dir) * 30, wolf.y - Math.sin(dir) * 30 - 2 + wag);
  ctx.stroke();
  // Body.
  ctx.fillStyle = '#6a6a72';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y, 20, 11, dir, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  const hx = wolf.x + Math.cos(dir) * 20;
  const hy = wolf.y + Math.sin(dir) * 20;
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
  // Eyes: they glow at night, which is how the player spots the threat.
  const eyeGlow = light < 0.5 ? 1 : 0.25;
  ctx.fillStyle = `rgba(255, 200, 60, ${eyeGlow})`;
  ctx.beginPath();
  ctx.arc(hx + Math.cos(dir) * 3 - Math.sin(dir) * 3, hy + Math.sin(dir) * 3 - Math.cos(dir) * 3 - 3, 1.8, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(dir) * 3 + Math.sin(dir) * 3, hy + Math.sin(dir) * 3 + Math.cos(dir) * 3 - 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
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

function drawNight(ctx, clock, light, t, world, dt) {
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
    // The moon.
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
  for (const f of world.fires) {
    if (f.fuel <= 0) continue;
    const flicker = 1 + Math.sin(t * 9 + f.x) * 0.06;
    const r = 190 * flicker;
    const g = ctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, r);
    g.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
    g.addColorStop(0.5, 'rgba(255, 130, 40, 0.14)');
    g.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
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

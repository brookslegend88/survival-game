// Emberwood main: the game loop, the screens, the HUD, and the test hooks.
// The loop is the only place that knows about states: title, playing, won,
// lost. Everything else is a small file with one job.
//   ?seed=N     grow the same clearing again (default 1)
//   ?shot=day|night|build|dawn   open mid-game at a staged moment
//   ?ff=N       run the clock N times faster (a test hook, default 1)
//   ?selftest=1 run the built-in checks and write PASS/FAIL into the page
(function main() {
  const params = new URLSearchParams(location.search);
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shot = params.get('shot') || null;
  const ff = parseFloat(params.get('ff') || '1') || 1;
  const runSelftest = params.get('selftest') === '1';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const game = {
    world: makeWorld(seed),
    player: makePlayer(),
    wolf: makeWolf(),
    clock: makeClock(),
    sound: makeSound(),
    input: makeInput(canvas),
    state: 'title',
    buildMode: null, // null | 'campfire' | 'wall'
    wallVert: false, // false: wall flat 180° (68x18); true: wall upright 90° (18x68)
    toast: '',
    toastUntil: 0,
    nightsSurvived: 0,
    lastPhase: 'day',
    won: false,
  };
  renderInit(seed);

  // ---- HUD ----
  const $ = (id) => document.getElementById(id);
  const hud = {
    hp: $('hp-fill'), hpText: $('hp-text'),
    hunger: $('hunger-fill'), hungerText: $('hunger-text'),
    day: $('day-text'), clock: $('clock-text'), dial: $('dial-dot'),
    wood: $('inv-wood'), stone: $('inv-stone'), berry: $('inv-berry'),
    fire: $('fire-text'), objective: $('objective-text'), toast: $('toast'),
    buildBar: $('build-bar'),
  };

  function showToast(text, seconds) {
    game.toast = text;
    game.toastUntil = game.clock.t + (seconds || 3);
  }

  function updateHud() {
    const p = game.player;
    hud.hp.style.width = p.hp + '%';
    hud.hpText.textContent = 'HEALTH ' + Math.ceil(p.hp);
    hud.hunger.style.width = p.hunger + '%';
    hud.hungerText.textContent = 'HUNGER ' + Math.ceil(p.hunger);
    hud.day.textContent = 'DAY ' + clockDay(game.clock);
    const phase = clockPhase(game.clock);
    hud.clock.textContent = phase.toUpperCase();
    const ang = clockDial(game.clock) * Math.PI * 2 - Math.PI / 2;
    hud.dial.style.left = (50 + Math.cos(ang) * 34) + '%';
    hud.dial.style.top = (50 + Math.sin(ang) * 34) + '%';
    hud.wood.textContent = 'WOOD ' + p.inv.wood;
    hud.stone.textContent = 'STONE ' + p.inv.stone;
    hud.berry.textContent = 'BERRIES ' + p.inv.berry;
    const lit = game.world.fires.find((f) => f.fuel > 0);
    const cold = game.world.fires.find((f) => f.fuel <= 0);
    hud.fire.textContent = lit
      ? 'FIRE LIT · ' + Math.ceil(lit.fuel) + 's of light'
      : (cold ? 'FIRE OUT · press E near it with wood to relight' : 'NO FIRE YET');
    const left = Math.ceil(clockDaylightLeft(game.clock));
    hud.objective.textContent =
      game.world.fires.length === 0
        ? 'Gather 3 wood and 2 stone, then build a campfire before dark (' + left + 's of daylight)'
        : (phase === 'night' || phase === 'dusk')
          ? 'Night: stay near the fire, keep it fed, watch the wolf'
          : 'Survive the night · ' + game.nightsSurvived + ' of ' + EMBERWOOD_CONFIG.winNights + ' nights survived';
    hud.toast.textContent = game.clock.t < game.toastUntil ? game.toast : '';
    hud.toast.style.opacity = game.clock.t < game.toastUntil ? '1' : '0';
  }

  // ---- actions ----
  function tryGather() {
    const got = gatherAt(game.player, game.world, game.sound);
    if (!got) return;
    const label = got.got === 'wood' ? '+1 WOOD' : got.got === 'stone' ? '+1 STONE' : '+1 BERRY';
    spawnFloat(got.node.x, got.node.y - 24, label);
    if (got.node.yields <= 0) {
      showToast(got.node.kind === 'tree' ? 'That tree is spent.' : got.node.kind === 'rock' ? 'That rock is spent.' : 'Those berries are gone until dawn.', 2.5);
    }
  }

  function tryBuildAt(x, y) {
    const mode = game.buildMode;
    if (!mode) return;
    const res = mode === 'campfire'
      ? buildCampfire(game.player, game.world, x, y, game.sound)
      : buildWall(game.player, game.world, x, y, game.sound, game.wallVert);
    if (res.ok) {
      showToast(mode === 'campfire' ? 'Campfire built — it burns one wood a minute.' : 'Wall raised.', 3);
      game.buildMode = null;
      refreshBuildButtons();
    } else {
      showToast('Cannot build: ' + res.why + '.', 2.5);
    }
  }

  function refreshBuildButtons() {
    const cf = $('build-fire'), wl = $('build-wall');
    cf.classList.toggle('active', game.buildMode === 'campfire');
    wl.classList.toggle('active', game.buildMode === 'wall');
    cf.textContent = 'CAMPFIRE · 3 wood 2 stone';
    wl.textContent = game.wallVert ? 'WALL · 4 wood ↕' : 'WALL · 4 wood ↔';
  }

  function rotateWall() {
    game.wallVert = !game.wallVert;
    refreshBuildButtons();
    showToast(game.wallVert ? 'Wall: upright (90°).' : 'Wall: flat (180°).', 2);
    soundClick(game.sound);
  }

  $('build-fire').addEventListener('click', () => {
    game.buildMode = game.buildMode === 'campfire' ? null : 'campfire';
    refreshBuildButtons();
    soundClick(game.sound);
  });
  $('build-wall').addEventListener('click', () => {
    game.buildMode = game.buildMode === 'wall' ? null : 'wall';
    refreshBuildButtons();
    soundClick(game.sound);
  });
  $('rotate-wall').addEventListener('click', rotateWall);
  $('eat-btn').addEventListener('click', () => {
    if (playerEat(game.player, game.sound)) showToast('Ate a berry. Hunger up.', 2);
    else showToast('No berries — pick some from a bush.', 2);
  });
  $('sound-btn').addEventListener('click', () => {
    game.sound.enabled = !game.sound.enabled;
    $('sound-btn').textContent = game.sound.enabled ? 'sound · on' : 'sound · off';
  });
  $('begin-btn').addEventListener('click', () => {
    soundEnsure(game.sound);
    $('begin').classList.add('hidden');
    game.state = 'playing';
    showToast('Gather wood and stone — build a fire before dark.', 4);
  });
  $('again-btn').addEventListener('click', () => location.reload());

  // ---- the loop ----
  let last = performance.now();
  function frame(now) {
    const rawDt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.state === 'playing') {
      const dt = rawDt * ff;
      game.clock.t += dt;
      const phase = clockPhase(game.clock);

      // Dawn: a new day, berries grow back, the count of survived nights.
      if (phase === 'dawn' && game.lastPhase !== 'dawn') {
        regrowAtDawn(game.world);
        if (game.lastPhase === 'night') {
          game.nightsSurvived += 1;
          soundDawn(game.sound);
          showToast('Dawn — you survived the night.', 4);
          if (game.nightsSurvived >= EMBERWOOD_CONFIG.winNights) {
            endGame(true);
          }
        }
      }
      game.lastPhase = phase;

      playerUpdate(game.player, game.input, game.world, dt, game.sound);
      wolfUpdate(game.wolf, game.player, game.world, game.clock, dt, game.sound);
      firesUpdate(game.world, dt);

      // Warmth: a lit fire heals whoever stands close.
      const cfg = EMBERWOOD_CONFIG;
      for (const f of game.world.fires) {
        if (f.fuel > 0 && Math.hypot(f.x - game.player.x, f.y - game.player.y) < cfg.fireWarmRadius) {
          game.player.hp = Math.min(100, game.player.hp + cfg.fireWarmPerSec * dt);
        }
      }

      // Keys: E gather or feed, Q eat, Space swing, B build menu.
      if (keyPressed(game.input, 'e')) {
        if (!feedFire(game.player, game.world, game.sound)) tryGather();
      }
      if (keyPressed(game.input, 'q')) {
        if (playerEat(game.player, game.sound)) showToast('Ate a berry. Hunger up.', 2);
      }
      if (keyPressed(game.input, ' ')) {
        if (wolfSwing(game.wolf, game.player, game.sound)) showToast('The wolf backs off!', 2);
      }
      if (keyPressed(game.input, 'b')) {
        game.buildMode = game.buildMode === 'campfire' ? null : 'campfire';
        refreshBuildButtons();
      }
      if (keyPressed(game.input, 'r')) rotateWall();
      if (game.input.mouse.clicked) {
        game.input.mouse.clicked = false;
        if (game.buildMode) tryBuildAt(game.input.mouse.clickX, game.input.mouse.clickY);
        else tryGather();
      }

      if (game.player.hp <= 0) endGame(false);
      updateHud();
    }
    render(ctx, game, rawDt);
    requestAnimationFrame(frame);
  }

  function endGame(won) {
    game.state = won ? 'won' : 'lost';
    const stats = won
      ? 'Three nights by the fire · ' + game.player.gathered + ' gathered · ' + game.player.built + ' built'
      : 'The clearing keeps what it takes · ' + game.player.gathered + ' gathered · ' + game.player.built + ' built';
    $(won ? 'win-stats' : 'lose-stats').textContent = stats;
    $(won ? 'win' : 'lose').classList.add('show');
    if (won) soundDawn(game.sound);
  }

  // ---- staged moments for screenshots: the game opens already playing at
  // a chosen point, so a capture shows a real state of a real session.
  function stageShot(name) {
    const p = game.player;
    const w = game.world;
    const cfg = EMBERWOOD_CONFIG;
    $('begin').classList.add('hidden');
    game.state = 'playing';
    if (name === 'day') {
      // Morning of day one, by the berry bushes, tools in hand.
      p.x = 640; p.y = 480;
      p.inv.wood = 1; p.inv.stone = 1;
    } else if (name === 'build') {
      // Midday, pockets full, a fire already burning and a wall half raised.
      game.clock.t = 55;
      p.x = 640; p.y = 480;
      p.inv.wood = 6; p.inv.stone = 4; p.inv.berry = 3;
      w.fires.push({ x: 700, y: 430, fuel: 48 });
      w.walls.push({ x: 560, y: 330, w: 68, h: 18 });
      showToast('Campfire built — it burns one wood a minute.', 5);
    } else if (name === 'night') {
      // Deep night: the fire is the only light, the wolf circles it.
      // Mid-night is halfway through the night fraction (0.7-0.9 of the
      // day), so the clock must stay inside it — past 0.9 it is dawn.
      game.clock.t = cfg.dayLengthSec * (cfg.dayFrac + cfg.duskFrac + cfg.nightFrac * 0.5);
      p.x = 640; p.y = 480; p.hunger = 62; p.hp = 88;
      p.inv.wood = 2; p.inv.berry = 1;
      w.fires.push({ x: 700, y: 430, fuel: 42 });
      game.wolf.x = 880; game.wolf.y = 470;
      game.wolf.state = 'hunt';
      showToast('Night: stay near the fire, keep it fed, watch the wolf', 5);
    } else if (name === 'dawn') {
      // Dawn of day two: the night survived, the fire still burning.
      // Mid-dawn is halfway through the dawn fraction (0.9-1.0 of the
      // day), so the light is rising but the morning is still soft.
      // Day two, so the HUD's day count matches the survived night.
      game.clock.t = cfg.dayLengthSec + cfg.dayLengthSec * (cfg.dayFrac + cfg.duskFrac + cfg.nightFrac + cfg.dawnFrac * 0.5);
      game.nightsSurvived = 1;
      p.x = 640; p.y = 480; p.hunger = 54; p.hp = 92;
      p.inv.wood = 4; p.inv.stone = 2; p.inv.berry = 2;
      w.fires.push({ x: 700, y: 430, fuel: 30 });
      game.wolf.x = 120; game.wolf.y = 120;
      showToast('Dawn — you survived the night.', 5);
    }
    game.lastPhase = clockPhase(game.clock);
    updateHud();
  }

  // ---- self test: drive the simulation through its paces and report.
  function selftest() {
    const out = [];
    const check = (name, ok) => out.push((ok ? 'PASS' : 'FAIL') + ' ' + name);
    try {
      check('world has nodes', game.world.nodes.length >= 20);
      check('pond placed', game.world.pond.rx > 50);
      const p = game.player;
      const x0 = p.x, y0 = p.y;
      game.input.keys['d'] = true;
      playerUpdate(p, game.input, game.world, 0.5, game.sound);
      game.input.keys['d'] = false;
      check('player moves right', p.x > x0 && Math.abs(p.y - y0) < 1);
      const near = game.world.nodes.find((n) => n.kind === 'bush');
      p.x = near.x + 30; p.y = near.y;
      p.gatherCd = 0;
      const got = gatherAt(p, game.world, game.sound);
      check('gather gives a berry', got && got.got === 'berry' && p.inv.berry === 1);
      check('eat restores hunger', (() => { p.hunger = 40; playerEat(p, game.sound); return p.hunger > 40; })());
      p.inv.wood = 3; p.inv.stone = 2;
      const built = buildCampfire(p, game.world, 640, 400, game.sound);
      check('campfire builds', built.ok && game.world.fires.length === 1);
      p.inv.wood = 4;
      const wall = buildWall(p, game.world, 500, 300, game.sound);
      check('wall builds', wall.ok && game.world.walls.length === 1);
      game.clock.t = EMBERWOOD_CONFIG.dayLengthSec * 0.85;
      check('clock reaches night', clockPhase(game.clock) === 'night');
      game.wolf.x = p.x + 100; game.wolf.y = p.y;
      const hp0 = p.hp;
      for (let i = 0; i < 240; i++) wolfUpdate(game.wolf, p, game.world, game.clock, 1 / 60, game.sound);
      check('wolf closes in at night', Math.hypot(game.wolf.x - p.x, game.wolf.y - p.y) < 100);
      check('wolf bite hurts', p.hp < hp0);
      const swung = wolfSwing(game.wolf, p, game.sound);
      check('swing drives the wolf back', swung && game.wolf.fear > 0);
      // Vertical wall, checked AFTER the wolf tests: a wall is supposed to
      // block the wolf, so building one first would spoil the chase checks.
      // Find a clear spot, build it upright, and check it is 18x68 and
      // really blocks movement at its centre.
      let vx = 0, vy = 0;
      outer: for (let gx = 500; gx <= 900; gx += 50) {
        for (let gy = 200; gy <= 500; gy += 50) {
          if (!worldBlockedAt(game.world, gx, gy, 40)) { vx = gx; vy = gy; break outer; }
        }
      }
      check('clear spot found for vertical wall', vx !== 0);
      p.inv.wood = 4;
      const vwall = buildWall(p, game.world, vx, vy, game.sound, true);
      check('vertical wall builds', vwall.ok && game.world.walls.length === 2);
      const vw = game.world.walls[1];
      check('vertical wall is 18x68', vw && vw.w === 18 && vw.h === 68);
      check('vertical wall blocks', worldBlockedAt(game.world, vx, vy, 10));
      check('hunger drains', (() => { const h = p.hunger; playerUpdate(p, game.input, game.world, 5, game.sound); return p.hunger < h; })());
      check('berries regrow at dawn', (() => { regrowAtDawn(game.world); return game.world.nodes.some((n) => n.kind === 'bush' && n.yields > 0); })());
    } catch (err) {
      out.push('FAIL exception: ' + err.message);
    }
    const failed = out.some((l) => l.startsWith('FAIL'));
    const el = document.getElementById('selftest-result');
    el.textContent = (failed ? 'SELFTEST FAIL' : 'SELFTEST PASS') + ' :: ' + out.join(' | ');
    document.title = failed ? 'SELFTEST FAIL' : 'SELFTEST PASS';
    return !failed;
  }

  // Test hooks for the browser driver.
  window.__emberwood = { game, stageShot, selftest, showToast };

  if (shot) stageShot(shot);
  if (runSelftest) selftest();
  refreshBuildButtons();
  updateHud();
  requestAnimationFrame(frame);
})();

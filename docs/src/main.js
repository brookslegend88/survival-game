// EMBERWOOD: The Long Night — the game loop, the screens, the HUD, and the
// test hooks. The loop is the only place that knows about states: title,
// playing, won, lost. Everything else is a small file with one job.
//   ?seed=N     grow the same clearing again (default 1)
//   ?shot=day|night|build|dawn|rain|snow   open mid-game at a staged moment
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

  const BUILD_MODES = ['campfire', 'wall', 'shelter', 'trap', 'chest', 'signal'];
  const BUILD_LABEL = {
    campfire: 'FIRE', wall: 'WALL', shelter: 'SHELTER',
    trap: 'TRAP', chest: 'CHEST', signal: 'SIGNAL',
  };

  const game = {
    world: makeWorld(seed),
    player: makePlayer(),
    wolves: [],
    clock: makeClock(),
    sound: makeSound(),
    input: makeInput(canvas),
    state: 'title',
    buildMode: null, // null | one of BUILD_MODES
    wallVert: false, // false: wall flat 180° (68x18); true: wall upright 90° (18x68)
    toast: '',
    toastUntil: 0,
    prompt: '',
    nightsSurvived: 0,
    lastPhase: 'day',
    lastWeather: 'clear',
    won: false,
  };
  renderInit(seed);

  // ---- HUD ----
  const $ = (id) => document.getElementById(id);
  const hud = {
    hp: $('hp-fill'), hpText: $('hp-text'),
    hunger: $('hunger-fill'), hungerText: $('hunger-text'),
    warmth: $('warmth-fill'), warmthText: $('warmth-text'),
    day: $('day-text'), clock: $('clock-text'), dial: $('dial-dot'),
    weather: $('weather-text'),
    wood: $('inv-wood'), stone: $('inv-stone'), berry: $('inv-berry'),
    fire: $('fire-text'), objective: $('objective-text'),
    prompt: $('prompt-text'), toast: $('toast'),
    hotbar: BUILD_MODES.map((m) => $('hot-' + m)),
  };

  function showToast(text, seconds) {
    game.toast = text;
    game.toastUntil = game.clock.t + (seconds || 3);
  }

  function signalFireLit() {
    return game.world.signalFires.some((f) => f.fuel > 0);
  }

  function checkWin() {
    return game.nightsSurvived >= EMBERWOOD_CONFIG.winNights && signalFireLit();
  }

  // Firelight heals — but only while the player is fed. This is the fix
  // for the old exploit: a campfire could once out-heal starvation, so a
  // starving player by a fire never died. Now an empty belly always wins.
  function applyFireWarmth(dt) {
    const p = game.player;
    if (p.hunger <= 0) return;
    const cfg = EMBERWOOD_CONFIG;
    for (const f of game.world.fires) {
      if (f.fuel > 0 && Math.hypot(f.x - p.x, f.y - p.y) < cfg.fireWarmRadius) {
        p.hp = Math.min(100, p.hp + cfg.fireWarmPerSec * dt);
        return;
      }
    }
    for (const f of game.world.signalFires) {
      if (f.fuel > 0 && Math.hypot(f.x - p.x, f.y - p.y) < cfg.fireWarmRadius + 40) {
        p.hp = Math.min(100, p.hp + cfg.fireWarmPerSec * dt);
        return;
      }
    }
  }

  function updateHud() {
    const p = game.player;
    const cfg = EMBERWOOD_CONFIG;
    hud.hp.style.width = p.hp + '%';
    hud.hpText.textContent = 'HEALTH ' + Math.ceil(p.hp);
    hud.hunger.style.width = p.hunger + '%';
    hud.hungerText.textContent = 'HUNGER ' + Math.ceil(p.hunger);
    hud.warmth.style.width = p.warmth + '%';
    hud.warmthText.textContent = 'WARMTH ' + Math.ceil(p.warmth);
    hud.warmth.className = 'fill' + (p.warmth < 25 ? ' cold' : '');
    const nightNo = clockNightNumber(game.clock);
    hud.day.textContent = 'NIGHT ' + Math.min(nightNo, cfg.winNights) + '/' + cfg.winNights;
    const phase = clockPhase(game.clock);
    hud.clock.textContent = phase.toUpperCase();
    const ang = clockDial(game.clock) * Math.PI * 2 - Math.PI / 2;
    hud.dial.style.left = (50 + Math.cos(ang) * 34) + '%';
    hud.dial.style.top = (50 + Math.sin(ang) * 34) + '%';
    hud.weather.textContent = clockWeatherLabel(game.clock);
    const cap = carryCap(p, game.world);
    hud.wood.innerHTML = 'WOOD <b>' + p.inv.wood + '/' + cap.wood + '</b>';
    hud.stone.innerHTML = 'STONE <b>' + p.inv.stone + '/' + cap.stone + '</b>';
    hud.berry.innerHTML = 'BERRIES <b>' + p.inv.berry + '/' + cap.berry + '</b>';
    const lit = game.world.fires.find((f) => f.fuel > 0);
    const cold = game.world.fires.find((f) => f.fuel <= 0);
    hud.fire.textContent = lit
      ? 'FIRE LIT · ' + Math.ceil(lit.fuel) + 's of light'
      : (cold ? 'FIRE OUT · press E near it with wood to relight' : 'NO FIRE YET');
    hud.objective.textContent = objectiveText();
    hud.prompt.textContent = game.prompt;
    hud.prompt.style.opacity = game.prompt ? '1' : '0';
    hud.toast.textContent = game.clock.t < game.toastUntil ? game.toast : '';
    hud.toast.style.opacity = game.clock.t < game.toastUntil ? '1' : '0';
    // Hotbar: the selected building glows; the signal fire is locked
    // until the last night.
    BUILD_MODES.forEach((m, i) => {
      const btn = hud.hotbar[i];
      if (!btn) return;
      btn.classList.toggle('active', game.buildMode === m);
      btn.classList.toggle('locked', m === 'signal' && nightNo < 3);
    });
  }

  function objectiveText() {
    const cfg = EMBERWOOD_CONFIG;
    const phase = clockPhase(game.clock);
    const nightNo = clockNightNumber(game.clock);
    const weather = clockWeather(game.clock);
    if (game.nightsSurvived >= cfg.winNights) {
      return signalFireLit()
        ? 'The signal fire burns — dawn will bring rescue.'
        : 'You survived three nights — build and light the signal fire to win.';
    }
    if (game.world.fires.length === 0) {
      const left = Math.ceil(clockDaylightLeft(game.clock));
      return 'Gather 3 wood and 2 stone, then build a campfire before dark (' + left + 's of daylight)';
    }
    if (phase === 'night' || phase === 'dusk') {
      if (nightNo === 2) return 'Night 2 — rain. The fire burns faster; two wolves hunt.';
      if (nightNo >= 3) return 'The last night — snowstorm. Three desperate wolves. Light the signal fire.';
      return 'Night: stay near the fire, keep it fed, watch the wolf';
    }
    if (nightNo === 2) return 'Day 2 — gather and build. Rain and two wolves come tonight.';
    if (nightNo >= 3) return 'Day 3 — the last day. Gather 8 wood and 4 stone for the signal fire.';
    return 'Survive the night · ' + game.nightsSurvived + ' of ' + cfg.winNights + ' nights survived';
  }

  // What the E key would do right now, so the player never has to guess.
  function updatePrompt() {
    const p = game.player;
    const w = game.world;
    if (game.buildMode) {
      game.prompt = 'Click to place · R rotate · B cancel';
      return;
    }
    const damaged = buildingAt(w, p.x, p.y, 80);
    if (damaged && damaged.hp < damaged.maxHp) {
      game.prompt = 'E — repair ' + damaged.kind + ' (1 wood) · X — demolish';
      return;
    }
    if (damaged) {
      game.prompt = 'X — demolish ' + damaged.kind + ' (half refund)';
      return;
    }
    let fire = null, fireD = Infinity;
    for (const f of w.fires) {
      const d = Math.hypot(f.x - p.x, f.y - p.y);
      if (d < fireD) { fireD = d; fire = f; }
    }
    if (fire && fireD < 70 && p.inv.wood > 0) {
      game.prompt = 'E — feed the fire (+60s)';
      return;
    }
    const { node, dist } = nearestNode(w, p.x, p.y);
    if (node && dist < EMBERWOOD_CONFIG.gatherRange + node.r) {
      const what = node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : 'berries';
      game.prompt = 'E — gather ' + what;
      return;
    }
    game.prompt = '';
  }

  // ---- actions ----
  function tryGather() {
    const got = gatherAt(game.player, game.world, game.sound);
    if (!got) return;
    if (got.full) {
      showToast('Pockets full — build a chest to carry more.', 2.5);
      return;
    }
    const label = got.got === 'wood' ? '+1 WOOD' : got.got === 'stone' ? '+1 STONE' : '+1 BERRY';
    spawnFloat(got.node.x, got.node.y - 24, label);
    if (got.node.yields <= 0) {
      showToast(got.node.kind === 'tree' ? 'That tree is spent.' : got.node.kind === 'rock' ? 'That rock is spent.' : 'Those berries are gone until dawn.', 2.5);
    }
  }

  function tryBuildAt(x, y) {
    const mode = game.buildMode;
    if (!mode) return;
    const res = buildAt(game.player, game.world, mode, x, y, game.sound, clockNightNumber(game.clock), game.wallVert);
    if (res.ok) {
      const msg = {
        campfire: 'Campfire built — it burns one wood a minute.',
        wall: 'Wall raised.',
        shelter: 'Shelter raised — it keeps the rain off and the cold out.',
        trap: 'Spike trap set — the wolves will not like it.',
        chest: 'Chest built — you can carry more now.',
        signal: 'Signal fire built — keep it lit until dawn.',
      }[mode];
      showToast(msg, 3);
      game.buildMode = null;
      refreshBuildButtons();
    } else {
      showToast('Cannot build: ' + res.why + '.', 2.5);
    }
  }

  function setBuildMode(mode) {
    game.buildMode = game.buildMode === mode ? null : mode;
    refreshBuildButtons();
    soundClick(game.sound);
  }

  function refreshBuildButtons() {
    BUILD_MODES.forEach((m, i) => {
      const btn = hud.hotbar[i];
      if (!btn) return;
      btn.classList.toggle('active', game.buildMode === m);
    });
    const wl = $('hot-wall');
    if (wl) wl.textContent = game.wallVert ? '2 WALL ↕' : '2 WALL ↔';
  }

  function rotateWall() {
    game.wallVert = !game.wallVert;
    refreshBuildButtons();
    showToast(game.wallVert ? 'Wall: upright (90°).' : 'Wall: flat (180°).', 2);
    soundClick(game.sound);
  }

  BUILD_MODES.forEach((m) => {
    const btn = $('hot-' + m);
    if (btn) btn.addEventListener('click', () => setBuildMode(m));
  });
  $('eat-btn').addEventListener('click', () => {
    if (playerEat(game.player, game.sound)) showToast('Ate a berry. Hunger up.', 2);
    else showToast('No berries — pick some from a bush.', 2);
  });
  $('rotate-wall').addEventListener('click', rotateWall);
  $('sound-btn').addEventListener('click', () => {
    game.sound.enabled = !game.sound.enabled;
    $('sound-btn').textContent = game.sound.enabled ? 'sound · on' : 'sound · off';
    if (!game.sound.enabled) soundRain(game.sound, false);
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
      const weather = clockWeather(game.clock);
      const nightNo = clockNightNumber(game.clock);

      // Rain ambience follows the weather.
      if (weather !== game.lastWeather) {
        soundRain(game.sound, weather === 'rain');
        game.lastWeather = weather;
      }

      // Dawn: a new day, berries grow back, the count of survived nights.
      if (phase === 'dawn' && game.lastPhase !== 'dawn') {
        regrowAtDawn(game.world);
        if (game.lastPhase === 'night') {
          game.nightsSurvived += 1;
          soundDawn(game.sound);
          if (game.nightsSurvived >= EMBERWOOD_CONFIG.winNights) {
            if (signalFireLit()) {
              endGame(true);
            } else {
              showToast('Three nights survived — light the signal fire to win.', 5);
            }
          } else {
            showToast('Dawn — you survived the night.', 4);
          }
        }
      }
      game.lastPhase = phase;

      // The night's wolves arrive at dusk and stay until dawn.
      if (phase === 'dusk' || phase === 'night') {
        spawnWolves(game.wolves, nightNo);
      }

      playerUpdate(game.player, game.input, game.world, game.clock, dt, game.sound);
      wolfPackUpdate(game.wolves, game.player, game.world, game.clock, dt, game.sound);
      firesUpdate(game.world, dt, weather);
      applyFireWarmth(dt);
      if (checkWin()) endGame(true);

      // Keys: E gather / feed / repair, Q eat, Space swing, 1-6 build,
      // B cycle build, R rotate, X demolish.
      if (keyPressed(game.input, 'e')) {
        const damaged = buildingAt(game.world, game.player.x, game.player.y, 80);
        if (damaged && damaged.hp < damaged.maxHp) {
          const r = repairAt(game.player, game.world, game.sound);
          showToast(r.ok ? 'Repaired the ' + damaged.kind + '.' : 'Cannot repair: ' + r.why + '.', 2.5);
        } else if (!feedFire(game.player, game.world, game.sound)) {
          tryGather();
        }
      }
      if (keyPressed(game.input, 'q')) {
        if (playerEat(game.player, game.sound)) showToast('Ate a berry. Hunger up.', 2);
      }
      if (keyPressed(game.input, ' ')) {
        if (wolfSwing(game.wolves, game.player, game.sound)) showToast('The wolf backs off!', 2);
      }
      for (let i = 0; i < BUILD_MODES.length; i++) {
        if (keyPressed(game.input, String(i + 1))) setBuildMode(BUILD_MODES[i]);
      }
      if (keyPressed(game.input, 'b')) {
        const cur = game.buildMode ? BUILD_MODES.indexOf(game.buildMode) : -1;
        setBuildMode(BUILD_MODES[(cur + 1) % BUILD_MODES.length]);
      }
      if (keyPressed(game.input, 'r')) rotateWall();
      if (keyPressed(game.input, 'x')) {
        const r = demolishAt(game.player, game.world, game.sound);
        if (r.ok) {
          const back = Object.keys(r.refund).map((k) => '+' + r.refund[k] + ' ' + k).join(', ');
          showToast('Demolished the ' + r.building.kind + (back ? ' (' + back + ' back).' : '.'), 2.5);
        } else {
          showToast('Nothing to demolish nearby.', 2);
        }
      }
      if (game.input.mouse.clicked) {
        game.input.mouse.clicked = false;
        if (game.buildMode) tryBuildAt(game.input.mouse.clickX, game.input.mouse.clickY);
        else tryGather();
      }

      updatePrompt();
      if (game.player.hp <= 0) endGame(false);
      updateHud();
    }
    render(ctx, game, rawDt);
    requestAnimationFrame(frame);
  }

  function endGame(won) {
    if (game.state !== 'playing') return;
    game.state = won ? 'won' : 'lost';
    const p = game.player;
    const stats = won
      ? 'Three nights by the fire · signal lit · ' + p.gathered + ' gathered · ' + p.built + ' built'
      : 'The clearing keeps what it takes · ' + p.gathered + ' gathered · ' + p.built + ' built';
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
    const midNight = (day) => (day - 1) * cfg.dayLengthSec
      + cfg.dayLengthSec * (cfg.dayFrac + cfg.duskFrac + cfg.nightFrac * 0.5);
    if (name === 'day') {
      // Morning of day one, by the berry bushes, tools in hand.
      p.x = 640; p.y = 480;
      p.inv.wood = 1; p.inv.stone = 1;
    } else if (name === 'build') {
      // Midday, pockets full, a fire already burning and a camp half raised.
      game.clock.t = 55;
      p.x = 640; p.y = 480;
      p.inv.wood = 6; p.inv.stone = 4; p.inv.berry = 3;
      w.fires.push({ x: 700, y: 430, fuel: 48 });
      w.walls.push({ x: 560, y: 330, w: 68, h: 18, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' });
      w.shelters.push({ x: 600, y: 360, w: 72, h: 52, hp: cfg.durability.shelter, maxHp: cfg.durability.shelter, kind: 'shelter' });
      showToast('Campfire built — it burns one wood a minute.', 5);
    } else if (name === 'night') {
      // Deep night: the fire is the only light, the wolf circles it.
      game.clock.t = midNight(1);
      p.x = 640; p.y = 480; p.hunger = 62; p.hp = 88;
      p.inv.wood = 2; p.inv.berry = 1;
      w.fires.push({ x: 700, y: 430, fuel: 42 });
      game.wolves.push(makeWolf(880, 470));
      game.wolves[0].state = 'hunt';
      showToast('Night: stay near the fire, keep it fed, watch the wolf', 5);
    } else if (name === 'rain') {
      // Night 2, heavy rain: two wolves close in on a firelit camp.
      game.clock.t = midNight(2);
      p.x = 640; p.y = 480; p.hunger = 58; p.hp = 82; p.warmth = 64;
      p.inv.wood = 4; p.inv.stone = 2; p.inv.berry = 2;
      w.fires.push({ x: 700, y: 430, fuel: 38 });
      w.walls.push({ x: 560, y: 330, w: 68, h: 18, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' });
      w.walls.push({ x: 760, y: 330, w: 18, h: 68, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' });
      w.shelters.push({ x: 600, y: 360, w: 72, h: 52, hp: cfg.durability.shelter, maxHp: cfg.durability.shelter, kind: 'shelter' });
      w.traps.push({ x: 820, y: 520, r: 22, hp: cfg.durability.trap, maxHp: cfg.durability.trap, kind: 'trap' });
      game.wolves.push(makeWolf(900, 500));
      game.wolves.push(makeWolf(860, 380));
      game.wolves[0].state = 'windup'; game.wolves[0].windup = 3.0;
      game.wolves[1].state = 'stalk';
      showToast('Night 2 — rain. The fire burns faster; two wolves hunt.', 5);
    } else if (name === 'snow') {
      // Night 3, snowstorm: a developed camp, the signal fire lit, the
      // last wolves pressing in.
      game.clock.t = midNight(3);
      game.nightsSurvived = 2;
      p.x = 640; p.y = 480; p.hunger = 66; p.hp = 78; p.warmth = 58;
      p.inv.wood = 6; p.inv.stone = 3; p.inv.berry = 2;
      w.fires.push({ x: 700, y: 430, fuel: 46 });
      w.signalFires.push({ x: 780, y: 380, fuel: 90, hp: cfg.durability.signal, maxHp: cfg.durability.signal, kind: 'signal' });
      w.walls.push({ x: 560, y: 330, w: 68, h: 18, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' });
      w.walls.push({ x: 628, y: 330, w: 68, h: 18, hp: cfg.durability.wall, maxHp: cfg.durability.wall, kind: 'wall' });
      w.shelters.push({ x: 600, y: 360, w: 72, h: 52, hp: cfg.durability.shelter, maxHp: cfg.durability.shelter, kind: 'shelter' });
      w.chests.push({ x: 520, y: 420, w: 36, h: 26, hp: cfg.durability.chest, maxHp: cfg.durability.chest, kind: 'chest' });
      w.traps.push({ x: 820, y: 520, r: 22, hp: cfg.durability.trap, maxHp: cfg.durability.trap, kind: 'trap' });
      w.traps.push({ x: 480, y: 520, r: 22, hp: cfg.durability.trap, maxHp: cfg.durability.trap, kind: 'trap' });
      game.wolves.push(makeWolf(920, 500));
      game.wolves.push(makeWolf(880, 360));
      game.wolves.push(makeWolf(960, 420));
      game.wolves[0].state = 'windup'; game.wolves[0].windup = 3.0;
      game.wolves[1].state = 'stalk';
      game.wolves[2].state = 'hunt';
      showToast('The last night — snowstorm. Three desperate wolves.', 5);
    } else if (name === 'dawn') {
      // Dawn of day two: the night survived, the fire still burning.
      game.clock.t = cfg.dayLengthSec + cfg.dayLengthSec * (cfg.dayFrac + cfg.duskFrac + cfg.nightFrac + cfg.dawnFrac * 0.5);
      game.nightsSurvived = 1;
      p.x = 640; p.y = 480; p.hunger = 54; p.hp = 92;
      p.inv.wood = 4; p.inv.stone = 2; p.inv.berry = 2;
      w.fires.push({ x: 700, y: 430, fuel: 30 });
      game.wolves.push(makeWolf(120, 120));
      showToast('Dawn — you survived the night.', 5);
    }
    game.lastPhase = clockPhase(game.clock);
    game.lastWeather = clockWeather(game.clock);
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
      playerUpdate(p, game.input, game.world, game.clock, 0.5, game.sound);
      game.input.keys['d'] = false;
      check('player moves right', p.x > x0 && Math.abs(p.y - y0) < 1);
      const near = game.world.nodes.find((n) => n.kind === 'bush');
      p.x = near.x + 30; p.y = near.y;
      p.gatherCd = 0;
      const got = gatherAt(p, game.world, game.sound);
      check('gather gives a berry', got && got.got === 'berry' && p.inv.berry === 1);
      check('eat restores hunger', (() => { p.hunger = 40; playerEat(p, game.sound); return p.hunger > 40; })());
      p.inv.wood = 3; p.inv.stone = 2;
      p.x = 640; p.y = 400; // stand at the build point: builds are range-limited
      const built = buildCampfire(p, game.world, 640, 400, game.sound);
      check('campfire builds', built.ok && game.world.fires.length === 1);
      p.inv.wood = 4;
      p.x = 500; p.y = 300;
      const wall = buildWall(p, game.world, 500, 300, game.sound);
      check('wall builds', wall.ok && game.world.walls.length === 1);
      // The clock is at night now; the wolf pack hunts. Move the player
      // away from the campfire first, or the wolf just circles the fire.
      p.x = 300; p.y = 500;
      game.clock.t = EMBERWOOD_CONFIG.dayLengthSec * 0.85;
      check('clock reaches night', clockPhase(game.clock) === 'night');
      game.wolves.push(makeWolf(p.x + 100, p.y));
      const wolf = game.wolves[0];
      const hp0 = p.hp;
      for (let i = 0; i < 240; i++) wolfPackUpdate(game.wolves, p, game.world, game.clock, 1 / 60, game.sound);
      check('wolf closes in at night', Math.hypot(wolf.x - p.x, wolf.y - p.y) < 100);
      check('wolf bite hurts', p.hp < hp0);
      const swung = wolfSwing(game.wolves, p, game.sound);
      check('swing drives the wolf back', swung && wolf.fear > 0);
      // The telegraph: a wolf close to the player crouches before it lunges.
      wolf.x = p.x + 60; wolf.y = p.y; wolf.fear = 0; wolf.biteCd = 0; wolf.state = 'hunt';
      wolfPackUpdate(game.wolves, p, game.world, game.clock, 1 / 60, game.sound);
      check('wolf telegraphs its attack', wolf.state === 'windup' && wolf.windup > 0);
      // Vertical wall, checked AFTER the wolf tests: a wall is supposed to
      // block the wolf, so building one first would spoil the chase checks.
      let vx = 0, vy = 0;
      outer: for (let gx = 500; gx <= 900; gx += 50) {
        for (let gy = 200; gy <= 500; gy += 50) {
          if (!worldBlockedAt(game.world, gx, gy, 40)) { vx = gx; vy = gy; break outer; }
        }
      }
      check('clear spot found for vertical wall', vx !== 0);
      p.inv.wood = 4;
      p.x = vx; p.y = vy;
      const vwall = buildWall(p, game.world, vx, vy, game.sound, true);
      check('vertical wall builds', vwall.ok && game.world.walls.length === 2);
      const vw = game.world.walls[1];
      check('vertical wall is 18x68', vw && vw.w === 18 && vw.h === 68);
      check('vertical wall blocks', worldBlockedAt(game.world, vx, vy, 10));
      check('hunger drains', (() => { const h = p.hunger; playerUpdate(p, game.input, game.world, game.clock, 5, game.sound); return p.hunger < h; })());
      check('berries regrow at dawn', (() => { regrowAtDawn(game.world); return game.world.nodes.some((n) => n.kind === 'bush' && n.yields > 0); })());
      // --- The Long Night systems ---
      // Warmth falls at night and comes back by a lit fire.
      game.clock.t = EMBERWOOD_CONFIG.dayLengthSec * 0.85; // night 1
      p.warmth = 80; p.x = 200; p.y = 200; p.hp = 100; p.hunger = 80;
      playerUpdate(p, game.input, game.world, game.clock, 10, game.sound);
      check('warmth drains at night', p.warmth < 80);
      p.x = 640; p.y = 400; // beside the campfire at (640, 400)
      p.warmth = 50;
      playerUpdate(p, game.input, game.world, game.clock, 5, game.sound);
      check('fire restores warmth', p.warmth > 50);
      // A shelter keeps the rain off: under it, warmth rises even in rain.
      // Find a clear spot for it first, so a stray tree cannot spoil it.
      game.clock.t = EMBERWOOD_CONFIG.dayLengthSec + EMBERWOOD_CONFIG.dayLengthSec * 0.85; // night 2, rain
      check('night 2 weather is rain', clockWeather(game.clock) === 'rain');
      let sx = 0, sy = 0;
      outer2: for (let gx = 150; gx <= 900; gx += 50) {
        for (let gy = 150; gy <= 550; gy += 50) {
          if (!worldBlockedAt(game.world, gx, gy, 45)) { sx = gx; sy = gy; break outer2; }
        }
      }
      check('clear spot found for shelter', sx !== 0);
      p.inv.wood = 6;
      p.x = sx; p.y = sy;
      const sh = buildShelter(p, game.world, sx, sy, game.sound);
      check('shelter builds', sh.ok && game.world.shelters.length === 1);
      p.x = sx; p.y = sy; p.warmth = 40;
      playerUpdate(p, game.input, game.world, game.clock, 5, game.sound);
      check('shelter restores warmth in rain', p.warmth > 40);
      // A spike trap hurts a wolf that steps on it.
      p.inv.wood = 3; p.inv.stone = 1;
      p.x = 300; p.y = 300;
      const tr = buildTrap(p, game.world, 300, 300, game.sound);
      check('trap builds', tr.ok && game.world.traps.length === 1);
      const w2 = makeWolf(300, 300);
      const hpBefore = w2.hp;
      game.wolves.push(w2);
      wolfPackUpdate(game.wolves, p, game.world, game.clock, 1 / 60, game.sound);
      check('trap hurts the wolf', w2.hp < hpBefore && w2.fear > 0);
      // A chest raises the carry cap.
      const capBefore = carryCap(p, game.world).wood;
      p.inv.wood = 5; p.inv.stone = 2;
      p.x = 400; p.y = 400;
      const ch = buildChest(p, game.world, 400, 400, game.sound);
      check('chest builds', ch.ok && game.world.chests.length === 1);
      check('chest raises carry cap', carryCap(p, game.world).wood > capBefore);
      // Pockets fill up: gathering past the cap is refused.
      p.inv.wood = carryCap(p, game.world).wood;
      const tree = game.world.nodes.find((n) => n.kind === 'tree' && n.yields > 0);
      p.x = tree.x + 30; p.y = tree.y; p.gatherCd = 0;
      const full = gatherAt(p, game.world, game.sound);
      check('pockets fill at the cap', full && full.full === true);
      // Durability: a wall wears, and one wood mends it.
      const w0 = game.world.walls[0];
      w0.hp = 20;
      p.x = w0.x + w0.w / 2; p.y = w0.y + w0.h / 2 + 40; p.inv.wood = 2;
      const rep = repairAt(p, game.world, game.sound);
      check('repair mends a wall', rep.ok && w0.hp > 20 && p.inv.wood === 1);
      // Demolition takes the building down and pays half back.
      const wallsBefore = game.world.walls.length;
      const woodBefore = p.inv.wood;
      const dem = demolishAt(p, game.world, game.sound);
      check('demolish removes the wall', dem.ok && game.world.walls.length === wallsBefore - 1);
      check('demolish refunds half the wood', p.inv.wood === woodBefore + 2);
      // The signal fire is the last night's objective.
      game.clock.t = 2 * EMBERWOOD_CONFIG.dayLengthSec + 10; // day 3
      check('day 3 weather is overcast', clockWeather(game.clock) === 'overcast');
      p.inv.wood = 8; p.inv.stone = 4; p.x = 640; p.y = 500;
      const sig = buildSignalFire(p, game.world, 640, 500, game.sound, 3);
      check('signal fire builds on night 3', sig.ok && game.world.signalFires.length === 1);
      game.nightsSurvived = 3;
      check('signal fire lit counts as win', checkWin() === true);
      // THE EXPLOIT FIX: a starving player by a lit fire still loses health.
      // Fire healing must not cancel starvation damage.
      p.hunger = 0; p.hp = 50; p.warmth = 80;
      p.x = 640; p.y = 400; // beside the lit campfire
      playerUpdate(p, game.input, game.world, game.clock, 5, game.sound);
      applyFireWarmth(5);
      check('fire does not out-heal starvation', p.hp < 50);
      // Night 3 is a snowstorm with three wolves.
      game.clock.t = 2 * EMBERWOOD_CONFIG.dayLengthSec + EMBERWOOD_CONFIG.dayLengthSec * 0.85;
      check('night 3 weather is snow', clockWeather(game.clock) === 'snow');
      check('night 3 sends three wolves', wolvesForNight(3) === 3);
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
  window.__emberwood = {
    game, stageShot, selftest, showToast,
    BUILD_MODES, checkWin, signalFireLit, applyFireWarmth,
  };

  if (shot) stageShot(shot);
  if (runSelftest) selftest();
  refreshBuildButtons();
  updateHud();
  requestAnimationFrame(frame);
})();

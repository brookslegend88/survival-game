// Emberwood clock: one repeating day. The phase drives the sky, the wolf,
// and the fireflies; the light level is smooth, never a jump, so dusk and
// dawn read as a slow change rather than a cut.
function makeClock() {
  return { t: 0 }; // seconds since the game began
}

function clockPhase(clock) {
  const cfg = EMBERWOOD_CONFIG;
  const cyc = clock.t % cfg.dayLengthSec;
  const f = cyc / cfg.dayLengthSec;
  if (f < cfg.dayFrac) return 'day';
  if (f < cfg.dayFrac + cfg.duskFrac) return 'dusk';
  if (f < cfg.dayFrac + cfg.duskFrac + cfg.nightFrac) return 'night';
  return 'dawn';
}

function clockDay(clock) {
  return Math.floor(clock.t / EMBERWOOD_CONFIG.dayLengthSec) + 1;
}

// 1 is full daylight, 0 is the darkest hour. Eased at both ends of dusk and
// dawn so the light fades instead of snapping.
function clockLight(clock) {
  const cfg = EMBERWOOD_CONFIG;
  const cyc = clock.t % cfg.dayLengthSec;
  const f = cyc / cfg.dayLengthSec;
  const duskStart = cfg.dayFrac;
  const nightStart = cfg.dayFrac + cfg.duskFrac;
  const dawnStart = nightStart + cfg.nightFrac;
  const ease = (x) => x * x * (3 - 2 * x);
  if (f < duskStart) return 1;
  if (f < nightStart) return 1 - ease((f - duskStart) / cfg.duskFrac) * 0.85;
  if (f < dawnStart) return 0.15;
  return 0.15 + ease((f - dawnStart) / cfg.dawnFrac) * 0.85;
}

// Seconds of daylight left before dusk, for the HUD's warning.
function clockDaylightLeft(clock) {
  const cfg = EMBERWOOD_CONFIG;
  const cyc = clock.t % cfg.dayLengthSec;
  const duskAt = cfg.dayFrac * cfg.dayLengthSec;
  return Math.max(0, duskAt - cyc);
}

// A 0..1 dial position for the HUD's sun-and-moon arc.
function clockDial(clock) {
  return (clock.t % EMBERWOOD_CONFIG.dayLengthSec) / EMBERWOOD_CONFIG.dayLengthSec;
}

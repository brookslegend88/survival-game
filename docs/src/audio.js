// Emberwood sound: every effect is a small WebAudio gesture, no files.
// The context is created on the first user gesture (the Begin button), so
// the page never tries to play before the player has said hello.
function makeSound() {
  return { ctx: null, enabled: true, master: null };
}

function soundEnsure(sound) {
  if (sound.ctx) return sound.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    sound.ctx = new Ctx();
    sound.master = sound.ctx.createGain();
    sound.master.gain.value = 0.5;
    sound.master.connect(sound.ctx.destination);
  } catch (err) {
    sound.ctx = null;
  }
  return sound.ctx;
}

function soundTone(sound, freq, dur, type, vol, slideTo) {
  if (!sound.enabled) return;
  const ctx = soundEnsure(sound);
  if (!ctx || ctx.state === 'suspended') return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(sound.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function soundGather(sound) { soundTone(sound, 620, 0.12, 'triangle', 0.16, 880); }
function soundChop(sound) { soundTone(sound, 190, 0.09, 'square', 0.10, 120); }
function soundBuild(sound) {
  soundTone(sound, 140, 0.16, 'sine', 0.20, 70);
  soundTone(sound, 90, 0.22, 'triangle', 0.14, 55);
}
function soundEat(sound) { soundTone(sound, 440, 0.10, 'sine', 0.14, 660); }
function soundHurt(sound) { soundTone(sound, 160, 0.25, 'sawtooth', 0.16, 60); }
function soundGrowl(sound) { soundTone(sound, 70, 0.7, 'sawtooth', 0.10, 48); }
function soundSwing(sound) { soundTone(sound, 300, 0.10, 'sine', 0.10, 140); }
function soundDawn(sound) {
  soundTone(sound, 523, 0.5, 'sine', 0.12);
  setTimeout(() => soundTone(sound, 659, 0.5, 'sine', 0.12), 180);
  setTimeout(() => soundTone(sound, 784, 0.7, 'sine', 0.12), 360);
}
function soundClick(sound) { soundTone(sound, 520, 0.06, 'sine', 0.10); }

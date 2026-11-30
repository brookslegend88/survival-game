// Emberwood sound: every effect is a small WebAudio gesture, no files.
// The context is created on the first user gesture (the Begin button), so
// the page never tries to play before the player has said hello.
function makeSound() {
  return { ctx: null, enabled: true, master: null, rain: null, rainGain: null };
}

function soundEnsure(sound) {
  if (sound.ctx) return sound.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    sound.ctx = new Ctx();
    sound.master = sound.ctx.createGain();
    sound.master.gain.value = 0.5;
    sound.master.connect(sound.ctx.destination);
    // Rain ambience: a looped noise buffer through a lowpass, silent until
    // the weather calls for it.
    const len = sound.ctx.sampleRate * 2;
    const buf = sound.ctx.createBuffer(1, len, sound.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish noise
      data[i] = last * 3.5;
    }
    const src = sound.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filt = sound.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 900;
    sound.rainGain = sound.ctx.createGain();
    sound.rainGain.gain.value = 0;
    src.connect(filt);
    filt.connect(sound.rainGain);
    sound.rainGain.connect(sound.master);
    src.start();
    sound.rain = src;
  } catch (err) {
    sound.ctx = null;
  }
  return sound.ctx;
}

// Rain on or off: a soft hush under the game, never a file.
function soundRain(sound, on) {
  if (!sound.enabled) return;
  const ctx = soundEnsure(sound);
  if (!ctx || !sound.rainGain || ctx.state === 'suspended') return;
  sound.rainGain.gain.linearRampToValueAtTime(on ? 0.06 : 0, ctx.currentTime + 0.8);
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
function soundTrap(sound) {
  soundTone(sound, 1200, 0.05, 'square', 0.14, 300);
  soundTone(sound, 220, 0.14, 'sawtooth', 0.12, 90);
}
function soundRepair(sound) {
  soundTone(sound, 300, 0.08, 'triangle', 0.14, 420);
  setTimeout(() => soundTone(sound, 380, 0.08, 'triangle', 0.12, 520), 90);
}
function soundDemolish(sound) {
  soundTone(sound, 240, 0.18, 'sawtooth', 0.12, 70);
  soundTone(sound, 120, 0.22, 'square', 0.10, 50);
}
function soundSignal(sound) {
  soundTone(sound, 180, 0.5, 'sine', 0.16, 520);
  soundTone(sound, 90, 0.7, 'triangle', 0.12, 260);
}
function soundCold(sound) { soundTone(sound, 90, 0.4, 'sine', 0.08, 60); }

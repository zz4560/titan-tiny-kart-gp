// Synthesised WebAudio sounds — no audio files, no network.
// Starts only on a user gesture (browser autoplay rules).

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Engine: a sawtooth whose pitch follows speed.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 60;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + Math.abs(speedRatio) * 165, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + Math.abs(speedRatio) * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.2, freq = 800, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.12); },
  countBeep() { tone(440, 0.16, 'square', 0.12); },
  goBeep() { tone(880, 0.4, 'square', 0.16); },
  pickup() { tone(740, 0.09, 'triangle', 0.16); tone(1108, 0.14, 'triangle', 0.16, null, 0.07); },
  grow() { tone(160, 0.45, 'sawtooth', 0.14, 520); noise(0.3, 0.06, 500); },
  shrink() { tone(900, 0.4, 'sine', 0.16, 240); },
  boost() { noise(0.45, 0.16, 2400); tone(300, 0.4, 'sawtooth', 0.08, 900); },
  smash() { noise(0.35, 0.3, 900); tone(90, 0.3, 'sine', 0.28, 45); },
  crash() { noise(0.22, 0.22, 700); tone(140, 0.2, 'square', 0.1, 70); },
  squish() { tone(500, 0.25, 'sine', 0.2, 120); },
  spin() { tone(700, 0.5, 'triangle', 0.14, 180); },
  shield() { tone(520, 0.2, 'sine', 0.14, 780); },
  shieldPop() { tone(980, 0.18, 'sine', 0.18, 420); },
  hop() { tone(320, 0.22, 'sine', 0.15, 760); },
  swap() { tone(500, 0.3, 'sine', 0.14, 1000); tone(1000, 0.3, 'sine', 0.1, 500, 0.05); },
  anchor() { tone(220, 0.4, 'triangle', 0.16, 110); },
  lap() { tone(784, 0.12, 'triangle', 0.16); tone(1046, 0.2, 'triangle', 0.16, null, 0.1); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone(f, 0.28, 'triangle', 0.18, null, i * 0.14));
  },
  sad() { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, null, i * 0.18)); },
};

// 8-bit sound effects, synthesized live with Web Audio (no audio files, works offline).
// iPhone: sounds start after the first tap, and the silent switch mutes them.

import * as store from './store.js';

let ctx = null, master = null, noiseBuf = null;
let enabled = store.pref('sound', true) !== false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// unlock audio on the first touch (iOS needs a user gesture)
const unlock = () => {
  const c = ac();
  if (c) {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start(0);
  }
  window.removeEventListener('touchstart', unlock, true);
  window.removeEventListener('pointerdown', unlock, true);
};
window.addEventListener('touchstart', unlock, true);
window.addEventListener('pointerdown', unlock, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
});

export const isOn = () => enabled;
export function setOn(v) {
  enabled = !!v;
  store.setPref('sound', enabled);
  if (enabled) sfx.toggle();
}

/** One chiptune note. f2 = slide target. */
function tone(f, { t = 0, dur = 0.1, type = 'square', vol = 0.5, f2 = null, attack = 0.004 } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + t;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Filtered noise burst (hits, whooshes, explosions). */
function noise({ t = 0, dur = 0.2, vol = 0.5, type = 'lowpass', freq = 2000, freq2 = null, q = 0.8 } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + t;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t0);
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t0, Math.random() * 0.5);
  s.stop(t0 + dur + 0.02);
}

const N = { C4: 262, E4: 330, G4: 392, A4: 440, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047, E6: 1319, G6: 1568 };

let lastCoin = -1;
const play = fn => (...a) => { if (enabled) { try { fn(...a); } catch (_) { /* never break the app for a sound */ } } };

export const sfx = {
  tap: play(() => tone(880, { dur: 0.035, vol: 0.18 })),
  key: play(() => tone(620 + Math.random() * 60, { dur: 0.04, vol: 0.2, type: 'square' })),
  tab: play(() => { tone(N.C5, { dur: 0.05, vol: 0.22 }); tone(N.G5, { t: 0.05, dur: 0.07, vol: 0.22 }); }),
  toggle: play(() => { tone(N.E5, { dur: 0.05, vol: 0.25 }); tone(N.A5, { t: 0.05, dur: 0.08, vol: 0.25 }); }),
  error: play(() => { tone(160, { dur: 0.08, vol: 0.3 }); tone(120, { t: 0.1, dur: 0.12, vol: 0.3 }); }),
  // single coin "bling" (throttled so a coin shower does not clip)
  coin: play(() => {
    const c = ac();
    if (!c || c.currentTime - lastCoin < 0.045) return;
    lastCoin = c.currentTime;
    tone(N.B5, { dur: 0.06, vol: 0.22 });
    tone(N.E6, { t: 0.06, dur: 0.16, vol: 0.22 });
  }),
  income: play(() => [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, { t: i * 0.07, dur: i === 3 ? 0.3 : 0.08, vol: 0.28 }))),
  expense: play(() => {
    noise({ dur: 0.35, vol: 0.25, type: 'bandpass', freq: 600, freq2: 3500, q: 1.5 });
    tone(700, { t: 0.05, dur: 0.3, f2: 180, vol: 0.2 });
  }),
  flap: play(() => noise({ dur: 0.05, vol: 0.12, type: 'highpass', freq: 3000 })),
  hop: play(() => tone(380, { dur: 0.14, f2: 950, vol: 0.22 })),
  open: play(() => tone(300, { dur: 0.1, f2: 520, vol: 0.15, type: 'triangle' })),
  poof: play(() => noise({ dur: 0.25, vol: 0.3, type: 'highpass', freq: 1500, freq2: 400 })),
  sparkle: play(() => [N.G5, N.C6, N.E6, N.G6].forEach((f, i) => tone(f, { t: i * 0.05, dur: 0.09, vol: 0.14, type: 'triangle' }))),
  hit: play(() => {
    noise({ dur: 0.16, vol: 0.55, freq: 1800, freq2: 200 });
    tone(220, { dur: 0.18, f2: 55, vol: 0.4 });
    tone(N.E6, { t: 0.02, dur: 0.06, vol: 0.12 });
  }),
  defeat: play(() => {
    noise({ dur: 0.7, vol: 0.6, freq: 2500, freq2: 80 });
    tone(150, { dur: 0.5, f2: 40, vol: 0.35 });
    [N.G4, N.C5, N.E5, N.G5, N.E5, N.G5].forEach((f, i) =>
      tone(f, { t: 0.45 + i * 0.09, dur: i === 5 ? 0.4 : 0.09, vol: 0.28 }));
  }),
  victory: play(() => {
    const mel = [[N.G4, 0.1], [N.C5, 0.1], [N.E5, 0.1], [N.G5, 0.22], [N.E5, 0.1], [N.G5, 0.1], [N.A5, 0.22], [N.F5, 0.1], [N.A5, 0.1], [N.C6, 0.7]];
    let t = 0;
    for (const [f, d] of mel) {
      tone(f, { t, dur: d * 0.95, vol: 0.3 });
      tone(f / 2, { t, dur: d * 0.95, vol: 0.18, type: 'triangle' });
      t += d;
    }
    [N.C6, N.E6, N.G6].forEach((f, i) => tone(f, { t: t + i * 0.06, dur: 0.5, vol: 0.12, type: 'triangle' }));
  }),
};

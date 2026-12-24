'use strict';
// Subtle procedural WebAudio micro-sounds (zero external audio files).
// Controlled by Settings > Sounds ('on' | 'off', stored in localStorage under 'RE4_sfx').
const sfx = (() => {
  const KEY = 'RE4_sfx';
  let mode = 'on';
  try { mode = localStorage.getItem(KEY) || 'on'; } catch { /* ignore */ }
  let ctx = null;
  function ac() {
    if (mode !== 'on') return null;
    try {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  }
  function tone(f1, f2, dur, vol, type = 'triangle', delay = 0) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t0);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.01);
  }
  return {
    mode: () => mode,
    setMode(v) { mode = v === 'off' ? 'off' : 'on'; try { localStorage.setItem(KEY, mode); } catch { /* ignore */ } },
    select() { tone(520, 340, 0.045, 0.035, 'triangle'); },
    move() { tone(190, 95, 0.07, 0.055, 'sine'); tone(320, 180, 0.04, 0.025, 'triangle', 0.01); },
    rotate() { tone(740, 480, 0.04, 0.032, 'square'); },
    swap() { tone(360, 520, 0.05, 0.035, 'triangle'); tone(520, 680, 0.06, 0.032, 'triangle', 0.045); },
    upgrade() { tone(523, 523, 0.09, 0.035, 'triangle'); tone(784, 784, 0.14, 0.032, 'sine', 0.055); },
    save() { tone(440, 440, 0.08, 0.04, 'triangle'); tone(659, 659, 0.15, 0.04, 'triangle', 0.075); },
    err() { tone(160, 110, 0.1, 0.045, 'sawtooth'); },
  };
})();

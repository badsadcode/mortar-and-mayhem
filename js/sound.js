'use strict';
/* Mortar & Mayhem - sound. Everything is synthesised with WebAudio: no audio files to load.
   Browsers only allow audio after a user gesture, so main.js calls sound.unlock() on the first click. */
const sound = (() => {
  let ac = null, master = null, on = true;
  function get() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination); }
      catch (e) { return null; }
    }
    return on ? ac : null;
  }
  // Burst of filtered noise that fades out: explosions, splashes, rumbles
  function noise(dur, freq, vol, type = 'lowpass') {
    const a = get(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f).connect(g).connect(master); src.start();
  }
  // A pitched tone sliding from f0 to f1, optionally wobbling (vib = [rate Hz, depth Hz])
  function tone(f0, f1, dur, type, vol, delay = 0, vib = null, cutoff = 4000) {
    const a = get(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = vib[0]; lg.gain.value = vib[1]; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  return {
    unlock() { const a = get(); if (a && a.state === 'suspended') a.resume(); },
    toggle() { on = !on; return on; },
    fire(big, quiet) { noise(0.18, big ? 500 : 900, quiet ? 0.1 : 0.25); tone(big ? 70 : 120, 30, 0.3, 'sine', quiet ? 0.12 : 0.25); },
    boom(big) { noise(big ? 1.1 : 0.6, big ? 600 : 1000, big ? 0.7 : 0.45); tone(90, 28, 0.4, 'sine', big ? 0.8 : 0.5); },
    splash(big) { noise(big ? 0.6 : 0.35, 1800, 0.25, 'highpass'); },
    rumble() { noise(1.2, 220, 0.6); },
    clunk() { noise(0.12, 400, 0.35); tone(140, 60, 0.15, 'sine', 0.35); },
    clang() { tone(660, 500, 0.25, 'square', 0.12); noise(0.3, 3000, 0.2, 'highpass'); },
    nope() { tone(150, 120, 0.14, 'square', 0.07); },
    tick() { tone(900, 900, 0.03, 'square', 0.04); },
    baa() { const p = 380 + Math.random() * 120; tone(p, p * 0.85, 0.55, 'sawtooth', 0.1, 0, [9, 28], 1600); },
    sink() { tone(420, 70, 1.2, 'sine', 0.2); for (let i = 0; i < 4; i++) tone(600 + i * 90, 900, 0.06, 'sine', 0.06, 0.3 + i * 0.18); },
    horn() { tone(392, 392, 0.14, 'square', 0.08, 0, null, 1800); tone(523, 523, 0.3, 'square', 0.08, 0.14, null, 1800); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, 'square', 0.07, i * 0.11, null, 2200)); },
    trombone() { [392, 370, 349].forEach((f, i) => tone(f, f * 0.98, 0.42, 'sawtooth', 0.14, i * 0.45, null, 900));
      tone(330, 300, 1.3, 'sawtooth', 0.14, 1.35, [6, 9], 900); },
  };
})();

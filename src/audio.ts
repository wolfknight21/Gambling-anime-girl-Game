// Efectos de sonido y música de fondo, generados con Web Audio (sin archivos de audio).
let ac: AudioContext | null = null;
const ctx = () => (ac ??= new AudioContext());

export function tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.12, slide = 0) {
  try {
    const a = ctx(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d);
  } catch {}
}

export const sfx = {
  gulp: () => { tone(300, 0.12, 'sine', 0.15, 0.5); setTimeout(() => tone(260, 0.12, 'sine', 0.15, 0.5), 130); },
  bad: () => tone(180, 0.5, 'sawtooth', 0.1, 0.4),
  ok: () => { tone(660, 0.1, 'triangle'); setTimeout(() => tone(880, 0.15, 'triangle'), 90); },
  item: () => tone(990, 0.2, 'triangle', 0.1, 1.5),
  click: () => tone(520, 0.05, 'square', 0.04),
};

const mf = (n: number) => 440 * 2 ** ((n - 69) / 12);
let mus: { m: GainNode; timer: number } | null = null;

// Loop de bar oscuro en La menor: acordes, bajo, hi-hat y una melodía aleatoria
export function musicStart() {
  try {
    const a = ctx(); a.resume(); if (mus) return;
    const m = a.createGain(); m.gain.value = 0.55; m.connect(a.destination);
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(m);
    const nb = a.createBuffer(1, a.sampleRate * 0.05, a.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
    const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; hp.connect(m);
    const note = (f: number, t: number, d: number, type: OscillatorType, v: number, dest: AudioNode) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(dest); o.start(t); o.stop(t + d + 0.05);
    };
    const hat = (t: number) => { const s = a.createBufferSource(), g = a.createGain(); s.buffer = nb; g.gain.value = 0.12; s.connect(g).connect(hp); s.start(t); };
    const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 56, 59]], spb = 60 / 84 / 2;
    let next = a.currentTime + 0.1, step = 0;
    mus = { m, timer: window.setInterval(() => {
      while (next < a.currentTime + 0.4) {
        const bar = Math.floor(step / 8) % 4, b = step % 8, ch = CH[bar];
        if (!b) ch.forEach((n) => note(mf(n), next, spb * 8, 'sawtooth', 0.03, lp));
        if (b === 0 || b === 3 || b === 4) note(mf(ch[0] - 24), next, spb * 2.5, 'triangle', 0.22, m);
        if (b % 2) hat(next);
        if (Math.random() < 0.55) note(mf(ch[(b * 2 + bar) % 3] + 12 + (b > 5 ? 12 : 0)), next, spb * 1.2, 'sine', 0.06, m);
        next += spb; step++;
      }
    }, 100) };
  } catch {}
}
export function musicStop() { if (mus) { clearInterval(mus.timer); mus.m.disconnect(); mus = null; } }

import { PREF_SOUND_KEY } from './config.js';

let soundEnabled = true;
try {
  const saved = localStorage.getItem(PREF_SOUND_KEY);
  if (saved !== null) soundEnabled = saved === 'true';
} catch (_) {}

let ctx = null;

function getCtx() {
  if (!soundEnabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function playTone(freq, dur, type = 'sine', gainVal = 0.06, delay = 0) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function toggleSound() {
  soundEnabled = !soundEnabled;
  try { localStorage.setItem(PREF_SOUND_KEY, String(soundEnabled)); } catch (_) {}
  if (soundEnabled) soundFX.playSoftClick();
  return soundEnabled;
}

export const soundFX = {
  playKeyNote(index = 0) {
    const notes = [392.0, 440.0, 493.88, 587.33, 659.25];
    playTone(notes[index % notes.length], 0.2, 'sine', 0.05);
  },
  playUnlockHarp() {
    [329.63, 392.0, 493.88, 659.25].forEach((n, i) => playTone(n, 0.75, 'sine', 0.05, i * 0.075));
  },
  playSoftClick() {
    playTone(540, 0.055, 'sine', 0.03);
  },
  playWaxPop() {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  },
  playPaperRustle() {
    const c = getCtx();
    if (!c) return;
    const len = Math.floor(c.sampleRate * 0.22);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1600;
    const gain = c.createGain();
    gain.gain.value = 0.07;
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
  },
  playSparkle() {
    [783.99, 1046.5, 1318.5].forEach((n, i) => playTone(n, 0.24, 'sine', 0.04, i * 0.05));
  },
  playWhoosh() {
    this.playPaperRustle();
    playTone(440.0, 0.35, 'triangle', 0.04, 0.06);
    playTone(659.25, 0.45, 'sine', 0.045, 0.14);
  },
  playHeartbeat() {
    playTone(58, 0.14, 'sine', 0.22, 0);
    playTone(50, 0.18, 'sine', 0.18, 0.17);
  },
  playKissSmooch() {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(1080, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.2);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  },
  playBurnCrackle() {
    const c = getCtx();
    if (!c) return;
    const len = Math.floor(c.sampleRate * 1.25);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      const crackle = Math.random() > 0.992 ? (Math.random() * 2 - 1) * 1.5 : (Math.random() * 2 - 1) * 0.2;
      data[i] = crackle * env;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    const gain = c.createGain();
    gain.gain.value = 0.14;
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
  },
  playPurr() {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(26, now);
    lfo.frequency.setValueAtTime(2.1, now);
    lfoGain.gain.setValueAtTime(0.025, now);
    gain.gain.setValueAtTime(0.035, now);
    lfo.connect(lfoGain).connect(gain.gain);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    osc.connect(filter).connect(gain).connect(c.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 1.1);
    lfo.stop(now + 1.1);
  },
};

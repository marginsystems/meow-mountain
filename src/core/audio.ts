// Unified procedural Web Audio SFX engine with mute control (routed cleanly through OWA's audio shim)
let audioCtx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let muted = false;

try {
  muted = window.localStorage?.getItem('mm_muted') === '1';
} catch {
  muted = false;
}

const muteListeners: Array<(isMuted: boolean) => void> = [];

export const isMuted = (): boolean => muted;

export const onMuteChange = (fn: (isMuted: boolean) => void) => {
  muteListeners.push(fn);
};

export const setMuted = (next: boolean) => {
  muted = next;
  try {
    window.localStorage?.setItem('mm_muted', muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  if (sfxGain && audioCtx) {
    sfxGain.gain.setValueAtTime(muted ? 0 : 1, audioCtx.currentTime);
  }
  for (const fn of muteListeners) {
    fn(muted);
  }
};

export const toggleMuted = (): boolean => {
  setMuted(!muted);
  return muted;
};

function ensureAudio(): { ctx: AudioContext; gain: GainNode } | null {
  try {
    if (!audioCtx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
      sfxGain = audioCtx.createGain();
      sfxGain.gain.value = muted ? 0 : 1;
      sfxGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => undefined);
    }
    return sfxGain ? { ctx: audioCtx, gain: sfxGain } : null;
  } catch {
    return null;
  }
}

// Sound player
export const playSound = (f: (i: number) => number, samples = 96e3) => {
  if (muted) return;
  const audio = ensureAudio();
  if (!audio) return;
  const { ctx, gain } = audio;
  const m = ctx.createBuffer(1, samples, 48e3);
  const b = m.getChannelData(0);
  for (let i = samples; i--;) b[i] = f(i);
  const s = ctx.createBufferSource();
  s.buffer = m;
  s.connect(gain);
  s.start();
};

export const step = (length = 1) => playSound((i: number) => {
  const n = 2e3 * length;
  return i > n ? 0 : 0.15 * (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
}, Math.ceil(2e3 * length) + 64);

export const attack5 = () => playSound((i: number) => {
  const n = 29e3;
  if (i > n) return 0;
  const decay = i > n * 0.6 ? Math.pow(0.9999, i - n * 0.6) : 1;
  const phase = 5 * Math.sin(5 * Math.round((5 * i) / n));
  return decay * 0.2 * Math.sin(i / (30 - phase) + Math.random()) * (8000 - (i % 6000)) / 5000;
}, 30e3);

export const attack = () => playSound((i: number) => {
  const n = 10e3;
  if (i > n) return 0;
  const phase = 5 * Math.sin(5 * Math.round((5 * i) / n));
  return Math.pow(0.998, i / 10) * 0.2 * Math.sin(i / (40 - phase) + Math.random()) * (8000 - (i % 6000)) / 5000;
}, 11e3);

export const repair = (pitch: number) => playSound((i: number) => {
  return Math.sin(i / (21 - pitch) + Math.sin(i / 2000) * 5) * Math.exp(-i / 4000) * (i / 96000) * 9;
}, 40e3);

export const highRepair = (pitch: number) => playSound((i: number) => {
  const freq = 80 * Math.pow(2, -pitch / 12);
  const phase = (i * 2 * Math.PI) / freq + Math.sin(i / 1800) * 4;
  const fundamental = Math.sin(phase);
  const octave = Math.sin(phase * 2) * 0.5;
  const fifth = Math.sin(phase * 3) * 0.3;
  const octave2 = Math.sin(phase * 4) * 0.2;
  return (fundamental + octave + fifth + octave2) * Math.exp(-i / 6000) * (i / 96000) * 6;
}, 48e3);

export const hissAndSpit = () => playSound((i: number) => {
  const n = 10e3;
  if (i > n) return 0;
  const q = (n - i) / n;
  return ((Math.random() * 2 - 1) * Math.sin(i * 0.003) * 0.6 + Math.sin(i / (15 + Math.sin(i / 500) * 8)) * Math.exp(-i / 2000) * 0.4) * q * q * 0.3;
}, 11e3);

export const heal = () => playSound((i: number) => {
  const n = 6e3;
  if (i > n) return 0;
  const q = (n - i) / n;
  return 0.5 * Math.sin(i * 0.01 * Math.sin(0.007 * i + Math.sin(i / 1200)) + Math.sin(i / 800)) * q * q;
}, 7e3);

export const exorcise = () => {
  const x = ~(Math.random() * 1000);
  return playSound((i: number) => {
    return Math.sin(i / (10 + i / 8000 - i / 12000) & (x + Math.sin(i / 2000) * 5)) * Math.exp(-i / 4000) * (i / 96000) * 9;
  }, 36e3);
};

/** Soft two-note chime for starting a run or advancing dialog. */
export const menuConfirm = () => playSound((i: number) => {
  const n = 7200;
  if (i > n) return 0;
  const f = i < 3200 ? 523.25 : 659.25;
  const env = Math.exp(-(i % 3200) / 1400) * ((n - i) / n);
  return 0.14 * (Math.sin((2 * Math.PI * f * i) / 48000) + 0.3 * Math.sin((4 * Math.PI * f * i) / 48000)) * env;
}, 7500);

/** Bright mystical arpeggio chime on altar restoration or big bonus. */
export const scoreChime = () => playSound((i: number) => {
  const n = 18000;
  if (i > n) return 0;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const idx = Math.min(3, Math.floor(i / 4000));
  const local = i - idx * 4000;
  const env = Math.exp(-local / 2200) * ((n - i) / n);
  return 0.16 * Math.sin((2 * Math.PI * notes[idx] * i) / 48000) * env;
}, 18500);

/** Shimmering mystical charge when cornered cat activates the pentagram. */
export const pentagramCharge = () => playSound((i: number) => {
  const n = 14000;
  if (i > n) return 0;
  const progress = i / n;
  const freq = 220 + progress * 660;
  const env = Math.sin(Math.PI * progress) * 0.18;
  return (Math.sin((2 * Math.PI * freq * i) / 48000) + 0.4 * Math.sin((3 * Math.PI * freq * i) / 48000)) * env;
}, 14500);

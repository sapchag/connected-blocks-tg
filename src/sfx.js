// Процедурные звуки и вибрация — порт scripts/sfx.gd на WebAudio.
// Звуки синтезируются в PCM при первом жесте (AudioContext требует жеста пользователя).

const SAMPLE_RATE = 22050;
const MASTER_VOLUME_DB = -4.0;
const MASTER_GAIN = Math.pow(10, MASTER_VOLUME_DB / 20);

const SEQUENCES = {
  move: [{ freq: 760, freq_end: 880, dur: 0.035, amp: 0.16 }],
  rotate: [{ freq: 540, freq_end: 760, dur: 0.055, amp: 0.2 }],
  flip: [{ freq: 760, freq_end: 540, dur: 0.055, amp: 0.2 }],
  lock: [{ freq: 150, freq_end: 85, dur: 0.1, amp: 0.36 }],
  fall: [{ freq: 300, freq_end: 170, dur: 0.16, amp: 0.1 }],
  connect: [
    { freq: 660, freq_end: 660, dur: 0.06, amp: 0.24 },
    { freq: 990, freq_end: 990, dur: 0.1, amp: 0.22 },
  ],
  network: [
    { freq: 523.25, freq_end: 523.25, dur: 0.085, amp: 0.25 },
    { freq: 659.25, freq_end: 659.25, dur: 0.085, amp: 0.25 },
    { freq: 783.99, freq_end: 783.99, dur: 0.085, amp: 0.25 },
    { freq: 1046.5, freq_end: 1046.5, dur: 0.14, amp: 0.25 },
  ],
  chain: [
    { freq: 659.25, freq_end: 659.25, dur: 0.09, amp: 0.27 },
    { freq: 783.99, freq_end: 783.99, dur: 0.09, amp: 0.27 },
    { freq: 987.77, freq_end: 987.77, dur: 0.09, amp: 0.27 },
    { freq: 1318.5, freq_end: 1318.5, dur: 0.15, amp: 0.27 },
  ],
  goal: [
    { freq: 587.33, freq_end: 587.33, dur: 0.08, amp: 0.24 },
    { freq: 880, freq_end: 880, dur: 0.08, amp: 0.26 },
    { freq: 1174.66, freq_end: 1174.66, dur: 0.08, amp: 0.26 },
    { freq: 1567.98, freq_end: 1567.98, dur: 0.22, amp: 0.28 },
  ],
  game_over: [
    { freq: 392, freq_end: 392, dur: 0.16, amp: 0.3 },
    { freq: 329.63, freq_end: 329.63, dur: 0.16, amp: 0.3 },
    { freq: 261.63, freq_end: 261.63, dur: 0.16, amp: 0.3 },
    { freq: 196, freq_end: 196, dur: 0.28, amp: 0.32 },
  ],
};

const VIBRATION_MS = {
  lock: 12,
  connect: 18,
  network: 35,
  chain: 45,
  goal: 55,
  game_over: 80,
};

// Значения сэмплов одной последовательности (та же формула, что в _make_sequence).
function synthSequence(notes) {
  const parts = [];
  let total = 0;
  for (const note of notes) {
    const freqStart = note.freq ?? 440;
    const freqEnd = note.freq_end ?? freqStart;
    const duration = note.dur ?? 0.1;
    const amp = note.amp ?? 0.3;
    const sampleCount = Math.max(1, Math.round(duration * SAMPLE_RATE));
    const data = new Float32Array(sampleCount);
    let phase = 0;
    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const freq = freqStart + (freqEnd - freqStart) * t;
      phase += (Math.PI * 2 * freq) / SAMPLE_RATE;
      const attack = Math.min(1, i / Math.max(1, SAMPLE_RATE * 0.004));
      const decay = Math.pow(1 - t, 1.6);
      data[i] = (Math.sin(phase) * 0.85 + Math.sin(phase * 2) * 0.15) * amp * attack * decay;
    }
    parts.push({ data, start: total });
    total += sampleCount;
  }
  const out = new Float32Array(total);
  for (const part of parts) out.set(part.data, part.start);
  return out;
}

export class Sfx {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.buffers = {};
    this.samples = {};
    for (const name of Object.keys(SEQUENCES)) this.samples[name] = synthSequence(SEQUENCES[name]);
  }

  // Создаёт AudioContext (вызывать после жеста пользователя).
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      this.ctx = null;
      return;
    }
    for (const name of Object.keys(this.samples)) {
      const samples = this.samples[name];
      const buffer = this.ctx.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);
      this.buffers[name] = buffer;
    }
  }

  setMuted(value) {
    this.muted = value;
  }

  eventNames() {
    return Object.keys(SEQUENCES);
  }

  _vibrate(eventName) {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const ms = VIBRATION_MS[eventName] || 0;
    if (ms > 0) {
      try {
        navigator.vibrate(ms);
      } catch {
        /* вибрация недоступна */
      }
    }
  }

  playEvent(eventName, allowVibrate = false) {
    if (this.muted) return;
    if (allowVibrate) this._vibrate(eventName);
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    const buffer = this.buffers[eventName];
    if (!buffer) return;
    let pitch = 1;
    if (eventName === 'move') pitch = 0.95 + Math.random() * 0.1;
    else if (eventName === 'lock') pitch = 0.97 + Math.random() * 0.06;
    else if (eventName === 'network' || eventName === 'chain' || eventName === 'goal') {
      pitch = 0.99 + Math.random() * 0.04;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const gain = this.ctx.createGain();
    gain.gain.value = MASTER_GAIN;
    source.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
  }
}

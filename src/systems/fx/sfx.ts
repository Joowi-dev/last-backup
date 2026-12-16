// Efectos de sonido sintetizados con Web Audio: provisionales, sin archivos externos.
import { MAX_VOLUME, options } from '../save/options';
import { audioContext } from './audio';

interface Tone {
  wave: OscillatorType | 'noise';
  from: number;
  to: number;
  ms: number;
  gain: number;
  delayMs?: number;
}

export type SfxName =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'enemyShot'
  | 'hit'
  | 'kill'
  | 'explosion'
  | 'hurt'
  | 'shield'
  | 'dash'
  | 'hackStart'
  | 'hackDone'
  | 'denied'
  | 'overheat'
  | 'hot'
  | 'slow'
  | 'pickup'
  | 'taken'
  | 'telegraph'
  | 'clear'
  | 'alarm'
  | 'dead'
  | 'victory'
  | 'blades'
  | 'wire'
  | 'fists'
  | 'crash'
  | 'launch'
  | 'frenzy'
  | 'saber'
  | 'shock'
  | 'camo'
  | 'reveal';

const SOUNDS: Record<SfxName, readonly Tone[]> = {
  pistol: [
    { wave: 'square', from: 620, to: 140, ms: 80, gain: 0.1 },
    { wave: 'noise', from: 3000, to: 800, ms: 40, gain: 0.1 },
  ],
  smg: [{ wave: 'square', from: 480, to: 160, ms: 45, gain: 0.07 }],
  shotgun: [
    { wave: 'noise', from: 2400, to: 200, ms: 190, gain: 0.3 },
    { wave: 'sawtooth', from: 180, to: 50, ms: 130, gain: 0.15 },
  ],
  enemyShot: [{ wave: 'triangle', from: 380, to: 170, ms: 70, gain: 0.07 }],
  hit: [{ wave: 'noise', from: 5000, to: 2000, ms: 30, gain: 0.09 }],
  kill: [
    { wave: 'noise', from: 1800, to: 200, ms: 160, gain: 0.18 },
    { wave: 'square', from: 260, to: 50, ms: 160, gain: 0.08 },
  ],
  explosion: [
    { wave: 'noise', from: 900, to: 60, ms: 420, gain: 0.4 },
    { wave: 'sine', from: 120, to: 35, ms: 380, gain: 0.35 },
  ],
  hurt: [{ wave: 'sawtooth', from: 220, to: 70, ms: 220, gain: 0.22 }],
  shield: [{ wave: 'sine', from: 900, to: 1500, ms: 160, gain: 0.15 }],
  dash: [{ wave: 'noise', from: 600, to: 3200, ms: 130, gain: 0.1 }],
  hackStart: [{ wave: 'square', from: 500, to: 1100, ms: 380, gain: 0.05 }],
  hackDone: [
    { wave: 'square', from: 900, to: 900, ms: 60, gain: 0.09 },
    { wave: 'square', from: 1350, to: 1350, ms: 110, gain: 0.09, delayMs: 70 },
  ],
  denied: [{ wave: 'square', from: 150, to: 120, ms: 110, gain: 0.09 }],
  overheat: [
    { wave: 'sawtooth', from: 900, to: 90, ms: 520, gain: 0.2 },
    { wave: 'noise', from: 4000, to: 400, ms: 500, gain: 0.15 },
  ],
  hot: [{ wave: 'triangle', from: 880, to: 880, ms: 90, gain: 0.1 }],
  slow: [{ wave: 'sine', from: 500, to: 90, ms: 450, gain: 0.2 }],
  pickup: [{ wave: 'sine', from: 900, to: 1300, ms: 60, gain: 0.07 }],
  taken: [
    { wave: 'triangle', from: 520, to: 520, ms: 80, gain: 0.14 },
    { wave: 'triangle', from: 780, to: 780, ms: 140, gain: 0.14, delayMs: 80 },
  ],
  telegraph: [{ wave: 'sine', from: 1200, to: 1500, ms: 70, gain: 0.035 }],
  clear: [
    { wave: 'triangle', from: 440, to: 440, ms: 110, gain: 0.13 },
    { wave: 'triangle', from: 660, to: 660, ms: 110, gain: 0.13, delayMs: 110 },
    { wave: 'triangle', from: 880, to: 880, ms: 220, gain: 0.13, delayMs: 220 },
  ],
  alarm: [
    { wave: 'square', from: 700, to: 700, ms: 160, gain: 0.08 },
    { wave: 'square', from: 520, to: 520, ms: 160, gain: 0.08, delayMs: 180 },
    { wave: 'square', from: 700, to: 700, ms: 160, gain: 0.08, delayMs: 360 },
  ],
  blades: [
    { wave: 'noise', from: 7000, to: 1500, ms: 110, gain: 0.22 },
    { wave: 'triangle', from: 1800, to: 500, ms: 120, gain: 0.1 },
  ],
  wire: [
    { wave: 'sawtooth', from: 1600, to: 220, ms: 170, gain: 0.09 },
    { wave: 'noise', from: 6000, to: 900, ms: 150, gain: 0.12 },
  ],
  fists: [
    { wave: 'sine', from: 200, to: 45, ms: 180, gain: 0.4 },
    { wave: 'noise', from: 1400, to: 200, ms: 90, gain: 0.25 },
  ],
  crash: [{ wave: 'noise', from: 1000, to: 90, ms: 260, gain: 0.35 }],
  launch: [
    { wave: 'sine', from: 320, to: 90, ms: 140, gain: 0.3 },
    { wave: 'noise', from: 900, to: 3000, ms: 260, gain: 0.07 },
  ],
  frenzy: [
    { wave: 'sawtooth', from: 70, to: 260, ms: 480, gain: 0.25 },
    { wave: 'square', from: 140, to: 520, ms: 480, gain: 0.06 },
  ],
  saber: [{ wave: 'noise', from: 8000, to: 1200, ms: 130, gain: 0.16 }],
  shock: [
    { wave: 'sawtooth', from: 1500, to: 90, ms: 200, gain: 0.12 },
    { wave: 'noise', from: 6500, to: 2500, ms: 180, gain: 0.14 },
  ],
  camo: [{ wave: 'sine', from: 1400, to: 240, ms: 380, gain: 0.14 }],
  reveal: [{ wave: 'sine', from: 300, to: 1300, ms: 160, gain: 0.12 }],
  dead: [{ wave: 'sawtooth', from: 400, to: 30, ms: 1100, gain: 0.25 }],
  victory: [
    { wave: 'triangle', from: 523, to: 523, ms: 160, gain: 0.15 },
    { wave: 'triangle', from: 659, to: 659, ms: 160, gain: 0.15, delayMs: 160 },
    { wave: 'triangle', from: 784, to: 784, ms: 160, gain: 0.15, delayMs: 320 },
    { wave: 'triangle', from: 1046, to: 1046, ms: 420, gain: 0.15, delayMs: 480 },
  ],
};

/** Separación mínima entre repeticiones del mismo sonido, para no saturar. */
const MIN_GAP_S = 0.035;

class Sfx {
  /** Silencia todo, música incluida. */
  muted = false;
  private noise: AudioBuffer | null = null;
  private readonly last = new Map<SfxName, number>();

  play(name: SfxName): void {
    const context = audioContext();
    if (this.muted || options.sound <= 0 || context === null || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - (this.last.get(name) ?? -1) < MIN_GAP_S) return;
    this.last.set(name, now);
    for (const tone of SOUNDS[name]) this.tone(context, tone, now + (tone.delayMs ?? 0) / 1000);
  }

  private tone(context: AudioContext, tone: Tone, start: number): void {
    const end = start + tone.ms / 1000;
    const gain = context.createGain();
    gain.gain.setValueAtTime((tone.gain * options.sound) / MAX_VOLUME, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    gain.connect(context.destination);
    if (tone.wave === 'noise') {
      const source = context.createBufferSource();
      source.buffer = this.noise ??= this.makeNoise(context);
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(tone.from, start);
      filter.frequency.exponentialRampToValueAtTime(tone.to, end);
      source.connect(filter).connect(gain);
      source.start(start);
      source.stop(end);
      return;
    }
    const osc = context.createOscillator();
    osc.type = tone.wave;
    osc.frequency.setValueAtTime(tone.from, start);
    osc.frequency.exponentialRampToValueAtTime(tone.to, end);
    osc.connect(gain);
    osc.start(start);
    osc.stop(end);
  }

  private makeNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Ruido con un generador congruencial propio: no afecta a la partida.
    let state = 22222;
    for (let i = 0; i < data.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      data[i] = state / 2147483648 - 1;
    }
    return buffer;
  }
}

export const sfx = new Sfx();

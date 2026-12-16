// Presentación del jefe al entrar en su sala: en qué punto de la animación está cada elemento.
// Solo tiempos y curvas; el dibujo está en ui/bossIntro.ts.

/** Momentos de la presentación, en milisegundos desde el principio. */
export const BOSS_INTRO = {
  /** Las franjas negras de cine entran. */
  bandsMs: 260,
  /** El panel y la ilustración entran desde la derecha. */
  artFromMs: 140,
  artToMs: 620,
  /** El nombre entra de golpe, con un destello. */
  nameFromMs: 520,
  nameToMs: 760,
  /** Todo sale. */
  outFromMs: 2050,
  totalMs: 2450,
} as const;

export interface BossIntroFrame {
  /** 0..1: cuánto han entrado las franjas negras. */
  bands: number;
  /** 0..1: posición de la ilustración (0 fuera, a la derecha; 1 en su sitio). */
  art: number;
  /** 0..1: entrada del nombre. */
  name: number;
  /** 0..1: destello blanco al aparecer el nombre. */
  flash: number;
  /** 0..1: salida de todo. */
  out: number;
  done: boolean;
}

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const span = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
/** Sale rápido y se pasa un poco antes de asentarse. */
export const easeOutBack = (t: number): number => {
  const k = 1.70158;
  return 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;
};
const easeOut = (t: number): number => 1 - (1 - t) ** 3;

export function bossIntroFrame(t: number): BossIntroFrame {
  const b = BOSS_INTRO;
  const flashT = span(t, b.nameToMs, b.nameToMs + 220);
  return {
    bands: easeOut(span(t, 0, b.bandsMs)),
    art: easeOutBack(span(t, b.artFromMs, b.artToMs)),
    name: easeOutBack(span(t, b.nameFromMs, b.nameToMs)),
    flash: t < b.nameToMs ? 0 : 1 - flashT,
    out: easeOut(span(t, b.outFromMs, b.totalMs)),
    done: t >= b.totalMs,
  };
}

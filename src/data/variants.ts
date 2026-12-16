// Variantes de enemigos: el mismo enemigo con un cambio que se distingue por el color.
// No están en el GDD: todo es provisional.
import type { EnemyKind } from './balance';

export interface VariantDef {
  name: string;
  color: number;
  /** Escudo que hay que romper antes de herirlo, como fracción de su vida. Hackearlo lo rompe. */
  shield: number;
  hp: number;
  /** Ritmo al que se mueve y ataca. */
  pace: number;
  /** Deja una carga que estalla al poco de morir. */
  volatile: boolean;
}

export type VariantId = 'shielded' | 'volatile' | 'swift';

export const VARIANTS: Record<VariantId, VariantDef> = {
  shielded: { name: 'Blindado', color: 0x3df4ff, shield: 0.7, hp: 1, pace: 1, volatile: false },
  volatile: { name: 'Explosivo', color: 0xff8a2b, shield: 0, hp: 1, pace: 1, volatile: true },
  swift: { name: 'Veloz', color: 0xc8ff3d, shield: 0, hp: 0.8, pace: 1.35, volatile: false },
};

/** Qué variantes puede tener cada enemigo. Los jefes y sus escoltas, ninguna. */
export const VARIANTS_OF: Record<EnemyKind, readonly VariantId[]> = {
  guard: ['shielded', 'volatile', 'swift'],
  drone: ['volatile', 'swift'],
  hound: ['shielded', 'volatile', 'swift'],
  turret: ['shielded', 'volatile'],
  heavy: ['shielded', 'volatile', 'swift'],
  boss: [],
  thug: ['volatile', 'swift'],
  smuggler: ['volatile', 'swift'],
  firebug: ['volatile', 'swift'],
  harpoon: ['volatile'],
  brute: ['volatile', 'swift'],
  fisher: [],
  officer: ['shielded', 'volatile', 'swift'],
  riot: ['volatile', 'swift'],
  marksman: ['shielded', 'volatile'],
  grenadier: ['shielded', 'volatile', 'swift'],
  sentry: ['shielded', 'volatile'],
  exo: ['shielded', 'volatile', 'swift'],
  colossus: [],
  gull: ['volatile', 'swift'],
  scrapper: ['shielded', 'volatile', 'swift'],
  copter: ['shielded', 'volatile'],
  courier: ['volatile', 'swift'],
  blade: ['shielded', 'swift'],
  demolisher: ['shielded', 'volatile'],
};

export const VARIANT_ODDS = { perStep: 0.07, max: 0.45, extraCredits: 2 } as const;

/** La carga de los explosivos hiere a quien pille cerca, sea de quien sea. */
export const VOLATILE = { delayMs: 800, radius: 46, playerDamage: 1, enemyDamage: 10 } as const;

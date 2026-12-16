import { DIFFICULTY, ELITE, ENEMIES, RUN, type EnemyKind } from '../../data/balance';
import { VARIANT_ODDS, VARIANTS_OF, type VariantId } from '../../data/variants';
import type { Rng } from '../../core/rng';
import { sectorOf, type RoomNode } from './runGenerator';

function fill(rng: Rng, budget: number, node: RoomNode, turretSlots: number): EnemyKind[] {
  const { pool, elite } = sectorOf(node);
  const wave: EnemyKind[] = [];
  let left = budget;
  let turrets = turretSlots;
  let elites = 1;
  for (;;) {
    const options = pool.filter((kind) => {
      const def = ENEMIES[kind];
      if (def.cost > left || def.fromStep > node.local) return false;
      if (def.fixed) return turrets > 0;
      if (kind === elite) return elites > 0;
      return true;
    });
    if (options.length === 0) return wave;
    const kind = rng.pick(options);
    if (ENEMIES[kind].fixed) turrets -= 1;
    if (kind === elite) elites -= 1;
    left -= ENEMIES[kind].cost;
    wave.push(kind);
  }
}

export interface Waves {
  first: EnemyKind[];
  /** Refuerzos que pide la cámara de la sala; vacío si la sala no tiene cámara. */
  reinforcements: EnemyKind[];
}

export function buildWaves(
  rng: Rng,
  node: RoomNode,
  turretSlots: number,
  hasCamera: boolean,
): Waves {
  const { boss, elite } = sectorOf(node);
  if (node.kind === 'boss') return { first: [boss], reinforcements: [] };
  if (node.kind !== 'combat' && node.kind !== 'elite') return { first: [], reinforcements: [] };
  const plain = RUN.baseBudget + RUN.budgetPerStep * node.local + RUN.budgetPerSector * node.sector;
  const harder = node.kind === 'elite' ? ELITE.budget : 1;
  const base = plain * (DIFFICULTY.budget[node.sector] ?? 1) * harder;
  const budget = hasCamera ? base : base * RUN.noCameraFactor;
  const first: EnemyKind[] =
    node.kind === 'elite'
      ? [elite, ...fill(rng, budget - ENEMIES[elite].cost / 2, node, turretSlots)]
      : fill(rng, budget, node, turretSlots);
  const reinforcements = hasCamera ? fill(rng, base * RUN.reinforcementFactor, node, 0) : [];
  return { first, reinforcements };
}

/** Variante de un enemigo: más frecuente cuanto más avanzada la partida. El de élite siempre tiene. */
export function rollVariant(rng: Rng, kind: EnemyKind, node: RoomNode): VariantId | null {
  const options = VARIANTS_OF[kind];
  if (options.length === 0) return null;
  const leader = node.kind === 'elite' && kind === sectorOf(node).elite;
  const odds = Math.min(VARIANT_ODDS.max, VARIANT_ODDS.perStep * (node.local + 2 * node.sector));
  // Se sortean siempre los dos valores: así uno no desplaza a los siguientes.
  const lucky = rng.chance(odds);
  const variant = rng.pick(options);
  return lucky || leader ? variant : null;
}

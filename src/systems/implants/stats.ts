import {
  BASE_STATS,
  IMPLANTS,
  SLOTS,
  type ImplantId,
  type Modifier,
  type PlayerStats,
  type Slot,
} from '../../data/implants';

export type Loadout = Partial<Record<Slot, ImplantId>>;
export type Levels = Partial<Record<Slot, number>>;

/** Estadísticas con los implantes y la pasiva: primero las sumas y después los multiplicadores. */
export function computeStats(
  loadout: Loadout,
  passive: readonly Modifier[] = [],
  levels: Levels = {},
): PlayerStats {
  const stats: PlayerStats = { ...BASE_STATS };
  const implants = SLOTS.flatMap((slot) => {
    const id = loadout[slot];
    if (id === undefined) return [];
    const level = levels[slot] ?? 1;
    return IMPLANTS[id].modifiers.map((m) => ({ ...m, value: atLevel(m.value, level) }));
  });
  const modifiers = [...passive.map((m) => ({ ...m, value: atLevel(m.value, 1) })), ...implants];
  for (const m of modifiers) if (m.op === 'add') stats[m.stat] += m.value;
  for (const m of modifiers) if (m.op === 'mul') stats[m.stat] *= m.value;
  return stats;
}

export function atLevel(value: Modifier['value'], level: number): number {
  return typeof value === 'number' ? value : (value[level - 1] ?? value[0]);
}

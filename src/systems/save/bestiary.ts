// Enemigos derrotados, para el bestiario. Se guarda aparte del progreso para no tocar su esquema.
import { ENEMIES, type EnemyKind } from '../../data/balance';

const KEY = 'last-backup-alpha-bestiary';

export type KillCounts = Partial<Record<EnemyKind, number>>;

/** Lee lo guardado; descarta lo que no sea un enemigo conocido o un número válido. */
export function parseKills(raw: string | null): KillCounts {
  let data: unknown;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null) return {};
  const counts: KillCounts = {};
  for (const [kind, value] of Object.entries(data)) {
    if (!Object.hasOwn(ENEMIES, kind)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) continue;
    counts[kind as EnemyKind] = Math.floor(value);
  }
  return counts;
}

export function mergeKills(saved: KillCounts, pending: KillCounts): KillCounts {
  const merged: KillCounts = { ...saved };
  for (const [kind, value] of Object.entries(pending) as [EnemyKind, number][]) {
    merged[kind] = (merged[kind] ?? 0) + value;
  }
  return merged;
}

/** Copia en memoria, por si no hay almacenamiento (modo privado). */
let memory: KillCounts | null = null;

export function loadKills(): KillCounts {
  if (memory !== null) return memory;
  try {
    return parseKills(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

/** Bajas de la partida en curso: se apuntan al vuelo y se guardan de vez en cuando. */
export class KillTally {
  private pending: KillCounts = {};

  add(kind: EnemyKind): void {
    this.pending[kind] = (this.pending[kind] ?? 0) + 1;
  }

  flush(): void {
    if (Object.keys(this.pending).length === 0) return;
    const merged = mergeKills(loadKills(), this.pending);
    this.pending = {};
    try {
      window.localStorage.setItem(KEY, JSON.stringify(merged));
      memory = null;
    } catch {
      memory = merged;
    }
  }
}

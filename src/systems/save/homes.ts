// Objetos de cada hogar que ya se han examinado. Se guarda aparte del progreso para no tocar su esquema.
import { HOMES } from '../../data/homes';
import { isHeroId, type HeroId } from '../../data/heroes';

const KEY = 'last-backup-alpha-homes';

export type HomeSeen = Partial<Record<HeroId, readonly string[]>>;

/** Lee lo guardado; descarta héroes y objetos que ya no existen. */
export function parseSeen(raw: string | null): HomeSeen {
  let data: unknown;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null) return {};
  const seen: Record<string, string[]> = {};
  for (const [hero, ids] of Object.entries(data)) {
    if (!isHeroId(hero) || !Array.isArray(ids)) continue;
    const home = HOMES.find((h) => h.hero === hero);
    const known = new Set<string>(home?.props.map((p) => p.id) ?? []);
    seen[hero] = [
      ...new Set(ids.filter((id): id is string => typeof id === 'string' && known.has(id))),
    ];
  }
  return seen;
}

export const isSeen = (seen: HomeSeen, hero: HeroId, id: string): boolean =>
  seen[hero]?.includes(id) ?? false;

/** Apunta un objeto como visto, sin repetirlo. */
export function markSeen(seen: HomeSeen, hero: HeroId, id: string): HomeSeen {
  if (isSeen(seen, hero, id)) return seen;
  return { ...seen, [hero]: [...(seen[hero] ?? []), id] };
}

/** Cuántos objetos con historia de un hogar se han visto, y cuántos tiene. */
export function progress(seen: HomeSeen, hero: HeroId): { seen: number; total: number } {
  const home = HOMES.find((h) => h.hero === hero);
  const total = home?.props.filter((p) => p.text !== undefined).length ?? 0;
  const ids = new Set<string>(
    home?.props.filter((p) => p.text !== undefined).map((p) => p.id) ?? [],
  );
  return { seen: (seen[hero] ?? []).filter((id) => ids.has(id)).length, total };
}

/** Copia en memoria, por si no hay almacenamiento (modo privado). */
let memory: HomeSeen | null = null;

export function loadSeen(): HomeSeen {
  if (memory !== null) return memory;
  try {
    return parseSeen(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function saveSeen(seen: HomeSeen): void {
  memory = seen;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    // Sin almacenamiento: dura lo que dure la pestaña.
  }
}

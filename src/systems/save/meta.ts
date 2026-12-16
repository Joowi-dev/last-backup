// Progreso entre partidas (GDD §6.10), con versión de esquema y migración.
import { RUN } from '../../data/balance';
import { IMPLANT_IDS } from '../../data/implants';
import { QUEST_HEROES, QUESTS, type QuestStat } from '../../data/quests';
import { RELIC_IDS } from '../../data/relics';
import {
  advanceQuests,
  lockedRewards,
  startPets,
  type QuestProgress,
  type QuestState,
} from '../run/quests';
import type { Echo } from '../run/echo';
import { HEROES, isHeroId, type HeroId } from '../../data/heroes';
import { UNLOCKS, UPGRADE_IDS, UPGRADES, type UnlockDef, type UpgradeId } from '../../data/unlocks';
import type { RunSetup } from '../run/RunState';

const KEY = 'last-backup-alpha';
const HERO_KEY = `${KEY}-hero`;
const VERSION = 2;

export interface MetaProgress {
  version: number;
  fragments: number;
  debt: number;
  runs: number;
  wins: number;
  /** Implantes y armas desbloqueados (id de data/unlocks.ts). */
  unlocks: string[];
  /** Nivel de cada mejora. */
  upgrades: Partial<Record<UpgradeId, number>>;
  quests: QuestProgress;
  /** Tu cuerpo anterior, esperando donde caíste. */
  echo: Echo | null;
}

const empty = (): MetaProgress => ({
  version: VERSION,
  fragments: 0,
  debt: 0,
  runs: 0,
  wins: 0,
  unlocks: [],
  upgrades: {},
  quests: {},
  echo: null,
});

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/** Lee lo guardado. La versión 1 no tenía desbloqueos: conserva sus fragmentos para gastarlos. */
export function parseMeta(raw: string | null): MetaProgress {
  if (raw === null) return empty();
  let data: Partial<MetaProgress> | null;
  try {
    data = JSON.parse(raw) as Partial<MetaProgress> | null;
  } catch {
    return empty();
  }
  if (data === null || (data.version !== 1 && data.version !== VERSION)) return empty();
  const known = Array.isArray(data.unlocks) ? data.unlocks : [];
  const upgrades: MetaProgress['upgrades'] = {};
  for (const id of UPGRADE_IDS) {
    const level = Math.min(UPGRADES[id].costs.length, count(data.upgrades?.[id]));
    if (level > 0) upgrades[id] = level;
  }
  return {
    version: VERSION,
    fragments: count(data.fragments),
    debt: count(data.debt),
    runs: count(data.runs),
    wins: count(data.wins),
    unlocks: UNLOCKS.filter(({ id }) => known.includes(id)).map(({ id }) => id),
    upgrades,
    quests: parseQuests(data.quests),
    echo: parseEcho(data.echo),
  };
}

function parseQuests(data: unknown): QuestProgress {
  const out: QuestProgress = {};
  if (typeof data !== 'object' || data === null) return out;
  for (const hero of QUEST_HEROES) {
    const value = (data as Record<string, unknown>)[hero];
    if (value === undefined) continue;
    // Antes se guardaba solo el avance del primer encargo.
    const raw = typeof value === 'number' ? { step: 0, progress: value } : value;
    if (typeof raw !== 'object' || raw === null) continue;
    const saved = raw as Partial<QuestState>;
    let step = Math.min(QUESTS[hero].length, count(saved.step));
    let progress = count(saved.progress);
    const goal = QUESTS[hero][step]?.goal ?? 0;
    if (goal > 0 && progress >= goal) [step, progress] = [step + 1, 0];
    out[hero] = { step, progress: goal > 0 ? progress : 0 };
  }
  return out;
}

/** Un eco guardado con algo que ya no existe se descarta en lo que no se reconozca. */
function parseEcho(data: unknown): Echo | null {
  if (typeof data !== 'object' || data === null) return null;
  const { hero, sector, local, implants, relics } = data as Partial<Echo>;
  if (typeof hero !== 'string' || !isHeroId(hero)) return null;
  return {
    hero,
    sector: count(sector),
    local: count(local),
    implants: Array.isArray(implants) ? implants.filter((id) => IMPLANT_IDS.includes(id)) : [],
    relics: Array.isArray(relics) ? relics.filter((id) => RELIC_IDS.includes(id)) : [],
  };
}

/** Copia en memoria, por si no hay almacenamiento (modo privado). */
let memory: MetaProgress | null = null;

export function loadMeta(): MetaProgress {
  if (memory !== null) return memory;
  try {
    return parseMeta(window.localStorage.getItem(KEY));
  } catch {
    return empty();
  }
}

function saveMeta(meta: MetaProgress): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(meta));
    memory = null;
  } catch {
    memory = meta;
  }
}

export function recordRun(result: {
  victory: boolean;
  fragments: number;
  debt: number;
  stats?: Record<QuestStat, number>;
  /** Las misiones solo avanzan para el personaje con el que se ha jugado. */
  hero?: HeroId | null;
  echo?: Echo | null;
}): MetaProgress {
  const meta = loadMeta();
  meta.runs += 1;
  meta.fragments += result.fragments;
  meta.debt += result.debt;
  if (result.victory) meta.wins += 1;
  else meta.debt += RUN.debtPerBackup;
  if (result.stats !== undefined && result.hero != null) {
    const { quests, completed } = advanceQuests(meta.quests, result.stats, result.hero);
    meta.quests = quests;
    meta.fragments += completed?.reward.fragments ?? 0;
  }
  // Cada muerte sustituye el eco; quien no llevaba nada no deja ninguno.
  if (!result.victory && result.echo !== undefined) meta.echo = result.echo;
  saveMeta(meta);
  return meta;
}

export function payDebt(amount: number): void {
  const meta = loadMeta();
  saveMeta({ ...meta, debt: Math.max(0, meta.debt - amount) });
}

export function clearEcho(): void {
  saveMeta({ ...loadMeta(), echo: null });
}

export function acceptQuest(hero: HeroId): void {
  const meta = loadMeta();
  if (meta.quests[hero] !== undefined) return;
  saveMeta({ ...meta, quests: { ...meta.quests, [hero]: { step: 0, progress: 0 } } });
}

/** Precio del siguiente nivel de una mejora; `null` si ya está al máximo. */
export const upgradeCost = (meta: MetaProgress, id: UpgradeId): number | null =>
  UPGRADES[id].costs[meta.upgrades[id] ?? 0] ?? null;

/** Compra un desbloqueo sin guardarlo. Devuelve el progreso nuevo, o `null` si no se puede. */
export function unlock(meta: MetaProgress, { id, cost }: UnlockDef): MetaProgress | null {
  if (meta.unlocks.includes(id) || meta.fragments < cost) return null;
  return { ...meta, fragments: meta.fragments - cost, unlocks: [...meta.unlocks, id] };
}

/** Sube una mejora sin guardarla. Devuelve el progreso nuevo, o `null` si no se puede. */
export function upgrade(meta: MetaProgress, id: UpgradeId): MetaProgress | null {
  const cost = upgradeCost(meta, id);
  if (cost === null || meta.fragments < cost) return null;
  const level = (meta.upgrades[id] ?? 0) + 1;
  return {
    ...meta,
    fragments: meta.fragments - cost,
    upgrades: { ...meta.upgrades, [id]: level },
  };
}

export const canBuySomething = (meta: MetaProgress): boolean =>
  UNLOCKS.some((item) => unlock(meta, item) !== null) ||
  UPGRADE_IDS.some((id) => upgrade(meta, id) !== null);

/** Compra y guarda. Devuelve si se ha podido. */
export function buy(item: UnlockDef | UpgradeId): boolean {
  const meta = loadMeta();
  const next = typeof item === 'string' ? upgrade(meta, item) : unlock(meta, item);
  if (next === null) return false;
  saveMeta(next);
  return true;
}

/** Cómo empieza la partida según lo conseguido. */
export function setupFrom(meta: MetaProgress): RunSetup {
  const { stash = 0, catalog = 0, reinforced = 0 } = meta.upgrades;
  return {
    locked: new Set([
      ...UNLOCKS.filter(({ id }) => !meta.unlocks.includes(id)).map(({ id }) => id),
      ...lockedRewards(meta.quests),
    ]),
    debt: meta.debt,
    startPets: startPets(meta.quests),
    echo: meta.echo,
    stash,
    catalog,
    reinforced,
  };
}

/** Última elección, por si no hay almacenamiento. */
let chosen: HeroId = HEROES[0].id;
let picked = false;

/** Último protagonista elegido. */
export function loadHero(): HeroId {
  try {
    const id = window.localStorage.getItem(HERO_KEY);
    return isHeroId(id) ? id : chosen;
  } catch {
    return chosen;
  }
}

/** Si ya se ha elegido personaje alguna vez. */
export function hasHero(): boolean {
  if (picked) return true;
  try {
    return isHeroId(window.localStorage.getItem(HERO_KEY));
  } catch {
    return false;
  }
}

export function saveHero(id: HeroId): void {
  chosen = id;
  picked = true;
  try {
    window.localStorage.setItem(HERO_KEY, id);
  } catch {
    // Sin almacenamiento disponible: la elección dura lo que dure la pestaña.
  }
}

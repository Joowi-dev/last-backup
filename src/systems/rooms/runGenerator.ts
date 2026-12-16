// Generador de partida (GDD §4.2 y §6.8): una lista de pasos, cada uno con 1-3 salas a elegir.
import { RUN } from '../../data/balance';
import {
  INTERFERENCE_CHANCE,
  INTERFERENCE_FROM,
  INTERFERENCE_IDS,
  INTERFERENCES,
  type InterferenceId,
} from '../../data/interferences';
import { SHOP_LAYOUT, type RoomLayout } from '../../data/rooms';
import { SECTORS, type SectorDef } from '../../data/sectors';
import type { Rng } from '../../core/rng';

export type RoomKind = 'combat' | 'elite' | 'shop' | 'clinic' | 'terminal' | 'rest' | 'boss';
export type RewardKind = 'implant' | 'weapon' | 'heal' | 'credits' | 'fragments';

export interface RoomNode {
  id: string;
  /** Paso dentro de la partida entera. */
  step: number;
  /** Nivel (posición en SECTORS) y paso dentro de él. */
  sector: number;
  local: number;
  kind: RoomKind;
  layout: RoomLayout;
  /** Recompensa al limpiar la sala; `null` en las salas sin combate y en el último jefe. */
  reward: RewardKind | null;
  /** Regla que cambia durante el combate; a cambio, la recompensa es doble. */
  interference: InterferenceId | null;
}

export const KIND_NAMES: Record<RoomKind, string> = {
  combat: 'Combate',
  elite: 'Élite',
  shop: 'Mercado negro',
  clinic: 'Clínica clandestina',
  terminal: 'Terminal',
  rest: 'Descanso',
  boss: 'Jefe',
};

export const REWARD_NAMES: Record<RewardKind, string> = {
  implant: 'Implante',
  weapon: 'Arma',
  heal: 'Integridad',
  credits: 'Créditos',
  fragments: 'Fragmentos',
};

/** Salas de un nivel, con la del jefe. */
export const SECTOR_STEPS = RUN.rooms + 1;

export const sectorOf = ({ sector }: RoomNode): SectorDef => SECTORS[sector] ?? SECTORS[0];

/** Sala especial garantizada entre las opciones de cada paso de un nivel. Provisional. */
const GUARANTEED: Partial<Record<number, RoomKind>> = {
  2: 'clinic',
  3: 'elite',
  4: 'shop',
  5: 'terminal',
  6: 'elite',
  7: 'rest',
};

const COMBAT_REWARDS: readonly RewardKind[] = ['implant', 'weapon', 'heal', 'credits', 'fragments'];

function makeNode(
  step: number,
  option: number,
  kind: RoomKind,
  layout: RoomLayout,
  reward: RewardKind | null,
): RoomNode {
  const sector = Math.floor(step / SECTOR_STEPS);
  const local = step % SECTOR_STEPS;
  const id = `${step}_${option}`;
  return { id, step, sector, local, kind, layout, reward, interference: null };
}

export function generateRun(rng: Rng): RoomNode[][] {
  const rooms = rng.stream('rooms');
  const odd = rng.stream('interferences');
  // Una sola bolsa para toda la partida: no se repite ninguna hasta que hayan salido todas.
  const bag: InterferenceId[] = [];
  const last: { id: InterferenceId | null } = { id: null };
  return SECTORS.flatMap((sector, i) => {
    const steps = generateSector(rooms, sector, i);
    addInterferences(steps, odd, bag, last);
    return steps;
  });
}

const bossNode = (sector: number, option: number): RoomNode => {
  const last = sector === SECTORS.length - 1;
  const { bossLayout } = SECTORS[sector] as SectorDef;
  const step = sector * SECTOR_STEPS + RUN.rooms;
  return makeNode(step, option, 'boss', bossLayout, last ? null : 'implant');
};

function generateSector(r: Rng, sector: SectorDef, index: number): RoomNode[][] {
  const first = index * SECTOR_STEPS;
  // Cada paso usa una sala de combate distinta, así que nunca se repite en la misma partida.
  const layouts = r.shuffle(sector.layouts);
  const steps: RoomNode[][] = [];
  for (let local = 0; local < RUN.rooms; local++) {
    const step = first + local;
    const layout = layouts[local % layouts.length] as RoomLayout;
    if (local === 0) {
      steps.push([makeNode(step, 0, 'combat', layout, 'implant')]);
      continue;
    }
    const special = GUARANTEED[local];
    const rewards = r.shuffle(COMBAT_REWARDS);
    const count = r.int(2, 3);
    const options: Pick<RoomNode, 'kind' | 'layout' | 'reward'>[] = [];
    if (special === 'elite') options.push({ kind: 'elite', layout, reward: 'implant' });
    else if (special !== undefined) {
      options.push({ kind: special, layout: quietLayout(sector, special), reward: null });
    }
    while (options.length < count) {
      options.push({ kind: 'combat', layout, reward: rewards[options.length] as RewardKind });
    }
    steps.push(r.shuffle(options).map((o, i) => makeNode(step, i, o.kind, o.layout, o.reward)));
  }
  steps.push([bossNode(index, 0)]);
  return steps;
}

/** Como mucho una por paso, y nunca en la única salida: siempre se puede evitar. */
function addInterferences(
  steps: readonly RoomNode[][],
  rng: Rng,
  bag: InterferenceId[],
  last: { id: InterferenceId | null },
): void {
  for (const nodes of steps.slice(INTERFERENCE_FROM)) {
    const fights = nodes.filter(({ kind }) => kind === 'combat');
    if (nodes.length < 2 || fights.length === 0 || !rng.chance(INTERFERENCE_CHANCE)) continue;
    if (bag.length === 0) {
      bag.push(...rng.shuffle(INTERFERENCE_IDS));
      // Al rellenar, la última de la ronda anterior no puede salir la primera de la nueva.
      if (bag[0] === last.id) bag.push(bag.shift() as InterferenceId);
    }
    const id = bag.shift() as InterferenceId;
    last.id = id;
    rng.pick(fights).interference = id;
  }
}

/** Paso, dentro de su nivel, de las salas especiales que se piden con ?room=. */
const SPECIAL_ROOMS: Record<string, { kind: RoomKind; local: number }> = {
  elite: { kind: 'elite', local: 4 },
  shop: { kind: 'shop', local: 4 },
  clinic: { kind: 'clinic', local: 2 },
  terminal: { kind: 'terminal', local: 5 },
  rest: { kind: 'rest', local: 7 },
  boss: { kind: 'boss', local: RUN.rooms },
};

/**
 * Sala forzada con ?room=; `null` si el identificador no existe. Con el nombre de un nivel delante
 * (`dock_shop`) se entra en la de ese nivel; sin él, en la del edificio.
 */
export function findRoom(id: string, rng: Rng): RoomNode | null {
  const forced = (): Rng => rng.stream('forced_room');
  for (const [i, { layouts }] of SECTORS.entries()) {
    const combat = layouts.find((layout) => layout.id === id);
    if (combat !== undefined) return makeNode(i * SECTOR_STEPS + 2, 9, 'combat', combat, 'implant');
  }
  const named = SECTORS.findIndex((sector) => id === sector.id || id.startsWith(`${sector.id}_`));
  const index = named < 0 ? SECTORS.length - 1 : named;
  const sector = SECTORS[index] as SectorDef;
  const first = index * SECTOR_STEPS;
  if (id === sector.id)
    return makeNode(first, 9, 'combat', forced().pick(sector.layouts), 'implant');
  const name = named < 0 ? id : id.slice(sector.id.length + 1);
  if (Object.hasOwn(INTERFERENCES, name)) {
    const node = makeNode(first + 4, 9, 'combat', forced().pick(sector.layouts), 'implant');
    return { ...node, interference: name as InterferenceId };
  }
  const special = Object.hasOwn(SPECIAL_ROOMS, name) ? SPECIAL_ROOMS[name] : undefined;
  if (special === undefined) return null;
  const { kind, local } = special;
  if (kind === 'boss') return bossNode(index, 9);
  if (kind === 'elite') {
    return makeNode(first + local, 9, kind, forced().pick(sector.layouts), 'implant');
  }
  return makeNode(first + local, 9, kind, quietLayout(sector, kind), null);
}

/** La tienda tiene el mostrador de la Costurera; el resto de salas sin combate, no. */
const quietLayout = (sector: SectorDef, kind: RoomKind): RoomLayout =>
  kind === 'shop' ? SHOP_LAYOUT : sector.quietLayout;

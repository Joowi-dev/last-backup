// Los tres niveles de una partida: qué salas, enemigos y decorado tiene cada uno.
// El GDD solo detalla el edificio (§6.6 a §6.8): el muelle y la calle son provisionales.
import { ENEMIES, type EnemyKind } from './balance';
import {
  BOSS_LAYOUT,
  COMBAT_LAYOUTS,
  DOCK_BOSS_LAYOUT,
  DOCK_LAYOUTS,
  QUIET_LAYOUT,
  STREET_BOSS_LAYOUT,
  STREET_LAYOUTS,
  type RoomLayout,
} from './rooms';
import { PROP, TILE } from './sprites';

export type SectorId = 'dock' | 'street' | 'tower';

export interface SectorDef {
  id: SectorId;
  name: string;
  /** Lo que se lee al llegar. */
  intro: string;
  /** Enemigos de sus oleadas; el de élite aparece como mucho una vez por oleada. */
  pool: readonly EnemyKind[];
  elite: EnemyKind;
  boss: EnemyKind;
  layouts: readonly RoomLayout[];
  bossLayout: RoomLayout;
  quietLayout: RoomLayout;
  /** Multiplica la vida de los enemigos, porque el jugador llega con más implantes. El jefe no cuenta. */
  toughness: number;
  /** Fila de tiles.png, muebles con los que se cubren las coberturas y color de los neones. */
  tileRow: number;
  /** Variantes de suelo (columna de la fila) y cuántas baldosas van lisas. */
  floors: readonly number[];
  plainFloor: number;
  props: readonly number[];
  accent: string;
}

export const SECTORS: readonly [SectorDef, SectorDef, SectorDef] = [
  {
    id: 'dock',
    name: 'El muelle',
    intro: 'Acabas de llegar a la ciudad',
    pool: ['thug', 'smuggler', 'firebug', 'harpoon', 'brute', 'gull', 'scrapper'],
    elite: 'brute',
    boss: 'fisher',
    layouts: DOCK_LAYOUTS,
    bossLayout: DOCK_BOSS_LAYOUT,
    quietLayout: QUIET_LAYOUT,
    toughness: 1,
    tileRow: 1,
    // Tablones con charco y con cuerda.
    floors: [2, 2, 5],
    plainFloor: 0.8,
    props: [
      PROP.barrel,
      PROP.woodCrate,
      PROP.woodCrate,
      PROP.nets,
      PROP.bollard,
      PROP.fishBoxes,
      PROP.fuelPump,
    ],
    accent: '#e8a14a',
  },
  {
    id: 'street',
    name: 'La calle',
    intro: 'La torre está al final de la avenida',
    pool: ['officer', 'riot', 'marksman', 'grenadier', 'sentry', 'exo', 'copter', 'courier'],
    elite: 'exo',
    boss: 'colossus',
    layouts: STREET_LAYOUTS,
    bossLayout: STREET_BOSS_LAYOUT,
    quietLayout: QUIET_LAYOUT,
    toughness: 1.45,
    tileRow: 2,
    // Grietas, alcantarillas, charcos, rejillas y marcas de carril sueltas.
    floors: [2, 2, 3, 4, 4, 10, 12, 13],
    plainFloor: 0.78,
    props: [
      PROP.dumpster,
      PROP.barrier,
      PROP.vending,
      PROP.planter,
      PROP.hydrant,
      PROP.trashBags,
      PROP.arcade,
    ],
    accent: '#ff4cc8',
  },
  {
    id: 'tower',
    name: 'El edificio',
    intro: 'Dentro de Halcyon',
    pool: ['guard', 'drone', 'hound', 'turret', 'heavy', 'blade', 'demolisher'],
    elite: 'heavy',
    boss: 'boss',
    layouts: COMBAT_LAYOUTS,
    bossLayout: BOSS_LAYOUT,
    quietLayout: QUIET_LAYOUT,
    toughness: 1.9,
    tileRow: 0,
    floors: TILE.floors,
    plainFloor: 0.62,
    props: [PROP.crate, PROP.rack, PROP.rack, PROP.desk, PROP.server, PROP.cooler, PROP.copier],
    accent: '#3fb6ff',
  },
];

/** Vida de un enemigo en un nivel: los niveles avanzados los hacen más duros; a los jefes, no. */
export function hpIn(kind: EnemyKind, sector: number): number {
  const def = ENEMIES[kind];
  return def.boss === true ? def.hp : def.hp * (SECTORS[sector]?.toughness ?? 1);
}

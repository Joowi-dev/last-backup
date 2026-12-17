import type { EnemyKind, WeaponId } from './balance';

// Hojas de public/assets/sprites. Las medidas y columnas deben coincidir con tools/sprites/build.mjs.

export type ActorKind = EnemyKind | 'player';
export type GunName = WeaponId | 'rifle' | 'cannon' | 'launcher' | 'minigun';

export interface ActorSheet {
  width: number;
  height: number;
  /** Píxel vertical del fotograma que toca el suelo. */
  groundY: number;
  /** Filas: direcciones de mirada, empezando por la derecha y en sentido horario. */
  directions: number;
  columns: number;
  /** Columnas de cada animación. */
  idle: readonly number[];
  walk: readonly number[];
  fall: readonly number[];
  /** Encaja un golpe: de menos a más echado atrás. Vacío si no tiene. */
  hurt: readonly number[];
  /** Golpe cuerpo a cuerpo: dos de impulso y dos de descarga. Vacío si no tiene. */
  strike: readonly number[];
  /** Postura especial: dash, retroceso del disparo o agazapado antes de embestir. */
  special: number | null;
  /** Píxeles recorridos en un ciclo completo de andar. */
  stride: number;
  /** Cuánto baja el punto de apoyo respecto a la posición en la simulación. */
  drop: number;
  /** Altura de las manos sobre esa posición y arma que sujeta. */
  gun: { name: GunName; rise: number; reach: number } | null;
  shadow: number;
}

const WALK = [2, 3, 4, 5, 6, 7] as const;

/** Humanos del tamaño del guardia (48x56): andan, respiran y caen. */
const person = (gun: ActorSheet['gun'], shadow = 8): ActorSheet => ({
  width: 48,
  height: 56,
  groundY: 42,
  directions: 8,
  columns: 20,
  idle: [0, 1],
  walk: WALK,
  special: null,
  fall: [8, 9, 10, 11, 12, 13],
  hurt: [14, 15],
  strike: [16, 17, 18, 19],
  stride: 44,
  drop: 6,
  gun,
  shadow,
});

/** Corpulentos del tamaño del pesado (72x80). */
const bulky = (gun: ActorSheet['gun']): ActorSheet => ({
  width: 72,
  height: 80,
  groundY: 58,
  directions: 8,
  columns: 20,
  idle: [0, 1],
  walk: WALK,
  special: null,
  fall: [8, 9, 10, 11, 12, 13],
  hurt: [14, 15],
  strike: [16, 17, 18, 19],
  stride: 54,
  drop: 9,
  gun,
  shadow: 14,
});

/** Fijos de 16 direcciones con el retroceso del disparo. */
const mounted: ActorSheet = {
  width: 48,
  height: 48,
  groundY: 34,
  directions: 16,
  columns: 2,
  idle: [0],
  walk: [0],
  special: 1,
  fall: [],
  hurt: [],
  strike: [],
  stride: 1,
  drop: 5,
  gun: null,
  shadow: 12,
};

/** Jefes humanoides: sin caída, se deshacen en una explosión. */
const giant = (width: number, height: number, groundY: number, shadow: number): ActorSheet => ({
  width,
  height,
  groundY,
  directions: 8,
  columns: 14,
  idle: [0, 1],
  walk: WALK,
  special: null,
  fall: [],
  hurt: [8, 9],
  strike: [10, 11, 12, 13],
  stride: 70,
  drop: 10,
  gun: null,
  shadow,
});

/** Voladores de cuatro fotogramas (hélices o alas), como el dron vigía. */
const flyer: ActorSheet = {
  width: 48,
  height: 48,
  groundY: 34,
  directions: 8,
  columns: 4,
  idle: [0, 1, 2, 3],
  walk: [0, 1, 2, 3],
  special: null,
  fall: [],
  hurt: [],
  strike: [],
  stride: 20,
  drop: 4,
  gun: null,
  shadow: 7,
};

export const ACTORS: Record<ActorKind, ActorSheet> = {
  player: {
    width: 48,
    height: 60,
    groundY: 46,
    directions: 8,
    columns: 13,
    idle: [0, 1],
    walk: WALK,
    special: 8,
    fall: [9, 10, 11, 12],
    hurt: [],
    strike: [],
    stride: 46,
    drop: 6,
    gun: { name: 'pistol', rise: 9, reach: 8 },
    shadow: 8,
  },
  guard: {
    width: 48,
    height: 56,
    groundY: 42,
    directions: 8,
    columns: 20,
    idle: [0, 1],
    walk: WALK,
    special: null,
    fall: [8, 9, 10, 11, 12, 13],
    hurt: [14, 15],
    strike: [16, 17, 18, 19],
    stride: 44,
    drop: 6,
    gun: { name: 'rifle', rise: 9, reach: 7 },
    shadow: 8,
  },
  heavy: {
    width: 72,
    height: 80,
    groundY: 58,
    directions: 8,
    columns: 20,
    idle: [0, 1],
    walk: WALK,
    special: null,
    fall: [8, 9, 10, 11, 12, 13],
    hurt: [14, 15],
    strike: [16, 17, 18, 19],
    stride: 54,
    drop: 9,
    gun: { name: 'cannon', rise: 11, reach: 9 },
    shadow: 14,
  },
  drone: {
    width: 48,
    height: 48,
    groundY: 34,
    directions: 8,
    columns: 4,
    idle: [0, 1, 2, 3],
    walk: [0, 1, 2, 3],
    special: null,
    fall: [],
    hurt: [],
    strike: [],
    stride: 20,
    drop: 4,
    gun: null,
    shadow: 7,
  },
  turret: {
    width: 48,
    height: 48,
    groundY: 34,
    directions: 16,
    columns: 2,
    idle: [0],
    walk: [0],
    special: 1,
    fall: [],
    hurt: [],
    strike: [],
    stride: 1,
    drop: 5,
    gun: null,
    shadow: 12,
  },
  hound: {
    width: 56,
    height: 56,
    groundY: 38,
    directions: 8,
    columns: 8,
    idle: [0],
    walk: [1, 2, 3, 4, 5, 6],
    special: 7,
    fall: [],
    hurt: [],
    strike: [],
    stride: 52,
    drop: 5,
    gun: null,
    shadow: 11,
  },
  boss: {
    width: 144,
    height: 144,
    groundY: 98,
    directions: 16,
    columns: 7,
    idle: [0],
    walk: [1, 2, 3, 4, 5, 6],
    special: null,
    fall: [],
    hurt: [],
    strike: [],
    stride: 60,
    drop: 10,
    gun: null,
    shadow: 30,
  },
  thug: person(null),
  smuggler: person({ name: 'shotgun', rise: 9, reach: 7 }),
  firebug: person(null),
  harpoon: mounted,
  brute: bulky(null),
  fisher: giant(112, 112, 84, 22),
  officer: person({ name: 'smg', rise: 9, reach: 7 }),
  riot: person(null, 9),
  marksman: person({ name: 'sniper', rise: 9, reach: 6 }),
  grenadier: person({ name: 'launcher', rise: 9, reach: 7 }),
  sentry: mounted,
  exo: bulky({ name: 'minigun', rise: 11, reach: 9 }),
  colossus: giant(136, 144, 106, 26),
  gull: { ...flyer },
  scrapper: person(null),
  copter: { ...flyer, shadow: 9 },
  courier: person(null),
  blade: person(null),
  demolisher: person(null),
};

/** Filas de guns.png. La empuñadura cae en (8, 8) de cada celda de 32x16. */
/** Píxeles de textura por píxel lógico en iconos y armas (tools/sprites/smooth.mjs). */
export const ICON_RES = 4;

export const GUN_FRAMES: Record<GunName, number> = {
  pistol: 0,
  smg: 1,
  shotgun: 2,
  rifle: 3,
  cannon: 4,
  revolver: 5,
  plasma: 6,
  sniper: 7,
  bouncer: 8,
  flamer: 9,
  launcher: 10,
  minigun: 11,
  darts: 12,
  frost: 13,
  crossbow: 14,
  mortar: 15,
  hive: 16,
  bigiron: 17,
  sickle: 18,
  condenser: 19,
  // Las de calor y RAM reutilizan dibujos. [PROV]
  thermal: 10,
  fusion: 11,
  boiler: 9,
  uplink: 6,
  leecher: 12,
  // Las armas de serie usan el dibujo del arma a la que más se parecen.
  duelist: 5,
  scattergun: 2,
  pulser: 6,
  rivet: 8,
  shorty: 1,
};

/** Altura a la que se ven las balas: a la altura de las manos, no a ras de suelo. */
export const BULLET_RISE = 9;

/** Columnas de una fila de tiles.png; cada nivel tiene su fila con los mismos usos. */
export const TILE = {
  columns: 16,
  floors: [0, 1, 2, 3, 4, 5, 10],
  roof: 6,
  fronts: [7, 8, 9],
  hazard: 11,
  /** Muelle: agua y agua bajo el borde de los tablones. Calle: marcas viales. */
  water: [12, 13, 15],
  waterEdge: 14,
  marks: [11, 12, 13],
} as const;
/** Fotogramas de props.png, en el orden de tools/sprites/build.mjs. */
export const PROP = {
  crate: 0,
  rack: 1,
  desk: 2,
  pedestal: 3,
  camera: 4,
  barrel: 5,
  woodCrate: 6,
  nets: 7,
  dumpster: 8,
  barrier: 9,
  vending: 10,
  planter: 11,
  server: 12,
  cooler: 13,
  copier: 14,
  bollard: 15,
  fishBoxes: 16,
  fuelPump: 17,
  hydrant: 18,
  trashBags: 19,
  arcade: 20,
} as const;
/** Presentación de cada jefe: fotograma de bossart.png (256x256), mote y color del panel. */
export const BOSS_ART = {
  fisher: { frame: 0, epithet: 'Capataz del muelle', color: 0xffc23a },
  colossus: { frame: 1, epithet: 'El muro de Halcyon', color: 0xff9d2a },
  boss: { frame: 2, epithet: 'Guardián de la cima', color: 0xff3c5a },
} as const satisfies Partial<Record<EnemyKind, { frame: number; epithet: string; color: number }>>;
export type BossArtKind = keyof typeof BOSS_ART;
export const isBossArtKind = (kind: string): kind is BossArtKind => Object.hasOwn(BOSS_ART, kind);
export const BOSS_ART_WIDTH = 256;
export const BOSS_ART_HEIGHT = 256;

/** Hoja de la Costurera: una fila de cuatro fotogramas de 56x60 mirando hacia abajo. */
export const SEAMSTRESS = { width: 56, height: 60, groundY: 46, frames: 4 } as const;

/** Fila de la hoja que corresponde a un ángulo en radianes. */
export function directionRow(angle: number, directions: number): number {
  const turn = Math.round((angle / (Math.PI * 2)) * directions);
  return ((turn % directions) + directions) % directions;
}

/** Accesorios de las transformaciones, en el orden de las filas de forms.png (dos por pieza). */
export const FORM_PARTS = [
  'caliber',
  'chem',
  'wire',
  'junk',
  'blood',
  'motion',
  'pack',
  'packTail',
] as const;

export type FormPart = (typeof FORM_PARTS)[number];

/** Van en la cabeza: se bajan lo que mida de menos la de cada personaje. */
export const HEAD_PARTS: readonly FormPart[] = ['wire', 'blood', 'pack'];

export const HEAD_DROP = { ronin: 0, nomad: 1, specter: 4, chrome: 4, punk: 4, oni: 2 } as const;

export const FORM_DIRECTIONS = 8;

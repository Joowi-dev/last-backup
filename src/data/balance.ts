import type { Modifier } from './implants';
// Todos los valores numéricos de la alpha en un único sitio, para poder ajustarlos jugando.
// [GDD]  = valor fijado en docs/GDD.md.
// [PROV] = valor provisional: el GDD no lo fija o lo marca como PENDIENTE.
// Tiempos en milisegundos, distancias en píxeles, velocidades en píxeles por segundo.

export const PLAYER = {
  maxIntegrity: 6, // [GDD] pendiente de ajuste (D3)
  hitInvulnMs: 800, // [GDD]
  radius: 7, // [PROV]
  speed: 140, // [PROV]
  accel: 1500, // [PROV]
  friction: 1300, // [PROV]
  dashSpeed: 430, // [PROV]
  dashMs: 160, // [PROV]
  dashRechargeMs: 700, // [PROV] por carga
  dashCharges: 1, // [PROV]
  critChance: 0.05, // [PROV]
  critMultiplier: 2, // [PROV]
  magnetRadius: 60, // [PROV]
  interactRadius: 28, // [PROV]
} as const;

export const HEAT = {
  max: 100, // [GDD]
  dash: 10, // [GDD]
  dissipationPerSecond: 12, // [GDD]
  idleMs: 1000, // [GDD]
  overclockFrom: 70, // [GDD]
  overclockBonus: 0.25, // [GDD] daño y cadencia
  lockMs: 1500, // [GDD]
  afterOverheat: 40, // [GDD]
  overheatDamage: 1, // [GDD] puede matar: [PROV]
} as const;

export const HACK = {
  range: 220, // [GDD]
  ram: 3, // [GDD]
  ramRechargeMs: 6000, // [GDD]
  castMs: 400, // [GDD]
  interruptedByDamage: true, // [PROV] decisión D4 (al interrumpirse no gasta RAM ni calor)
  cursorTolerance: 22, // [PROV] margen alrededor del cursor
  stunMs: 2000, // [GDD]
  allyMs: 10000, // [GDD]
  chainRange: 150, // [PROV] alcance del salto del Gusano
  explosionRadius: 80, // [PROV]
  explosionDamage: 14, // [PROV]
  explosionBossDamage: 32, // [PROV]
  // [PROV] dentro del rango 15-30 del GDD. Los que no aparecen solo se hackean con el Virus de psicosis.
  heat: {
    drone: 20,
    turret: 25,
    hound: 20,
    heavy: 30,
    harpoon: 25,
    brute: 30,
    riot: 25,
    sentry: 25,
    exo: 30,
    camera: 15,
    door: 20,
  } as Partial<Record<EnemyKind | 'camera' | 'door', number>>,
} as const;

// Mecánicas de calor, RAM y hackeo para todos los personajes. Todo [PROV].
/** Válvula de purga: suelta todo el calor en una onda; cuanto más calor, más grande y fuerte. */
export const VENT = {
  minHeat: 40,
  radius: 50,
  radiusPerHeat: 0.8,
  damagePer10Heat: 1.2,
} as const;

/** Descargador de RAM: gasta 1 de RAM, borra las balas cercanas y aturde; a nivel 3 también daña. */
export const DISCHARGE = { radius: 110, stunMs: 900, damage: 6 } as const;

/** Quien ha sido hackeado queda expuesto un tiempo y recibe más daño. */
export const EXPOSED = { ms: 4000, bonus: 0.4 } as const;

/** Por debajo de este calor cuentan los bonus «en frío». */
export const COLD_HEAT = 30;

export const IMPLANT_VALUES = {
  critBonus: 0.15, // [GDD]
  spreadMultiplier: 0.6, // [GDD]
  dissipationMultiplier: 1.5, // [GDD]
  slowMs: 2000, // [GDD]
  slowFactor: 0.35, // [PROV] velocidad del mundo en cámara lenta
  ramDamage: 5, // [PROV] daño de la embestida
  ramKnockback: 340, // [PROV]
  empTrailMs: 1300, // [PROV]
  empStunMs: 1800, // [PROV]
  empRadius: 22, // [PROV]
} as const;

export type WeaponId =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'revolver'
  | 'plasma'
  | 'sniper'
  | 'bouncer'
  | 'flamer'
  | 'darts'
  | 'frost'
  | 'crossbow'
  | 'mortar'
  | 'hive'
  | 'bigiron'
  | 'sickle'
  | 'condenser'
  // Armas de calor y de RAM.
  | 'thermal'
  | 'fusion'
  | 'boiler'
  | 'uplink'
  | 'leecher'
  // Armas de serie de cada personaje: solo van en la ranura 1, nunca se encuentran.
  | 'duelist'
  | 'scattergun'
  | 'pulser'
  | 'rivet'
  | 'shorty';

/** Forma con la que se pinta una bala del jugador. */
export type ShotShape = 'tracer' | 'pellet' | 'slug' | 'energy';

export interface WeaponDef {
  name: string;
  damage: number;
  intervalMs: number;
  pellets: number;
  /** Apertura total del cono de dispersión, en grados. */
  spreadDeg: number;
  bulletSpeed: number;
  rangePx: number;
  knockback: number;
  /** Munición máxima; `null` = infinita. */
  ammo: number | null;
  color: number;
  /** Forma de sus balas (shots.png); sin definir, trazadora. */
  shot?: ShotShape;
  /** Enemigos que atraviesa además del primero. */
  pierce?: number;
  /** Rebotes contra las paredes. */
  bounces?: number;
  /** Calor que da cada disparo. */
  heat?: number;
  /** Sonido sintetizado que usa. */
  sound: 'pistol' | 'smg' | 'shotgun';
  /** Arma de serie de un personaje: munición infinita y nunca sale en salas ni tiendas. */
  sidearm?: true;
  /** Lo que hace además de disparar; solo mientras es el arma que se empuña. */
  modifiers?: readonly Modifier[];
  note?: string;
}

// Daño, perdigones y munición infinita de la pistola: [GDD]. El resto: [PROV].
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    name: 'Pistola',
    damage: 2,
    intervalMs: 270,
    pellets: 1,
    spreadDeg: 3,
    bulletSpeed: 520,
    rangePx: 480,
    knockback: 40,
    ammo: null,
    color: 0x7df9ff,
    sound: 'pistol',
  },
  smg: {
    name: 'Subfusil',
    damage: 1,
    intervalMs: 85,
    pellets: 1,
    spreadDeg: 20,
    bulletSpeed: 500,
    rangePx: 360,
    knockback: 18,
    ammo: 260,
    color: 0xa6ff4d,
    sound: 'smg',
  },
  shotgun: {
    name: 'Escopeta',
    damage: 1,
    intervalMs: 600,
    pellets: 6,
    spreadDeg: 26,
    bulletSpeed: 470,
    rangePx: 210,
    knockback: 120,
    ammo: 55,
    color: 0xffb14d,
    shot: 'pellet',
    sound: 'shotgun',
  },
  revolver: {
    name: 'Revólver pesado',
    damage: 8,
    intervalMs: 640,
    pellets: 1,
    spreadDeg: 2,
    bulletSpeed: 620,
    rangePx: 460,
    knockback: 160,
    ammo: 36,
    color: 0xffe14d,
    shot: 'slug',
    pierce: 1,
    sound: 'shotgun',
  },
  plasma: {
    name: 'Fusil de plasma',
    damage: 3,
    intervalMs: 240,
    pellets: 1,
    spreadDeg: 6,
    bulletSpeed: 560,
    rangePx: 320,
    knockback: 45,
    ammo: 90,
    color: 0x58ff8a,
    shot: 'energy',
    sound: 'pistol',
  },
  sniper: {
    name: 'Rifle de precisión',
    damage: 12,
    intervalMs: 950,
    pellets: 1,
    spreadDeg: 0,
    bulletSpeed: 900,
    rangePx: 620,
    knockback: 200,
    ammo: 24,
    color: 0xff5d73,
    pierce: 3,
    sound: 'shotgun',
  },
  bouncer: {
    name: 'Clavadora rebotante',
    damage: 2,
    intervalMs: 200,
    pellets: 1,
    spreadDeg: 10,
    bulletSpeed: 430,
    rangePx: 520,
    knockback: 30,
    ammo: 150,
    color: 0xc88cff,
    shot: 'slug',
    bounces: 3,
    sound: 'smg',
  },
  flamer: {
    name: 'Lanzallamas',
    damage: 0.5,
    intervalMs: 80,
    pellets: 2,
    spreadDeg: 30,
    bulletSpeed: 260,
    rangePx: 105,
    knockback: 6,
    ammo: 280,
    color: 0xff7a2b,
    shot: 'pellet',
    pierce: 1,
    sound: 'smg',
  },
  darts: {
    name: 'Dardera',
    note: 'envenena',
    damage: 1.5,
    intervalMs: 190,
    pellets: 1,
    spreadDeg: 6,
    bulletSpeed: 520,
    rangePx: 380,
    knockback: 20,
    ammo: 160,
    color: 0x8ef05a,
    sound: 'pistol',
    modifiers: [{ stat: 'poison', op: 'add', value: 3 }],
  },
  frost: {
    name: 'Carámbano',
    note: 'a veces frena o aturde',
    damage: 3,
    intervalMs: 300,
    pellets: 1,
    spreadDeg: 5,
    bulletSpeed: 480,
    rangePx: 400,
    knockback: 40,
    ammo: 100,
    color: 0x9fe8ff,
    shot: 'energy',
    sound: 'pistol',
    modifiers: [
      { stat: 'slowShot', op: 'add', value: 0.4 },
      { stat: 'stunChance', op: 'add', value: 0.08 },
    ],
  },
  crossbow: {
    name: 'Ballesta triple',
    note: 'tres virotes que a veces frenan',
    damage: 3,
    intervalMs: 620,
    pellets: 3,
    spreadDeg: 24,
    bulletSpeed: 560,
    rangePx: 420,
    knockback: 70,
    ammo: 45,
    color: 0xd9c58a,
    pierce: 1,
    sound: 'shotgun',
    modifiers: [{ stat: 'slowShot', op: 'add', value: 0.25 }],
  },
  mortar: {
    name: 'Lanzabombonas',
    note: 'cada impacto estalla',
    damage: 6,
    intervalMs: 780,
    pellets: 1,
    spreadDeg: 4,
    bulletSpeed: 360,
    rangePx: 380,
    knockback: 180,
    ammo: 30,
    color: 0xff8a2c,
    shot: 'slug',
    sound: 'shotgun',
    modifiers: [
      { stat: 'explodeShot', op: 'add', value: 1 },
      { stat: 'bulletSize', op: 'mul', value: 2 },
    ],
  },
  hive: {
    name: 'Avispero',
    note: 'las balas persiguen',
    damage: 1,
    intervalMs: 110,
    pellets: 1,
    spreadDeg: 26,
    bulletSpeed: 300,
    rangePx: 480,
    knockback: 8,
    ammo: 220,
    color: 0xffe14d,
    shot: 'pellet',
    sound: 'smg',
    modifiers: [{ stat: 'homing', op: 'add', value: 6 }],
  },
  bigiron: {
    name: 'Hierro largo',
    note: 'tres balazos sueltos',
    damage: 4,
    intervalMs: 520,
    pellets: 3,
    spreadDeg: 22,
    bulletSpeed: 600,
    rangePx: 440,
    knockback: 120,
    ammo: 60,
    color: 0xc8b0a0,
    shot: 'slug',
    sound: 'shotgun',
  },
  sickle: {
    name: 'Hoz orbital',
    note: 'atraviesa y rebota',
    damage: 4,
    intervalMs: 430,
    pellets: 1,
    spreadDeg: 3,
    bulletSpeed: 420,
    rangePx: 520,
    knockback: 60,
    ammo: 60,
    color: 0xff6ad5,
    shot: 'energy',
    pierce: 2,
    bounces: 2,
    sound: 'smg',
    modifiers: [{ stat: 'wavy', op: 'add', value: 1 }],
  },
  condenser: {
    name: 'Condensador',
    note: 'mantén para cargar un rayo',
    damage: 5,
    intervalMs: 500,
    pellets: 1,
    spreadDeg: 0,
    bulletSpeed: 700,
    rangePx: 520,
    knockback: 90,
    // Doce rayos: cada uno gasta BEAM.ammo.
    ammo: 36,
    color: 0x58c8ff,
    shot: 'energy',
    sound: 'pistol',
    modifiers: [{ stat: 'beam', op: 'add', value: 1.6 }],
  },
  thermal: {
    name: 'Cañón térmico',
    note: 'sin munición: cada tiro calienta mucho',
    damage: 14,
    intervalMs: 700,
    pellets: 1,
    spreadDeg: 1,
    bulletSpeed: 700,
    rangePx: 520,
    knockback: 180,
    ammo: null,
    heat: 16,
    color: 0xff5a2b,
    shot: 'energy',
    pierce: 3,
    sound: 'shotgun',
  },
  fusion: {
    name: 'Ametralladora de fusión',
    note: 'sin munición: se calienta rápido',
    damage: 1.6,
    intervalMs: 90,
    pellets: 1,
    spreadDeg: 12,
    bulletSpeed: 520,
    rangePx: 380,
    knockback: 20,
    ammo: null,
    heat: 3.2,
    color: 0xffa24d,
    shot: 'energy',
    sound: 'smg',
  },
  boiler: {
    name: 'Caldera',
    note: 'más calor, más daño; las bajas enfrían',
    damage: 2.5,
    intervalMs: 260,
    pellets: 2,
    spreadDeg: 14,
    bulletSpeed: 440,
    rangePx: 300,
    knockback: 40,
    ammo: 120,
    heat: 3,
    color: 0xff3b5c,
    shot: 'pellet',
    sound: 'shotgun',
    modifiers: [
      { stat: 'heatDamage', op: 'add', value: 1 },
      { stat: 'killCool', op: 'add', value: 8 },
    ],
  },
  uplink: {
    name: 'Pistola de enlace',
    note: 'algunos impactos hackean gratis',
    damage: 2,
    intervalMs: 230,
    pellets: 1,
    spreadDeg: 4,
    bulletSpeed: 540,
    rangePx: 420,
    knockback: 30,
    ammo: 130,
    color: 0x3df4ff,
    shot: 'energy',
    sound: 'pistol',
    modifiers: [{ stat: 'hackShot', op: 'add', value: 0.1 }],
  },
  leecher: {
    name: 'Chupadatos',
    note: 'las bajas recargan RAM',
    damage: 3,
    intervalMs: 280,
    pellets: 1,
    spreadDeg: 5,
    bulletSpeed: 500,
    rangePx: 400,
    knockback: 40,
    ammo: 110,
    color: 0xc05cff,
    shot: 'energy',
    sound: 'pistol',
    modifiers: [{ stat: 'killRam', op: 'add', value: 2500 }],
  },
  // Armas de serie. Todas rondan el daño por segundo de la pistola (7,4). [PROV]
  duelist: {
    name: 'Pistola de duelo',
    damage: 5,
    intervalMs: 620,
    pellets: 1,
    spreadDeg: 1,
    bulletSpeed: 660,
    rangePx: 520,
    knockback: 110,
    ammo: null,
    color: 0xff8a8a,
    shot: 'slug',
    pierce: 1,
    sound: 'shotgun',
    sidearm: true,
  },
  scattergun: {
    name: 'Recortada de chatarra',
    damage: 1,
    intervalMs: 560,
    pellets: 4,
    spreadDeg: 30,
    bulletSpeed: 450,
    rangePx: 200,
    knockback: 90,
    ammo: null,
    color: 0xf0ac3c,
    shot: 'pellet',
    sound: 'shotgun',
    sidearm: true,
  },
  pulser: {
    name: 'Emisor de pulsos',
    damage: 1.2,
    intervalMs: 165,
    pellets: 1,
    spreadDeg: 6,
    bulletSpeed: 430,
    rangePx: 420,
    knockback: 20,
    ammo: null,
    color: 0x58ff8a,
    shot: 'energy',
    sound: 'pistol',
    sidearm: true,
  },
  rivet: {
    name: 'Remachadora',
    damage: 2.2,
    intervalMs: 300,
    pellets: 1,
    spreadDeg: 8,
    bulletSpeed: 480,
    rangePx: 380,
    knockback: 50,
    ammo: null,
    color: 0x7ae83a,
    shot: 'slug',
    bounces: 1,
    sound: 'smg',
    sidearm: true,
  },
  shorty: {
    name: 'Subfusil corto',
    damage: 0.9,
    intervalMs: 115,
    pellets: 1,
    spreadDeg: 16,
    bulletSpeed: 500,
    rangePx: 300,
    knockback: 16,
    ammo: null,
    color: 0xff4a50,
    sound: 'smg',
    sidearm: true,
  },
};

/** Armas que se pueden encontrar: todas menos las de serie. */
export const FOUND_WEAPONS = (Object.keys(WEAPONS) as WeaponId[]).filter(
  (id) => WEAPONS[id].sidearm !== true && id !== 'pistol',
);

export type EnemyKind =
  | 'guard'
  | 'drone'
  | 'turret'
  | 'hound'
  | 'heavy'
  | 'boss'
  | 'thug'
  | 'smuggler'
  | 'firebug'
  | 'harpoon'
  | 'brute'
  | 'fisher'
  | 'officer'
  | 'riot'
  | 'marksman'
  | 'grenadier'
  | 'sentry'
  | 'exo'
  | 'colossus'
  | 'gull'
  | 'scrapper'
  | 'copter'
  | 'courier'
  | 'blade'
  | 'demolisher';

export interface EnemyDef {
  name: string;
  radius: number;
  hp: number;
  speed: number;
  /** Integridad que quita cada golpe. */
  damage: number;
  credits: number;
  /** Coste dentro del presupuesto de una oleada. */
  cost: number;
  /** Primera sala (0 = inicial) en la que puede aparecer. */
  fromStep: number;
  /** Efecto del hackeo; `null` = no hackeable. */
  hack: 'explode' | 'ally' | 'stun' | null;
  /** Aviso previo al ataque (GDD §6.6: al menos 500 ms). */
  telegraphMs: number;
  bulletSpeed: number;
  /** 0 = no se mueve al recibir impactos. */
  knockbackFactor: number;
  flying: boolean;
  color: number;
  /** Jefe de nivel: no se aturde, no tiene variantes y su muerte acaba el nivel. */
  boss?: true;
  /** Fijo en un hueco de torreta (t) de la sala. */
  fixed?: true;
  /** Escudo frontal: para las balas que le llegan de frente dentro de este arco. */
  frontArcDeg?: number;
  /** Multiplicador del daño que recibe mientras se recupera de una embestida. */
  exposed?: number;
}

/** Todo ataque avisa al menos con este tiempo (GDD §5), por rápido que vaya el enemigo. */
export const MIN_TELEGRAPH_MS = 500;

// Comportamiento y qué se puede hackear: [GDD]. Todos los números: [PROV].
export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  guard: {
    name: 'Guardia corporativo',
    radius: 8,
    hp: 8,
    speed: 72,
    damage: 0.5,
    credits: 4,
    cost: 2,
    fromStep: 0,
    hack: null,
    telegraphMs: 500,
    bulletSpeed: 190,
    knockbackFactor: 1,
    flying: false,
    color: 0xff5d73,
  },
  drone: {
    name: 'Dron vigía',
    radius: 7,
    hp: 5,
    speed: 120,
    damage: 0.5,
    credits: 3,
    cost: 2,
    fromStep: 0,
    hack: 'explode',
    telegraphMs: 500,
    bulletSpeed: 170,
    knockbackFactor: 1.2,
    flying: true,
    color: 0xff9d3c,
  },
  turret: {
    name: 'Torreta',
    radius: 11,
    hp: 14,
    speed: 0,
    damage: 0.5,
    credits: 4,
    cost: 3,
    fromStep: 1,
    hack: 'ally',
    telegraphMs: 650,
    bulletSpeed: 250,
    knockbackFactor: 0,
    flying: false,
    color: 0xff3cae,
    fixed: true,
  },
  hound: {
    name: 'Sabueso mecánico',
    radius: 8,
    hp: 7,
    speed: 112,
    damage: 1,
    credits: 3,
    cost: 2,
    fromStep: 1,
    hack: 'stun',
    telegraphMs: 520,
    bulletSpeed: 0,
    knockbackFactor: 0.8,
    flying: false,
    color: 0xffe14d,
  },
  heavy: {
    name: 'Pesado',
    radius: 13,
    hp: 42,
    speed: 40,
    damage: 1,
    credits: 14,
    cost: 6,
    fromStep: 5,
    hack: 'stun',
    telegraphMs: 750,
    bulletSpeed: 210,
    knockbackFactor: 0.15,
    flying: false,
    color: 0xc05cff,
  },
  boss: {
    name: 'CERBERO',
    radius: 26,
    hp: 750,
    speed: 34,
    damage: 0.5,
    credits: 50,
    cost: 0,
    fromStep: 99,
    hack: null,
    telegraphMs: 850,
    bulletSpeed: 200,
    knockbackFactor: 0,
    flying: false,
    color: 0xff2b4d,
    boss: true,
  },
  // Nivel 1, el muelle: gente sin apenas implantes y con armas de chatarra. Todo [PROV].
  thug: {
    name: 'Estibador',
    radius: 8,
    hp: 7,
    speed: 98,
    damage: 0.5,
    credits: 3,
    cost: 2,
    fromStep: 0,
    hack: null,
    telegraphMs: 550,
    bulletSpeed: 0,
    knockbackFactor: 1.1,
    flying: false,
    color: 0xd98b4a,
  },
  smuggler: {
    name: 'Contrabandista',
    radius: 8,
    hp: 6,
    speed: 72,
    damage: 0.5,
    credits: 4,
    cost: 2,
    fromStep: 0,
    hack: null,
    telegraphMs: 600,
    bulletSpeed: 165,
    knockbackFactor: 1,
    flying: false,
    color: 0xc9a15a,
  },
  firebug: {
    name: 'Incendiaria',
    radius: 8,
    hp: 6,
    speed: 78,
    damage: 0.5,
    credits: 4,
    cost: 3,
    fromStep: 1,
    hack: null,
    telegraphMs: 600,
    bulletSpeed: 0,
    knockbackFactor: 1,
    flying: false,
    color: 0xff7a2b,
  },
  harpoon: {
    name: 'Arpón de cubierta',
    radius: 11,
    hp: 14,
    speed: 0,
    damage: 1,
    credits: 4,
    cost: 3,
    fromStep: 1,
    hack: 'ally',
    telegraphMs: 750,
    bulletSpeed: 320,
    knockbackFactor: 0,
    flying: false,
    color: 0x6fd0e0,
    fixed: true,
  },
  brute: {
    name: 'Capataz',
    radius: 13,
    hp: 38,
    speed: 50,
    damage: 1,
    credits: 12,
    cost: 6,
    fromStep: 5,
    hack: 'stun',
    telegraphMs: 800,
    bulletSpeed: 0,
    knockbackFactor: 0.2,
    flying: false,
    color: 0xe0703a,
  },
  fisher: {
    name: 'EL SALITRE',
    radius: 20,
    hp: 340,
    speed: 46,
    damage: 0.5,
    credits: 40,
    cost: 0,
    fromStep: 99,
    hack: null,
    telegraphMs: 800,
    bulletSpeed: 210,
    knockbackFactor: 0,
    flying: false,
    color: 0x4ad8c8,
    boss: true,
  },
  // Nivel 2, la calle: seguridad privada con equipo de verdad. Todo [PROV].
  officer: {
    name: 'Agente de seguridad',
    radius: 8,
    hp: 9,
    speed: 80,
    damage: 0.5,
    credits: 4,
    cost: 2,
    fromStep: 0,
    hack: null,
    telegraphMs: 500,
    bulletSpeed: 235,
    knockbackFactor: 1,
    flying: false,
    color: 0x4aa8ff,
  },
  riot: {
    name: 'Antidisturbios',
    radius: 10,
    hp: 12,
    speed: 62,
    damage: 1,
    credits: 5,
    cost: 3,
    fromStep: 0,
    hack: 'stun',
    telegraphMs: 600,
    bulletSpeed: 0,
    knockbackFactor: 0.5,
    flying: false,
    color: 0x9aa4d8,
    frontArcDeg: 110,
  },
  marksman: {
    name: 'Tirador',
    radius: 8,
    hp: 7,
    speed: 66,
    damage: 1,
    credits: 5,
    cost: 3,
    fromStep: 1,
    hack: null,
    telegraphMs: 1000,
    bulletSpeed: 560,
    knockbackFactor: 1,
    flying: false,
    color: 0xff3c5a,
  },
  grenadier: {
    name: 'Granadero',
    radius: 8,
    hp: 9,
    speed: 70,
    damage: 1,
    credits: 5,
    cost: 3,
    fromStep: 2,
    hack: null,
    telegraphMs: 650,
    bulletSpeed: 0,
    knockbackFactor: 1,
    flying: false,
    color: 0xb8e04a,
  },
  sentry: {
    name: 'Centinela',
    radius: 11,
    hp: 16,
    speed: 0,
    damage: 0.5,
    credits: 4,
    cost: 3,
    fromStep: 1,
    hack: 'ally',
    telegraphMs: 650,
    bulletSpeed: 260,
    knockbackFactor: 0,
    flying: false,
    color: 0x3df4ff,
    fixed: true,
  },
  exo: {
    name: 'Exosoldado',
    radius: 13,
    hp: 46,
    speed: 44,
    damage: 0.5,
    credits: 14,
    cost: 6,
    fromStep: 5,
    hack: 'stun',
    telegraphMs: 800,
    bulletSpeed: 245,
    knockbackFactor: 0.15,
    flying: false,
    color: 0xffb03a,
  },
  colossus: {
    name: 'EL BASTIÓN',
    radius: 22,
    hp: 540,
    speed: 40,
    damage: 0.5,
    credits: 45,
    cost: 0,
    fromStep: 99,
    hack: null,
    telegraphMs: 850,
    bulletSpeed: 230,
    knockbackFactor: 0,
    flying: false,
    color: 0xffd23f,
    boss: true,
    exposed: 1.75,
  },
  // Segunda tanda: dos más por nivel, con comportamientos que ya existen. Todo [PROV].
  gull: {
    name: 'Gaviota de chatarra',
    radius: 7,
    hp: 3,
    speed: 130,
    damage: 0.5,
    credits: 2,
    cost: 1,
    fromStep: 1,
    hack: 'explode',
    telegraphMs: 550,
    bulletSpeed: 200,
    knockbackFactor: 1.4,
    flying: true,
    color: 0xe8e4d0,
  },
  scrapper: {
    name: 'Desguazador',
    radius: 8,
    hp: 8,
    speed: 80,
    damage: 1,
    credits: 4,
    cost: 3,
    fromStep: 2,
    hack: 'stun',
    telegraphMs: 650,
    bulletSpeed: 0,
    knockbackFactor: 0.8,
    flying: false,
    color: 0xc0602a,
  },
  copter: {
    name: 'Dron antidisturbios',
    radius: 9,
    hp: 6,
    speed: 85,
    damage: 0.5,
    credits: 4,
    cost: 3,
    fromStep: 1,
    hack: 'explode',
    telegraphMs: 650,
    bulletSpeed: 210,
    knockbackFactor: 0.9,
    flying: true,
    color: 0x3df4ff,
  },
  courier: {
    name: 'Repartidor',
    radius: 8,
    hp: 6,
    speed: 110,
    damage: 0.5,
    credits: 3,
    cost: 2,
    fromStep: 0,
    hack: 'stun',
    telegraphMs: 550,
    bulletSpeed: 0,
    knockbackFactor: 1.2,
    flying: false,
    color: 0xb8ff4a,
  },
  blade: {
    name: 'Ejecutor',
    radius: 8,
    hp: 10,
    speed: 105,
    damage: 1,
    credits: 5,
    cost: 3,
    fromStep: 1,
    hack: 'ally',
    telegraphMs: 520,
    bulletSpeed: 0,
    knockbackFactor: 0.9,
    flying: false,
    color: 0xd0d8ff,
  },
  demolisher: {
    name: 'Dinamitero',
    radius: 8,
    hp: 9,
    speed: 66,
    damage: 1,
    credits: 5,
    cost: 3,
    fromStep: 2,
    hack: 'stun',
    telegraphMs: 600,
    bulletSpeed: 0,
    knockbackFactor: 1,
    flying: false,
    color: 0xff8a2b,
  },
};

/** Tiradores: avanzan, apuntan, disparan una ráfaga y se cubren. Todo [PROV]. */
export interface GunnerTactics {
  range: number;
  burst: number;
  shotGapMs: number;
  coverWaitMs: number;
  strafeMs: number;
  spreadDeg: number;
  /** Balas por disparo, abiertas en `spreadDeg`. */
  pellets: number;
  /** Distancia a la que deja de acercarse; si el jugador está más cerca que `flee`, se aleja. */
  keep: number;
  flee: number;
  /** Pausa entre ráfagas. */
  restMs: readonly [number, number];
}

export const GUNNERS: Partial<Record<EnemyKind, GunnerTactics>> = {
  guard: {
    range: 240,
    burst: 3,
    shotGapMs: 110,
    coverWaitMs: 650,
    strafeMs: 900,
    spreadDeg: 8,
    pellets: 1,
    keep: 110,
    flee: 0,
    restMs: [500, 1100],
  },
  smuggler: {
    range: 190,
    burst: 1,
    shotGapMs: 0,
    coverWaitMs: 700,
    strafeMs: 800,
    spreadDeg: 34,
    pellets: 4,
    keep: 90,
    flee: 0,
    restMs: [900, 1500],
  },
  officer: {
    range: 270,
    burst: 4,
    shotGapMs: 95,
    coverWaitMs: 600,
    strafeMs: 900,
    spreadDeg: 10,
    pellets: 1,
    keep: 140,
    flee: 0,
    restMs: [500, 1000],
  },
  marksman: {
    range: 480,
    burst: 1,
    shotGapMs: 0,
    coverWaitMs: 900,
    strafeMs: 700,
    spreadDeg: 0,
    pellets: 1,
    keep: 300,
    flee: 170,
    restMs: [1200, 1800],
  },
  exo: {
    range: 240,
    burst: 12,
    shotGapMs: 65,
    coverWaitMs: 500,
    strafeMs: 700,
    spreadDeg: 26,
    pellets: 1,
    keep: 110,
    flee: 0,
    restMs: [900, 1400],
  },
};

/** Fijos: giran hacia su objetivo y disparan. Todo [PROV]. */
export interface TurretTactics {
  range: number;
  turnPerSecond: number;
  burst: number;
  shotGapMs: number;
  reloadMs: number;
  pellets: number;
  spreadDeg: number;
  /** Daño de sus balas cuando está de tu lado. */
  allyDamage: number;
  /** El arpón arrastra hacia la arponera a quien alcanza. */
  hook: boolean;
}

export const TURRETS: Partial<Record<EnemyKind, TurretTactics>> = {
  turret: {
    range: 420,
    turnPerSecond: 2.2,
    burst: 4,
    shotGapMs: 90,
    reloadMs: 1100,
    pellets: 1,
    spreadDeg: 0,
    allyDamage: 2,
    hook: false,
  },
  harpoon: {
    range: 360,
    turnPerSecond: 1.5,
    burst: 1,
    shotGapMs: 0,
    reloadMs: 1900,
    pellets: 1,
    spreadDeg: 0,
    allyDamage: 4,
    hook: true,
  },
  sentry: {
    range: 380,
    turnPerSecond: 2,
    burst: 3,
    shotGapMs: 140,
    reloadMs: 1300,
    pellets: 3,
    spreadDeg: 26,
    allyDamage: 2,
    hook: false,
  },
};

/** Embisten en línea recta tras un aviso. Todo [PROV]. */
export interface ChargerTactics {
  triggerRange: number;
  chargeSpeed: number;
  chargeMs: number;
  recoverMs: number;
  /** Giro máximo mientras se acerca; `null` = se encara al instante. */
  turnPerSecond: number | null;
}

export const CHARGERS: Partial<Record<EnemyKind, ChargerTactics>> = {
  hound: {
    triggerRange: 140,
    chargeSpeed: 430,
    chargeMs: 430,
    recoverMs: 750,
    turnPerSecond: null,
  },
  riot: { triggerRange: 150, chargeSpeed: 340, chargeMs: 480, recoverMs: 1200, turnPerSecond: 2.4 },
  scrapper: {
    triggerRange: 160,
    chargeSpeed: 380,
    chargeMs: 450,
    recoverMs: 1000,
    turnPerSecond: 2,
  },
  courier: {
    triggerRange: 200,
    chargeSpeed: 460,
    chargeMs: 380,
    recoverMs: 700,
    turnPerSecond: 3.2,
  },
};

/** Cuerpo a cuerpo: se acercan, avisan y golpean en un arco. Todo [PROV]. */
export interface BrawlerTactics {
  /** Distancia a la que empieza el golpe. */
  reach: number;
  radius: number;
  arcDeg: number;
  recoverMs: number;
}

export const BRAWLERS: Partial<Record<EnemyKind, BrawlerTactics>> = {
  thug: { reach: 30, radius: 40, arcDeg: 120, recoverMs: 650 },
  brute: { reach: 48, radius: 66, arcDeg: 360, recoverMs: 950 },
  blade: { reach: 34, radius: 46, arcDeg: 150, recoverMs: 550 },
};

/** Lanzan algo que cae donde estabas, marcado en el suelo. Todo [PROV]. */
export interface ThrowerTactics {
  range: number;
  keep: number;
  radius: number;
  flightMs: number;
  reloadMs: number;
  count: number;
  /** Separación entre los que lanza a la vez. */
  spread: number;
  effect: 'blast' | 'fire';
  damage: number;
}

export const THROWERS: Partial<Record<EnemyKind, ThrowerTactics>> = {
  firebug: {
    range: 250,
    keep: 150,
    radius: 30,
    flightMs: 900,
    reloadMs: 2300,
    count: 1,
    spread: 0,
    effect: 'fire',
    damage: 0.5,
  },
  grenadier: {
    range: 280,
    keep: 170,
    radius: 42,
    flightMs: 1000,
    reloadMs: 2600,
    count: 2,
    spread: 56,
    effect: 'blast',
    damage: 1,
  },
  demolisher: {
    range: 300,
    keep: 190,
    radius: 50,
    flightMs: 1100,
    reloadMs: 3000,
    count: 3,
    spread: 70,
    effect: 'blast',
    damage: 1,
  },
};

/** Voladores: orbitan alrededor de su objetivo y disparan tras un aviso. Todo [PROV]. */
export interface DroneTactics {
  orbit: number;
  turnPerSecond: number;
  reloadMs: number;
  range: number;
  pellets: number;
  spreadDeg: number;
}

export const DRONES: Partial<Record<EnemyKind, DroneTactics>> = {
  drone: { orbit: 115, turnPerSecond: 1.1, reloadMs: 1500, range: 230, pellets: 1, spreadDeg: 0 },
  gull: { orbit: 90, turnPerSecond: 1.6, reloadMs: 1700, range: 200, pellets: 1, spreadDeg: 0 },
  copter: { orbit: 140, turnPerSecond: 0.8, reloadMs: 2000, range: 260, pellets: 3, spreadDeg: 30 },
};

/** Fuego y redes que quedan en el suelo. [PROV] */
export const HAZARDS = { fireDamage: 0.5, fireMs: 2600, netSlow: 0.45, netMs: 2400 } as const;

// Detalle de los patrones de ataque. Todo [PROV].
export const TACTICS = {
  spawnMs: 800,
  heavy: { range: 175, pellets: 7, spreadDeg: 46, reloadMs: 1300 },
  boss: {
    phaseTwoAt: 0.5, // [GDD]
    phaseTwoSpeed: 1.35,
    idleMs: 750,
    sweepMs: 1800,
    sweepArcDeg: 115,
    /** Largo del cono de aviso del barrido. */
    sweepRange: 300,
    sweepShotMs: 60,
    missileCount: 5,
    missileCountPhaseTwo: 7,
    missileDelayMs: 1000,
    missileStaggerMs: 140,
    missileRadius: 36,
    missileSpread: 120,
    missileDamage: 1,
    drones: 5, // el GDD pide 2; subido a petición [PROV]
    droneOrbit: 72,
    resummonMs: 8000,
    contactDamage: 1,
  },
  // Salitre, jefe del muelle: arpón que arrastra, redes y un barrido con el ancla. Todo [PROV].
  fisher: {
    phaseTwoAt: 0.5,
    phaseTwoSpeed: 1.3,
    idleMs: 800,
    keep: 150,
    hookLength: 330,
    hookSpeed: 520,
    anchorRadius: 92,
    anchorDamage: 1,
    netCount: 3,
    netCountPhaseTwo: 5,
    netRadius: 40,
    netDelayMs: 950,
    netSpread: 90,
    crew: 4,
    contactDamage: 1,
  },
  // Bastión, jefe de la calle: embiste, golpea el suelo y barre con el cañón. Todo [PROV].
  colossus: {
    phaseTwoAt: 0.5,
    phaseTwoSpeed: 1.3,
    idleMs: 700,
    chargeSpeed: 400,
    chargeMs: 1100,
    stunnedMs: 1700,
    /** Pausa tras una embestida que no choca con nada. */
    recoverMs: 450,
    poundRadius: 104,
    poundRange: 120,
    poundDamage: 1,
    ring: 12,
    cannonWaves: 3,
    cannonPellets: 5,
    cannonSpreadDeg: 50,
    cannonGapMs: 260,
    /** Largo del cono de aviso del barrido. */
    cannonRange: 330,
    debris: 4,
    /** Distancia al jugador de los cascotes que no le caen encima. */
    debrisMinSpread: 40,
    debrisMaxSpread: 130,
    debrisRadius: 38,
    debrisDelayMs: 1000,
    guards: 4,
    resummonMs: 10000,
    contactDamage: 1,
  },
} as const;

/** Arpones (Salitre y la arponera): tiran del jugador hacia quien lo lanzó. Todo [PROV]. */
export const HOOK = {
  pullSpeed: 330,
  pullMs: 420,
} as const;

/** Daño de las balas de un enemigo que ha cambiado de bando sin tabla propia. [PROV] */
export const ALLY_SHOT_DAMAGE = 2;

/** Multiplica todo el daño que hacen los enemigos y sus peligros (no el sobrecalentamiento). [PROV] */
export const ENEMY_DAMAGE = 2;

/**
 * Salas élite: oleada más grande, enemigos con más vida y un minijefe (el enemigo de élite del
 * nivel) con mucha más vida y su propia barra. [PROV]
 */
export const ELITE = { budget: 1.2, hp: 1.3, leaderHp: 3 } as const;

/** Multiplica el tamaño de las oleadas en cada nivel. [PROV] */
export const DIFFICULTY = { budget: [1.15, 1.5, 1.9] } as const;

// Economía y estructura de la partida. Todo [PROV] salvo lo indicado.
export const RUN = {
  rooms: 8, // [GDD] salas antes del jefe de cada nivel
  baseBudget: 6,
  budgetPerStep: 1.5,
  /** Cada nivel empieza con oleadas algo más grandes. */
  budgetPerSector: 2,
  /** Integridad que devuelve vencer a un jefe que no es el último. */
  bossHeal: 3,
  reinforcementFactor: 0.6,
  noCameraFactor: 1.35,
  reinforcementDelayMs: 1500,
  victoryDelayMs: 2600,
  healDropChance: 0.05,
  ammoDropChance: 0.1,
  healDrop: 0.5,
  ammoDropFraction: 0.25,
  clearAmmoFraction: 0.2,
  /** Parte de los créditos de cada enemigo que de verdad suelta. */
  killCreditShare: 0.4,
  rewardHeal: 2,
  rewardCredits: 15,
  // Los fragmentos se ganan despacio: una partida ganada da unos 15. [PROV]
  rewardFragments: 1,
  eliteFragments: 1,
  bossFragments: 2,
  secretCredits: 15,
  secretFragments: 1,
  restHeal: 3,
  implantPrice: 50,
  weaponPrice: 40,
  healPrice: 18,
  shopHeal: 2,
  ammoPrice: 10,
  debtPerBackup: 12500,
} as const;

// Contratos: un implante a nivel 3 a cambio de un precio que dura toda la partida. Todo [PROV].
export const CONTRACT = {
  integrity: 2,
  minIntegrity: 2,
  debt: 40000,
  fragmentShare: 0.5,
  clinicChance: 0.4,
} as const;

/**
 * El eco de la partida anterior: minijefe con la build con la que moriste. [PROV]
 * Vida = base del cuerpo × (`hp` + `hpPerPiece` por implante u objeto que llevaba), hasta `maxHp`.
 * Dispara una bala más por cada `piecesPerShot` piezas (y por cada objeto de calibre), hasta
 * `maxVolley`, abiertas `spread` radianes entre sí. Al caer deja elegir entre hasta `choices`
 * objetos suyos.
 */
export const ECHO = {
  hp: 5,
  hpPerPiece: 0.5,
  maxHp: 12,
  piecesPerShot: 4,
  maxVolley: 3,
  spread: 0.22,
  choices: 2,
} as const;

// Sensaciones. Todo [PROV]. `shake` es la fracción del tamaño de la cámara.
export const FX = {
  cameraLerp: 0.12,
  cameraLookAhead: 0.25,
  /** Ante una fachada, la sala empieza congelada y enseñándola antes de bajar al jugador. */
  facadeIntroMs: 1500,
  facadePanMs: 550,
  /** Largo del aviso de los disparos sin alcance propio. */
  telegraphLength: 260,
  hitStopKillMs: 35,
  hitStopHurtMs: 60,
  hitStopBossMs: 140,
  shakeShot: {
    pistol: 0.0012,
    smg: 0.0012,
    shotgun: 0.005,
    revolver: 0.004,
    plasma: 0.0015,
    sniper: 0.006,
    bouncer: 0.0012,
    flamer: 0.0006,
    duelist: 0.004,
    scattergun: 0.004,
    pulser: 0.0012,
    rivet: 0.0012,
    shorty: 0.0012,
    darts: 0.0012,
    frost: 0.0015,
    crossbow: 0.004,
    mortar: 0.006,
    hive: 0.001,
    bigiron: 0.005,
    sickle: 0.002,
    condenser: 0.004,
    thermal: 0.006,
    fusion: 0.0012,
    boiler: 0.004,
    uplink: 0.0012,
    leecher: 0.0015,
  } satisfies Record<WeaponId, number>,
  shakeHurt: 0.012,
  shakeExplosion: 0.01,
} as const;

// Implantes del GDD §6.5 definidos como modificadores de estadísticas: las entidades no conocen implantes concretos.
// Las pasivas de los protagonistas (data/heroes.ts) usan los mismos modificadores.
import type { AbilityId } from './abilities';
import { HACK, IMPLANT_VALUES, PLAYER } from './balance';

/** Nivel máximo de un implante. Repetir uno que ya se lleva lo sube de nivel. */
export const MAX_LEVEL = 3;

/** Un valor por nivel (1, 2 y 3). */
export type PerLevel = readonly [number, number, number];

export const SLOTS = ['eyes', 'arms', 'legs', 'nerves', 'skin', 'deck'] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_NAMES: Record<Slot, string> = {
  eyes: 'Ojos',
  arms: 'Brazos',
  legs: 'Piernas',
  nerves: 'S. nervioso',
  skin: 'Piel',
  deck: 'Deck',
};

export interface PlayerStats {
  /** Bajas que hacen falta para curar con la sanguijuela; 0 = no la lleva. */
  leechKills: number;
  /** Cada tantos disparos sale un obús; 0 = nunca. */
  shellEvery: number;
  /** Deja charcos tóxicos al andar. */
  toxicTrail: number;
  /** Daño de la descarga automática. */
  arcPulse: number;
  /** Máximo de chatarra orbitando. */
  scrapShield: number;
  /** Daño de las púas que sueltan los muertos. */
  spines: number;
  /** Daño de la corona de balas del dash. */
  dashRing: number;
  /** Las mascotas también disparan. */
  petFrenzy: number;
  /** Probabilidad de que un impacto estalle. */
  explodeShot: number;
  /** Probabilidad de frenar con un impacto. */
  slowShot: number;
  /** Las balas ondulan. */
  wavy: number;
  /** Fracción de vida por debajo de la que un impacto remata. */
  execute: number;
  /** Multiplicador del empuje. */
  knockback: number;
  /** Daño del pulso periódico. */
  nova: number;
  /** Daño que traen los enemigos al aparecer. */
  welcome: number;
  critChance: number;
  thermalVision: number;
  spreadMultiplier: number;
  dashDamage: number;
  dashCharges: number;
  dashEmp: number;
  /** Esquivar por poco frena el tiempo, y se puede disparar durante el dash. */
  reflex: number;
  /** El hackeo también enloquece a guardias, sabuesos y pesados. */
  psychosis: number;
  roomShield: number;
  dissipationMultiplier: number;
  hackChain: number;
  ram: number;
  /** El dash acaba con un tajo de sable. */
  dashSlash: number;
  /** Cada hackeo suelta una descarga alrededor del jugador. */
  hackShock: number;
  /** Recibir daño no interrumpe el hackeo. */
  hackSteady: number;
  /** Sobrecalentarse hace estallar el calor en vez de quitar integridad. */
  purge: number;
  /** Multiplicador de la recarga de la habilidad de brazos. */
  armsCooldown: number;
  /** Daño añadido por cada punto de integridad que falta. */
  fury: number;
  /** Multiplicador de la probabilidad de que un enemigo suelte munición. */
  ammoDrop: number;
  /** Multiplicador de los precios. */
  price: number;
  /** Rebotes de las balas contra las paredes. */
  bounces: number;
  /** Enemigos que atraviesa cada bala además del primero. */
  pierce: number;
  /** Giro de las balas hacia el enemigo más cercano, en radianes por segundo. */
  homing: number;
  fireRate: number;
  moveSpeed: number;
  /** Daño de la onda con la que termina el dash. */
  dashBlast: number;
  dashRecharge: number;
  /** Integridad que se recupera al despejar una sala. */
  clearHeal: number;
  /** Daño del estallido al recibir un golpe. */
  thorns: number;
  /** Multiplicador del tiempo de recarga de la RAM. */
  ramRecharge: number;
  creditBonus: number;
  magnet: number;
  /** Cadencia durante los segundos siguientes a una baja. */
  killBoost: number;
  /** Duración de los enemigos puestos de tu lado. */
  allyTime: number;
  /** Daño añadido de las balas a los enemigos intactos. */
  firstStrike: number;
  /** Balas añadidas a cada disparo. */
  extraPellets: number;
  /** Multiplicador del daño de las balas. */
  bulletDamage: number;
  /** Daño añadido de las balas con el calor al máximo; en proporción con menos. */
  heatDamage: number;
  /** Daño de la mina que deja el dash. */
  dashMine: number;
  /** Daño añadido de las balas mientras te mueves. */
  moveDamage: number;
  /** Bajas que hacen falta para recuperar integridad; 0 = nunca. */
  bloodKills: number;
  /** Multiplicador del daño recibido en overclock. */
  hotArmor: number;
  /** Calor que quita cada hackeo, en lugar de darlo. */
  hackCool: number;
  /** Multiplicador del tiempo que tarda un hackeo. */
  hackTime: number;
  /** Multiplicador del alcance del hackeo. */
  hackRange: number;
  /** Probabilidad de que un impacto hackee gratis. */
  hackShot: number;
  /** Daño añadido contra quien se ha hackeado. */
  exploit: number;
  /** Multiplicador de la purga de calor. */
  ventPower: number;
  /** Daño de la descarga de RAM. */
  dischargeDamage: number;
  /** Calor que quita la descarga de RAM. */
  dischargeCool: number;
  /** Daño añadido con el calor bajo. */
  coldDamage: number;
  /** Velocidad añadida con el calor al máximo. */
  heatSpeed: number;
  /** RAM que se recupera al sobrecalentarse. */
  overheatRam: number;
  /** Puntos de calor antes de tiempo a los que empieza el overclock. */
  overclockShift: number;
  /** Multiplicador del calor de las armas. */
  weaponHeat: number;
  // De aquí al final, solo las sinergias (data/synergies.ts).
  /** Al rebotar, la bala sale hacia un enemigo. */
  bounceSeek: number;
  /** Daño que suma cada rebote. */
  bounceDamage: number;
  wallPierce: number;
  /** Dashes que devuelve matar con las cuchillas. */
  bladeDash: number;
  /** RAM que devuelve el pulso por enemigo, como máximo. */
  pulseRam: number;
  overclockBonus: number;
  /** Multiplicador del radio de minas y granadas. */
  blastRadius: number;
  /** Se suma al multiplicador del ataque desde el camuflaje. */
  ambush: number;
  frenzyThorns: number;
  /** Milisegundos de recarga de RAM que da cada dash. */
  dashRam: number;
  oneShotHeal: number;
  /** Milisegundos de aturdimiento del latigazo. */
  wireStun: number;
  /** Milisegundos de cámara lenta tras hackear. */
  hackSlow: number;
  shieldBoost: number;
  /** Milisegundos de aturdimiento de la onda del dash. */
  blastStun: number;
  /** Lente de descarga: los disparos se cargan y salen como un rayo; multiplica su daño. */
  beam: number;
  // De aquí al final, sobre todo objetos (data/relics.ts).
  range: number;
  bulletSpeed: number;
  bulletSize: number;
  /** Las balas dan media vuelta a mitad de vuelo. */
  boomerang: number;
  /** Daño que ganan las balas mientras vuelan. */
  growth: number;
  backShot: number;
  splitShot: number;
  /** Daño por segundo del veneno de los impactos. */
  poison: number;
  stunChance: number;
  /** Parte del daño que salta a otro enemigo cercano. */
  chain: number;
  blastChance: number;
  killBlast: number;
  /** Milisegundos de recarga de RAM por baja. */
  killRam: number;
  killCool: number;
  luck: number;
  revive: number;
  clearCredits: number;
  petDamage: number;
  petRate: number;
}

export const BASE_STATS: Readonly<PlayerStats> = {
  leechKills: 0,
  shellEvery: 0,
  toxicTrail: 0,
  arcPulse: 0,
  scrapShield: 0,
  spines: 0,
  dashRing: 0,
  petFrenzy: 0,
  explodeShot: 0,
  slowShot: 0,
  wavy: 0,
  execute: 0,
  knockback: 1,
  nova: 0,
  welcome: 0,
  critChance: PLAYER.critChance,
  thermalVision: 0,
  spreadMultiplier: 1,
  dashDamage: 0,
  dashCharges: PLAYER.dashCharges,
  dashEmp: 0,
  reflex: 0,
  psychosis: 0,
  roomShield: 0,
  dissipationMultiplier: 1,
  hackChain: 0,
  ram: HACK.ram,
  dashSlash: 0,
  hackShock: 0,
  hackSteady: 0,
  purge: 0,
  armsCooldown: 1,
  fury: 0,
  ammoDrop: 1,
  price: 1,
  bounces: 0,
  pierce: 0,
  homing: 0,
  fireRate: 1,
  moveSpeed: 1,
  dashBlast: 0,
  dashRecharge: 1,
  clearHeal: 0,
  thorns: 0,
  ramRecharge: 1,
  creditBonus: 1,
  magnet: 1,
  killBoost: 1,
  allyTime: 1,
  firstStrike: 0,
  extraPellets: 0,
  bulletDamage: 1,
  heatDamage: 0,
  dashMine: 0,
  moveDamage: 0,
  bloodKills: 0,
  hotArmor: 1,
  hackCool: 0,
  hackTime: 1,
  hackRange: 1,
  hackShot: 0,
  exploit: 0,
  ventPower: 1,
  dischargeDamage: 0,
  dischargeCool: 0,
  coldDamage: 0,
  heatSpeed: 0,
  overheatRam: 0,
  overclockShift: 0,
  weaponHeat: 1,
  bounceSeek: 0,
  bounceDamage: 0,
  wallPierce: 0,
  bladeDash: 0,
  pulseRam: 0,
  overclockBonus: 0,
  blastRadius: 1,
  ambush: 0,
  frenzyThorns: 0,
  dashRam: 0,
  oneShotHeal: 0,
  wireStun: 0,
  hackSlow: 0,
  shieldBoost: 0,
  blastStun: 0,
  beam: 0,
  range: 1,
  bulletSpeed: 1,
  bulletSize: 1,
  boomerang: 0,
  growth: 0,
  backShot: 0,
  splitShot: 0,
  poison: 0,
  stunChance: 0,
  chain: 0,
  blastChance: 0,
  killBlast: 0,
  killRam: 0,
  killCool: 0,
  luck: 0,
  revive: 0,
  clearCredits: 0,
  petDamage: 1,
  petRate: 1,
};

export interface Modifier {
  stat: keyof PlayerStats;
  op: 'add' | 'mul';
  value: number | PerLevel;
}

/** Cómo mejora la habilidad activa con el nivel: multiplicadores y cargas. */
export interface AbilityScaling {
  damage?: PerLevel;
  cooldown?: PerLevel;
  duration?: PerLevel;
  heat?: PerLevel;
  charges?: PerLevel;
}

export interface ImplantDef {
  name: string;
  slot: Slot;
  text: string;
  /** Qué añade el nivel 2 y el 3. */
  upgrades: readonly [string, string];
  modifiers: readonly Modifier[];
  /** Habilidad que se lanza con la tecla de su ranura. */
  active?: AbilityId;
  scaling?: AbilityScaling;
  /** Cambia la forma de jugar: al ofrecer implantes siempre sale al menos uno de estos. */
  signature?: true;
}

export type ImplantId =
  | 'optics'
  | 'thermal'
  | 'ricochet'
  | 'hunter'
  | 'stabilizer'
  | 'hydraulic'
  | 'piercer'
  | 'loader'
  | 'springs'
  | 'emp_pistons'
  | 'stomp'
  | 'tendons'
  | 'synaptic'
  | 'adrenal'
  | 'pulse'
  | 'dermis'
  | 'heatsink'
  | 'nanites'
  | 'plates'
  | 'worm'
  | 'black_deck'
  | 'battery'
  | 'collector'
  | 'blades'
  | 'wire'
  | 'fists'
  | 'launcher'
  | 'rail'
  | 'reflex'
  | 'frenzy'
  | 'camo'
  | 'psychosis'
  | 'marker'
  | 'splitter'
  | 'incendiary'
  | 'mines'
  | 'momentum'
  | 'transfuser'
  | 'thermoskin'
  | 'overflow'
  | 'beam'
  | 'core'
  | 'sprinters'
  | 'trigger'
  | 'caliber'
  | 'overcharge'
  | 'purge_valve'
  | 'ram_burst';

export const IMPLANTS: Record<ImplantId, ImplantDef> = {
  optics: {
    name: 'Óptica de puntería',
    slot: 'eyes',
    text: '+15 % de crítico',
    upgrades: ['Crítico +22 %', 'Crítico +30 %'],
    modifiers: [{ stat: 'critChance', op: 'add', value: [IMPLANT_VALUES.critBonus, 0.22, 0.3] }],
  },
  thermal: {
    name: 'Escáner térmico',
    slot: 'eyes',
    text: 'Ves enemigos tras las paredes',
    upgrades: ['+6 % de crítico', '+12 % de crítico'],
    modifiers: [
      { stat: 'thermalVision', op: 'add', value: 1 },
      { stat: 'critChance', op: 'add', value: [0, 0.06, 0.12] },
    ],
  },
  ricochet: {
    name: 'Retícula de rebote',
    slot: 'eyes',
    text: 'Las balas rebotan 1 vez en las paredes',
    upgrades: ['2 rebotes', '3 rebotes'],
    modifiers: [{ stat: 'bounces', op: 'add', value: [1, 2, 3] }],
    signature: true,
  },
  hunter: {
    name: 'Ojo cazador',
    slot: 'eyes',
    text: 'Las balas buscan al enemigo cercano',
    upgrades: ['Las balas giran más', 'Las balas giran mucho más'],
    modifiers: [{ stat: 'homing', op: 'add', value: [1.6, 2.6, 3.6] }],
    signature: true,
  },
  stabilizer: {
    name: 'Estabilizador',
    slot: 'arms',
    text: '-40 % de dispersión',
    upgrades: [
      '-55 % de dispersión y +10 % de cadencia',
      '-70 % de dispersión y +20 % de cadencia',
    ],
    modifiers: [
      { stat: 'spreadMultiplier', op: 'mul', value: [IMPLANT_VALUES.spreadMultiplier, 0.45, 0.3] },
      { stat: 'fireRate', op: 'mul', value: [1, 1.1, 1.2] },
    ],
  },
  hydraulic: {
    name: 'Brazo hidráulico',
    slot: 'arms',
    text: 'El dash empuja y daña',
    upgrades: ['Embestida: 8 de daño', 'Embestida: 12 de daño'],
    modifiers: [{ stat: 'dashDamage', op: 'add', value: [IMPLANT_VALUES.ramDamage, 8, 12] }],
  },
  piercer: {
    name: 'Percutor de tungsteno',
    slot: 'arms',
    text: 'Las balas atraviesan 1 enemigo',
    upgrades: ['Atraviesan 2 enemigos', 'Atraviesan 3 enemigos'],
    modifiers: [{ stat: 'pierce', op: 'add', value: [1, 2, 3] }],
    signature: true,
  },
  loader: {
    name: 'Cargador automático',
    slot: 'arms',
    text: '+18 % de cadencia',
    upgrades: ['+28 % de cadencia', '+40 % de cadencia'],
    modifiers: [{ stat: 'fireRate', op: 'mul', value: [1.18, 1.28, 1.4] }],
  },
  springs: {
    name: 'Muelles reforzados',
    slot: 'legs',
    text: '2 cargas de dash',
    upgrades: ['El dash recarga un 25 % antes', '3 cargas de dash'],
    modifiers: [
      { stat: 'dashCharges', op: 'add', value: [1, 1, 2] },
      { stat: 'dashRecharge', op: 'mul', value: [1, 0.75, 0.75] },
    ],
  },
  emp_pistons: {
    name: 'Pistones EMP',
    slot: 'legs',
    text: 'Estela de dash que aturde drones',
    upgrades: ['La embestida hace 2 de daño', 'La embestida hace 4 de daño'],
    modifiers: [
      { stat: 'dashEmp', op: 'add', value: 1 },
      { stat: 'dashDamage', op: 'add', value: [0, 2, 4] },
    ],
  },
  stomp: {
    name: 'Servos de impacto',
    slot: 'legs',
    text: 'El dash termina en una onda de choque',
    upgrades: ['Onda: 6 de daño', 'Onda: 9 de daño'],
    modifiers: [{ stat: 'dashBlast', op: 'add', value: [4, 6, 9] }],
    signature: true,
  },
  tendons: {
    name: 'Tendones de fibra',
    slot: 'legs',
    text: 'Te mueves un 15 % más rápido',
    upgrades: ['+22 % de velocidad', '+30 % de velocidad'],
    modifiers: [{ stat: 'moveSpeed', op: 'mul', value: [1.15, 1.22, 1.3] }],
  },
  synaptic: {
    name: 'Acelerador sináptico',
    slot: 'nerves',
    text: 'F: cámara lenta 2 s',
    upgrades: ['Dura 2,6 s y da menos calor', 'Dura 3,2 s y da aún menos calor'],
    modifiers: [],
    active: 'slow',
    scaling: { duration: [1, 1.3, 1.6], heat: [1, 0.8, 0.65] },
    signature: true,
  },
  adrenal: {
    name: 'Glándula de adrenalina',
    slot: 'nerves',
    text: 'Cada baja da +25 % de cadencia 2,5 s',
    upgrades: ['+40 % de cadencia', '+55 % de cadencia'],
    modifiers: [{ stat: 'killBoost', op: 'mul', value: [1.25, 1.4, 1.55] }],
  },
  pulse: {
    name: 'Pulso EMP',
    slot: 'nerves',
    text: 'F: aturde y hiere a todo lo cercano',
    upgrades: ['Más daño y recarga antes', '2 cargas'],
    modifiers: [],
    active: 'pulse',
    scaling: { damage: [1, 1.35, 1.6], cooldown: [1, 0.85, 0.85], charges: [1, 1, 2] },
    signature: true,
  },
  dermis: {
    name: 'Dermis balística',
    slot: 'skin',
    text: 'Anula el 1.er golpe de cada sala',
    upgrades: ['Anula 2 golpes por sala', 'Anula 3 golpes por sala'],
    modifiers: [{ stat: 'roomShield', op: 'add', value: [1, 2, 3] }],
  },
  heatsink: {
    name: 'Disipador',
    slot: 'skin',
    text: 'El calor baja un 50 % más rápido',
    upgrades: ['El calor baja un 75 % más rápido', 'El calor baja el doble de rápido'],
    modifiers: [
      {
        stat: 'dissipationMultiplier',
        op: 'mul',
        value: [IMPLANT_VALUES.dissipationMultiplier, 1.75, 2],
      },
    ],
  },
  nanites: {
    name: 'Nanorrobots',
    slot: 'skin',
    text: 'Curan 0,5 al despejar una sala',
    upgrades: ['Curan 0,75', 'Curan 1'],
    modifiers: [{ stat: 'clearHeal', op: 'add', value: [0.5, 0.75, 1] }],
  },
  plates: {
    name: 'Placas reactivas',
    slot: 'skin',
    text: 'Al recibir un golpe, estallas',
    upgrades: ['Estallido: 12 de daño', 'Estallido: 18 de daño'],
    modifiers: [{ stat: 'thorns', op: 'add', value: [8, 12, 18] }],
  },
  worm: {
    name: 'Gusano',
    slot: 'deck',
    text: 'El hackeo salta a otro objetivo',
    upgrades: ['Salta 2 veces', 'Salta 3 veces'],
    modifiers: [{ stat: 'hackChain', op: 'add', value: [1, 2, 3] }],
  },
  black_deck: {
    name: 'Deck de contrabando',
    slot: 'deck',
    text: '+1 carga de RAM',
    upgrades: ['+2 cargas de RAM', '+3 cargas de RAM'],
    modifiers: [{ stat: 'ram', op: 'add', value: [1, 2, 3] }],
  },
  battery: {
    name: 'Condensador de RAM',
    slot: 'deck',
    text: 'La RAM recarga un 30 % antes',
    upgrades: ['Recarga un 45 % antes', 'Recarga un 60 % antes'],
    modifiers: [{ stat: 'ramRecharge', op: 'mul', value: [0.7, 0.55, 0.4] }],
  },
  collector: {
    name: 'Protocolo recolector',
    slot: 'deck',
    text: '+25 % de créditos y más imán',
    upgrades: ['+40 % de créditos', '+60 % de créditos'],
    modifiers: [
      { stat: 'creditBonus', op: 'mul', value: [1.25, 1.4, 1.6] },
      { stat: 'magnet', op: 'mul', value: [2, 3, 4] },
    ],
  },
  blades: {
    name: 'Cuchillas retráctiles',
    slot: 'arms',
    text: 'Clic dcho: saltas y cortas. Si matas, se recarga y enfría',
    upgrades: ['+25 % de daño y recarga antes', '+50 % de daño y 2 cargas'],
    modifiers: [],
    active: 'blades',
    scaling: { damage: [1, 1.25, 1.5], cooldown: [1, 0.85, 0.75], charges: [1, 1, 2] },
    signature: true,
  },
  wire: {
    name: 'Hilo molecular',
    slot: 'arms',
    text: 'Clic dcho: latigazo que corta balas. Más calor, más daño',
    upgrades: ['+30 % de daño y recarga antes', '+60 % de daño y recarga aún antes'],
    modifiers: [],
    active: 'wire',
    scaling: { damage: [1, 1.3, 1.6], cooldown: [1, 0.85, 0.7] },
    signature: true,
  },
  fists: {
    name: 'Puños de demolición',
    slot: 'arms',
    text: 'Clic dcho: lanzas al enemigo contra paredes y compañeros',
    upgrades: ['+25 % de daño y recarga antes', '+50 % de daño y 2 cargas'],
    modifiers: [],
    active: 'fists',
    scaling: { damage: [1, 1.25, 1.5], cooldown: [1, 0.85, 0.75], charges: [1, 1, 2] },
    signature: true,
  },
  launcher: {
    name: 'Lanzagranadas de antebrazo',
    slot: 'arms',
    text: 'Clic dcho: granada al cursor, por encima de las coberturas',
    upgrades: ['+15 % de daño y 2 cargas', '+30 % de daño y 3 cargas'],
    modifiers: [],
    active: 'launcher',
    scaling: { damage: [1, 1.15, 1.3], charges: [1, 2, 3] },
    signature: true,
  },
  rail: {
    name: 'Cañón de riel',
    slot: 'arms',
    text: 'Clic dcho: rayo que atraviesa a todos en línea',
    upgrades: ['+30 % de daño y recarga antes', '+60 % de daño y 2 cargas'],
    modifiers: [],
    active: 'rail',
    scaling: { damage: [1, 1.3, 1.6], cooldown: [1, 0.85, 0.8], charges: [1, 1, 2] },
    signature: true,
  },
  reflex: {
    name: 'Reflejo de combate',
    slot: 'nerves',
    text: 'Disparas en pleno dash. Esquivar por poco frena el tiempo',
    upgrades: ['+10 % de crítico', '+1 carga de dash'],
    modifiers: [
      { stat: 'reflex', op: 'add', value: 1 },
      { stat: 'dashCharges', op: 'add', value: [0, 0, 1] },
      { stat: 'critChance', op: 'add', value: [0, 0.1, 0.1] },
    ],
    signature: true,
  },
  frenzy: {
    name: 'Protocolo Frenesí',
    slot: 'nerves',
    text: 'F: 5 s sin recibir daño y cada baja cura, pero sin hackeo',
    upgrades: ['Dura 6 s y recarga antes', 'Dura 7 s y recarga aún antes'],
    modifiers: [],
    active: 'frenzy',
    scaling: { duration: [1, 1.2, 1.4], cooldown: [1, 0.9, 0.8] },
    signature: true,
  },
  camo: {
    name: 'Piel de espectro',
    slot: 'skin',
    text: 'R: invisible 4 s y dejas un señuelo. El primer ataque hace x3',
    upgrades: ['Dura 4,8 s y recarga antes', 'Dura 5,6 s y recarga aún antes'],
    modifiers: [],
    active: 'camo',
    scaling: { duration: [1, 1.2, 1.4], cooldown: [1, 0.9, 0.8] },
    signature: true,
  },
  psychosis: {
    name: 'Virus de psicosis',
    slot: 'deck',
    text: 'Q: guardias, sabuesos y pesados atacan a los suyos 7 s',
    upgrades: ['Los bandos cambian un 30 % más', 'Los bandos cambian un 60 % más'],
    modifiers: [
      { stat: 'psychosis', op: 'add', value: 1 },
      { stat: 'allyTime', op: 'mul', value: [1, 1.3, 1.6] },
    ],
    signature: true,
  },
  marker: {
    name: 'Marcador de presas',
    slot: 'eyes',
    text: 'La primera bala a cada enemigo hace +70 %',
    upgrades: ['Primera bala: +110 %', 'Primera bala: +150 %'],
    modifiers: [{ stat: 'firstStrike', op: 'add', value: [0.7, 1.1, 1.5] }],
  },
  splitter: {
    name: 'Cañón dividido',
    slot: 'arms',
    text: '+1 bala por disparo, pero cada una hace un 25 % menos',
    upgrades: ['+2 balas, un 35 % menos cada una', '+3 balas, un 40 % menos cada una'],
    modifiers: [
      { stat: 'extraPellets', op: 'add', value: [1, 2, 3] },
      { stat: 'bulletDamage', op: 'mul', value: [0.75, 0.65, 0.6] },
    ],
    signature: true,
  },
  incendiary: {
    name: 'Munición incandescente',
    slot: 'arms',
    text: 'Cuanto más calor, más pegan las balas: hasta +45 %',
    upgrades: ['Hasta +65 %', 'Hasta +85 %'],
    modifiers: [{ stat: 'heatDamage', op: 'add', value: [0.45, 0.65, 0.85] }],
    signature: true,
  },
  mines: {
    name: 'Suelas minadas',
    slot: 'legs',
    text: 'El dash deja una mina que estalla',
    upgrades: ['Mina: 10 de daño', 'Mina: 14 de daño'],
    modifiers: [{ stat: 'dashMine', op: 'add', value: [7, 10, 14] }],
    signature: true,
  },
  momentum: {
    name: 'Inercia cinética',
    slot: 'legs',
    text: 'En movimiento, tus balas hacen +15 %',
    upgrades: ['En movimiento: +24 %', 'En movimiento: +34 %'],
    modifiers: [{ stat: 'moveDamage', op: 'add', value: [0.15, 0.24, 0.34] }],
  },
  transfuser: {
    name: 'Bomba hemática',
    slot: 'nerves',
    text: 'Cada 10 bajas recuperas 0,5 de integridad',
    upgrades: ['Cada 8 bajas', 'Cada 6 bajas'],
    modifiers: [{ stat: 'bloodKills', op: 'add', value: [10, 8, 6] }],
  },
  thermoskin: {
    name: 'Coraza térmica',
    slot: 'skin',
    text: 'En overclock recibes la mitad de daño',
    upgrades: [
      'Además, el calor baja un 15 % más rápido',
      'Además, el calor baja un 30 % más rápido',
    ],
    modifiers: [
      { stat: 'hotArmor', op: 'mul', value: 0.5 },
      { stat: 'dissipationMultiplier', op: 'mul', value: [1, 1.15, 1.3] },
    ],
  },
  overflow: {
    name: 'Puerto de descarga',
    slot: 'deck',
    text: 'Hackear te enfría 10 en lugar de calentarte',
    upgrades: ['Enfría 18', 'Enfría 26'],
    modifiers: [{ stat: 'hackCool', op: 'add', value: [10, 18, 26] }],
    signature: true,
  },
  // Segunda tanda: cambian el disparo o suben lo básico (daño, cadencia, velocidad). Todo [PROV].
  beam: {
    name: 'Lente de descarga',
    slot: 'eyes',
    text: 'Mantén el disparo para cargar; al soltar, un rayo atraviesa todo',
    upgrades: ['El rayo hace un 25 % más', 'El rayo hace un 50 % más'],
    modifiers: [{ stat: 'beam', op: 'add', value: [1, 1.25, 1.5] }],
    signature: true,
  },
  core: {
    name: 'Núcleo sobrealimentado',
    slot: 'nerves',
    text: 'Tus balas hacen un 20 % más de daño',
    upgrades: ['+32 % de daño', '+45 % de daño'],
    modifiers: [{ stat: 'bulletDamage', op: 'mul', value: [1.2, 1.32, 1.45] }],
  },
  sprinters: {
    name: 'Pistones de carrera',
    slot: 'legs',
    text: 'Te mueves un 22 % más rápido y el dash recarga antes',
    upgrades: ['+30 % de velocidad', '+38 % de velocidad y aún menos recarga'],
    modifiers: [
      { stat: 'moveSpeed', op: 'mul', value: [1.22, 1.3, 1.38] },
      { stat: 'dashRecharge', op: 'mul', value: [0.85, 0.85, 0.75] },
    ],
  },
  trigger: {
    name: 'Gatillo neural',
    slot: 'nerves',
    text: '+15 % de cadencia y +5 % de crítico',
    upgrades: ['+25 % de cadencia y +8 % de crítico', '+35 % de cadencia y +12 % de crítico'],
    modifiers: [
      { stat: 'fireRate', op: 'mul', value: [1.15, 1.25, 1.35] },
      { stat: 'critChance', op: 'add', value: [0.05, 0.08, 0.12] },
    ],
  },
  caliber: {
    name: 'Calibre pesado',
    slot: 'arms',
    text: 'Balas un 40 % más fuertes que empujan más, pero disparas un 15 % más lento',
    upgrades: ['+55 % de daño', '+70 % de daño y la cadencia ya no baja'],
    modifiers: [
      { stat: 'bulletDamage', op: 'mul', value: [1.4, 1.55, 1.7] },
      { stat: 'fireRate', op: 'mul', value: [0.85, 0.85, 1] },
    ],
  },
  overcharge: {
    name: 'Inyector de sobrecarga',
    slot: 'nerves',
    text: 'F: 5 s con un 50 % más de daño y de cadencia',
    upgrades: ['Dura 6 s y recarga antes', 'Dura 7 s y recarga aún antes'],
    modifiers: [],
    active: 'overcharge',
    scaling: { duration: [1, 1.2, 1.4], cooldown: [1, 0.9, 0.8] },
    signature: true,
  },
  purge_valve: {
    name: 'Válvula de purga',
    slot: 'skin',
    text: 'R: suelta todo el calor en una onda que daña y borra balas (desde 40)',
    upgrades: ['La onda pega un 30 % más', 'Pega un 60 % más y recarga antes'],
    modifiers: [],
    active: 'vent',
    scaling: { damage: [1, 1.3, 1.6], cooldown: [1, 1, 0.75] },
    signature: true,
  },
  ram_burst: {
    name: 'Descargador de RAM',
    slot: 'nerves',
    text: 'F: gasta 1 de RAM, borra las balas cercanas y aturde',
    upgrades: ['Aturde un 40 % más', 'Aturde un 80 % más y además hace daño'],
    modifiers: [],
    active: 'discharge',
    scaling: { duration: [1, 1.4, 1.8], damage: [0, 0, 1] },
    signature: true,
  },
};

export const IMPLANT_IDS = Object.keys(IMPLANTS) as ImplantId[];

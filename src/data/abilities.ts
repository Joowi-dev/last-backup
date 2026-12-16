// Habilidades activas de los implantes. La tecla depende de la parte del cuerpo, no del implante.
// Todos los números son provisionales: el GDD solo fija los del Acelerador sináptico.
// Tiempos en milisegundos, distancias en píxeles, velocidades en píxeles por segundo.

export type AbilityId =
  | 'slow'
  | 'blades'
  | 'wire'
  | 'fists'
  | 'launcher'
  | 'rail'
  | 'pulse'
  | 'frenzy'
  | 'camo'
  | 'overcharge'
  | 'vent'
  | 'discharge';

/** Ranuras con tecla propia. */
export const ABILITY_SLOTS = ['arms', 'nerves', 'skin'] as const;
export type AbilitySlot = (typeof ABILITY_SLOTS)[number];

export const ABILITY_KEYS: Record<AbilitySlot, string> = {
  arms: 'Dcho',
  nerves: 'F',
  skin: 'R',
};

export const ABILITIES: Record<AbilityId, { heat: number; cooldownMs: number }> = {
  // La recarga de los efectos que duran (slow, frenzy, camo) empieza cuando terminan.
  slow: { heat: 35, cooldownMs: 3000 }, // calor: [GDD] §6.5
  blades: { heat: 16, cooldownMs: 1600 },
  wire: { heat: 14, cooldownMs: 900 },
  fists: { heat: 18, cooldownMs: 1300 },
  launcher: { heat: 26, cooldownMs: 2600 },
  frenzy: { heat: 30, cooldownMs: 10000 },
  camo: { heat: 20, cooldownMs: 9000 },
  rail: { heat: 24, cooldownMs: 2400 },
  pulse: { heat: 22, cooldownMs: 9000 },
  overcharge: { heat: 25, cooldownMs: 11000 },
  // Sin coste de calor: la purga lo gasta todo y la descarga paga con RAM.
  vent: { heat: 0, cooldownMs: 3000 },
  discharge: { heat: 0, cooldownMs: 600 },
};

export const RAIL = { length: 320, width: 12, damage: 14, knockback: 140 } as const;

export const PULSE = { radius: 110, damage: 5, stunMs: 1500 } as const;

export const STOMP = { radius: 52, knockback: 110 } as const;

/** Segundos de cadencia extra de la Glándula de adrenalina y radio de las Placas reactivas. */
export const BOOST_MS = 2500;
export const THORNS_RADIUS = 70;
/** Lo que cura la Bomba hemática cada vez. */
export const BLOOD_HEAL = 0.5;

export const BLADES = {
  minLeap: 30,
  maxLeap: 135,
  leapSpeed: 620,
  radius: 46,
  damage: 9,
  knockback: 90,
  /** Calor que devuelve cada baja; además, la habilidad se recarga al momento. */
  heatPerKill: 12,
} as const;

export const WIRE = {
  radius: 96,
  arcDeg: 170,
  damage: 4,
  /** Daño añadido con el calor al máximo. */
  heatDamage: 8,
  knockback: 60,
} as const;

export const FISTS = {
  radius: 50,
  arcDeg: 110,
  damage: 7,
  throwSpeed: 540,
  throwMs: 480,
  wallDamage: 10,
  wallStunMs: 900,
  crashDamage: 8,
  /** Daño a lo que está anclado o pesa demasiado para salir volando. */
  anchoredDamage: 16,
} as const;

export const LAUNCHER = {
  range: 240,
  flightMs: 430,
  radius: 64,
  damage: 16,
  bossDamage: 24,
} as const;

export const MINE = { delayMs: 650, radius: 54 } as const;

export const FRENZY = { ms: 5000, fireRate: 1.5, healPerKill: 0.5 } as const;

/** Inyector de sobrecarga. [PROV] */
export const OVERCHARGE = { ms: 5000, damage: 1.5, fireRate: 1.5 } as const;

/**
 * Lente de descarga: cargar dura `chargeMs` (menos con más cadencia); el rayo hace el daño que
 * habría hecho el arma en ese tiempo por `efficiency`. Por debajo de `minCharge`, no sale. [PROV]
 */
export const BEAM = {
  chargeMs: 900,
  minCharge: 0.35,
  efficiency: 1.6,
  length: 380,
  width: 14,
  knockback: 120,
  ammo: 3,
  /**
   * Con balas guiadas el rayo avanza a pasos de `homingStep` px y gira hacia el enemigo
   * `homingTurn` radianes por píxel y punto de guiado (se suma de todas las fuentes: Aguja
   * imantada, Ojo cazador, sinergias…), como mucho `homingMaxTurn` por paso.
   */
  homingStep: 8,
  homingTurn: 0.006,
  homingMaxTurn: 0.25,
} as const;

export const CAMO = { ms: 4000, ambushMultiplier: 3 } as const;

export const REFLEX = { slowMs: 1100, bulletRange: 42, houndRange: 48 } as const;

export const PSYCHOSIS = { ms: 7000, wakeStunMs: 1500, guardHeat: 20, houndDamage: 6 } as const;

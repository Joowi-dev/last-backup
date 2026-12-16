// Interferencias: una regla cambia mientras dura el combate de la sala y la recompensa es doble.
// No están en el GDD: todo es provisional.

export interface InterferenceDef {
  name: string;
  text: string;
  noDash?: true;
  noHack?: true;
  /** Solo se ve lo que está cerca. */
  dark?: true;
  /** Multiplicadores. */
  dissipation?: number;
  enemySpeed?: number;
  damageTaken?: number;
  damageDealt?: number;
}

export type InterferenceId = 'anchor' | 'offline' | 'blackout' | 'furnace' | 'surge' | 'glass';

export const INTERFERENCES: Record<InterferenceId, InterferenceDef> = {
  anchor: { name: 'Gravedad anclada', text: 'Sin dash', noDash: true },
  offline: { name: 'Red caída', text: 'Sin hackeo', noHack: true },
  blackout: { name: 'Apagón', text: 'Solo ves lo que tienes cerca', dark: true },
  furnace: { name: 'Ventilación cortada', text: 'El calor apenas baja', dissipation: 0.3 },
  surge: { name: 'Sobretensión', text: 'Los enemigos van un 30 % más rápido', enemySpeed: 1.3 },
  glass: {
    name: 'Zona inestable',
    text: 'Todo el daño es doble, el tuyo y el suyo',
    damageTaken: 2,
    damageDealt: 2,
  },
};

export const INTERFERENCE_IDS = Object.keys(INTERFERENCES) as InterferenceId[];

/** Radio que se ve durante el apagón, en píxeles. */
export const BLACKOUT_RADIUS = 125;

/** Probabilidad de que un paso tenga una sala con interferencias, y desde qué paso. */
export const INTERFERENCE_CHANCE = 0.45;
export const INTERFERENCE_FROM = 2;

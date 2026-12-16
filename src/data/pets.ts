// Mascotas: compañeros que pelean o ayudan solos. No están en el GDD: todo es provisional.
export interface PetDef {
  name: string;
  text: string;
  /** Orbita alrededor del jugador, lo sigue o sale a cazar. */
  move: 'orbit' | 'follow' | 'hunt';
  /** Milisegundos entre acciones; 0 = no tiene. */
  everyMs: number;
  damage: number;
  color: number;
}

const def = (
  name: string,
  text: string,
  move: PetDef['move'],
  everyMs: number,
  damage: number,
  color: number,
): PetDef => ({ name, text, move, everyMs, damage, color });

export const PETS = {
  guard: def('Escudo orbital', 'Gira a tu alrededor y para balas', 'orbit', 0, 0, 0x3df4ff),
  saw: def('Sierra orbital', 'Gira a tu alrededor y corta a quien toca', 'orbit', 350, 2, 0xff5d73),
  gunner: def('Dron artillero', 'Dispara al enemigo más cercano', 'follow', 900, 2, 0xffe14d),
  rear: def(
    'Dron retaguardia',
    'Cuando disparas, él dispara hacia atrás',
    'follow',
    700,
    2,
    0xc05cff,
  ),
  hound: def('Perro mecánico', 'Sale a morder al enemigo más cercano', 'hunt', 500, 3, 0xffb14d),
  beetle: def(
    'Escarabajo recolector',
    'Te trae todo lo que caiga en la sala',
    'follow',
    0,
    0,
    0x5dffb0,
  ),
  jelly: def(
    'Medusa de descarga',
    'Aturde a un enemigo cada pocos segundos',
    'follow',
    3500,
    1,
    0x8ae0ff,
  ),
  moth: def('Polilla médica', 'Cada tres salas despejadas repara 1', 'follow', 0, 0, 0xffffff),
  roach: def('Cucaracha bomba', 'Va dejando minas a tu paso', 'follow', 4000, 8, 0xa6ff4d),
} satisfies Record<string, PetDef>;

export type PetId = keyof typeof PETS;
export const PET_IDS = Object.keys(PETS) as PetId[];
export const pet = (id: PetId): PetDef => PETS[id];

export const PET_LIMITS = {
  max: 6,
  orbitRadius: 28,
  /** Radianes por segundo. */
  orbitSpeed: 2.6,
  followDistance: 24,
  followSpeed: 190,
  huntSpeed: 230,
  huntRange: 220,
  shotSpeed: 330,
  shotRange: 230,
  stunMs: 900,
  mineRadius: 40,
  mineMs: 700,
  healRooms: 3,
  packShotMs: 1100,
  packDamage: 1.5,
} as const;

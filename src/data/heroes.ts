// Protagonistas a elegir antes de cada partida: aspecto y pasiva. Los modelos están en tools/sprites/heroes.mjs.
// Las pasivas no están en el GDD: todos sus números son provisionales.
import type { WeaponId } from './balance';
import type { ImplantId, Modifier } from './implants';

export const SABER = { radius: 46, damage: 5, knockback: 70 } as const;
export const HACK_SHOCK = { radius: 95, damage: 3, stunMs: 1200 } as const;
export const PURGE = { radius: 85, damage: 12, bossDamage: 12 } as const;

export interface Passive {
  name: string;
  text: string;
  modifiers: readonly Modifier[];
  /** Equipo con el que empieza la partida. */
  start?: { implant?: ImplantId };
}

export interface Hero {
  id: string;
  name: string;
  /** Quién es, en dos o tres frases. */
  lore: string;
  color: number;
  /** Arma de serie, en la ranura 1 y con munición infinita. Ninguna se repite. */
  weapon: WeaponId;
  passive: Passive;
}

export const HEROES = [
  {
    id: 'ronin',
    name: 'Ronin',
    lore: 'Fue guardaespaldas de un directivo de Halcyon. Cuando la empresa borró a su jefe, también borró el contrato. Le quedan el sable, el sombrero y un nombre en la lista.',
    color: 0xff6b6b,
    weapon: 'duelist',
    passive: {
      name: 'Desenvaine',
      text: 'Cada dash termina con un tajo de sable que hiere a quien tengas cerca y corta las balas.',
      modifiers: [{ stat: 'dashSlash', op: 'add', value: 1 }],
    },
  },
  {
    id: 'nomad',
    name: 'Nómada',
    lore: 'Cruza el desierto de chatarra que rodea Nueva Meridia vendiendo piezas. Halcyon se quedó con su caravana por una deuda que ni siquiera era suya. Viene a recuperarla, con intereses.',
    color: 0xf0ac3c,
    weapon: 'scattergun',
    passive: {
      name: 'Chatarrero',
      text: 'Saca un 25 % más de cada crédito que recoge, los enemigos sueltan el triple de munición y las tiendas le cobran un 25 % menos.',
      modifiers: [
        { stat: 'creditBonus', op: 'mul', value: 1.25 },
        { stat: 'ammoDrop', op: 'mul', value: 3 },
        { stat: 'price', op: 'mul', value: 0.75 },
      ],
    },
  },
  {
    id: 'specter',
    name: 'Espectro',
    lore: 'Pasó once años conectado a un servidor de Halcyon como procesador humano. Un día se arrancó los cables y salió andando. Todavía oye la red de la torre.',
    color: 0x58ff8a,
    weapon: 'pulser',
    passive: {
      name: 'Cables sueltos',
      text: 'Cada hackeo suelta una descarga que hiere y aturde a los enemigos que tengas cerca. Los golpes no le interrumpen el hackeo.',
      modifiers: [
        { stat: 'hackShock', op: 'add', value: 1 },
        { stat: 'hackSteady', op: 'add', value: 1 },
      ],
    },
  },
  {
    id: 'chrome',
    name: 'Cromo',
    lore: 'Recepcionista de la torre, serie 4. Un backup mal restaurado le metió dentro los recuerdos de alguien que no aparece en ningún registro. Sube a preguntar de quién son.',
    color: 0x3df4ff,
    weapon: 'pistol',
    passive: {
      name: 'Purga térmica',
      text: 'Sobrecalentarse no le quita integridad: expulsa el calor en una explosión a su alrededor. El bloqueo de 1,5 s se mantiene.',
      modifiers: [{ stat: 'purge', op: 'add', value: 1 }],
    },
  },
  {
    id: 'punk',
    name: 'Punk',
    lore: 'Tocaba en azoteas hasta que una multa por ruido acabó en embargo: Halcyon se llevó su brazo. Se construyó otro con restos de una grúa. Este pega más fuerte.',
    color: 0x7ae83a,
    weapon: 'rivet',
    passive: {
      name: 'Brazo de serie',
      text: 'Empieza con los Puños de demolición (clic derecho), y cualquier implante de brazos se le recarga el doble de rápido.',
      modifiers: [{ stat: 'armsCooldown', op: 'mul', value: 0.5 }],
      start: { implant: 'fists' },
    },
  },
  {
    id: 'oni',
    name: 'Oni',
    lore: 'Nadie le ha visto la cara, y su ficha dice «fallecido» cuarenta y siete veces. Cada restauración le dejó un poco menos de miedo y bastante más rabia.',
    color: 0xff4a50,
    weapon: 'shorty',
    passive: {
      name: 'Demonio interior',
      text: 'Disparos, golpes y habilidades hacen un 10 % más de daño por cada punto de integridad que le falte.',
      modifiers: [{ stat: 'fury', op: 'add', value: 0.1 }],
    },
  },
] as const satisfies readonly Hero[];

export type HeroId = (typeof HEROES)[number]['id'];

export const isHeroId = (value: unknown): value is HeroId => HEROES.some(({ id }) => id === value);

/** Un personaje del juego, con su identificador ya comprobado. */
export type Protagonist = Hero & { readonly id: HeroId };

export const heroById = (id: HeroId): Protagonist =>
  HEROES.find((hero) => hero.id === id) ?? HEROES[0];

// Sinergias con nombre: dos piezas concretas a la vez dan un efecto que ninguna tiene por su cuenta.
// No están en el GDD: todo es provisional. Nunca piden dos implantes de la misma ranura.
import type { WeaponId } from './balance';
import type { ImplantId, Modifier } from './implants';
import type { PetId } from './pets';
import type { RelicId } from './relics';

export interface SynergyDef {
  name: string;
  text: string;
  implants: readonly ImplantId[];
  /** Arma que hay que llevar, si la sinergia es con un arma. */
  weapon?: WeaponId;
  /** Objetos y mascotas que también hay que llevar. */
  relics?: readonly RelicId[];
  pets?: readonly PetId[];
  modifiers: readonly Modifier[];
}

export type SynergyId =
  | 'carom'
  | 'shrapnel'
  | 'lethal_sight'
  | 'gale'
  | 'storm'
  | 'reactor'
  | 'minefield'
  | 'phantom'
  | 'bloodlust'
  | 'dynamo'
  | 'predator'
  | 'high_voltage'
  | 'time_out'
  | 'second_skin'
  | 'wrecker'
  | 'hypodermic'
  | 'pocket_storm'
  | 'pursuit'
  | 'yoyo'
  | 'toxic_cloud'
  | 'iron_ring'
  | 'pack'
  | 'squadron'
  | 'infirmary'
  | 'cold_box'
  | 'confetti'
  | 'closed_loop'
  | 'lead_rain'
  | 'artillery'
  | 'live_wire';

export const SYNERGIES: Record<SynergyId, SynergyDef> = {
  carom: {
    name: 'Carambola',
    text: 'Al rebotar, la bala busca a otro enemigo y pega un 40 % más',
    implants: ['hunter'],
    weapon: 'bouncer',
    modifiers: [
      { stat: 'bounceSeek', op: 'add', value: 1 },
      { stat: 'bounceDamage', op: 'add', value: 0.4 },
    ],
  },
  shrapnel: {
    name: 'Metralla viva',
    text: '+1 rebote, y cada rebote suma un 25 % de daño',
    implants: ['ricochet', 'splitter'],
    modifiers: [
      { stat: 'bounces', op: 'add', value: 1 },
      { stat: 'bounceDamage', op: 'add', value: 0.25 },
    ],
  },
  lethal_sight: {
    name: 'Visión letal',
    text: 'Tus balas atraviesan las paredes',
    implants: ['thermal', 'piercer'],
    modifiers: [{ stat: 'wallPierce', op: 'add', value: 1 }],
  },
  gale: {
    name: 'Vendaval',
    text: 'Matar con las cuchillas devuelve un dash',
    implants: ['blades', 'springs'],
    modifiers: [{ stat: 'bladeDash', op: 'add', value: 1 }],
  },
  storm: {
    name: 'Tormenta eléctrica',
    text: 'El pulso EMP devuelve 1 de RAM por enemigo, hasta 2',
    implants: ['worm', 'pulse'],
    modifiers: [{ stat: 'pulseRam', op: 'add', value: 2 }],
  },
  reactor: {
    name: 'Reactor inestable',
    text: 'El overclock da +50 % en lugar de +25 %',
    implants: ['incendiary', 'heatsink'],
    modifiers: [{ stat: 'overclockBonus', op: 'add', value: 0.25 }],
  },
  minefield: {
    name: 'Campo minado',
    text: 'Minas y granadas explotan un 40 % más grande',
    implants: ['mines', 'launcher'],
    modifiers: [{ stat: 'blastRadius', op: 'mul', value: 1.4 }],
  },
  phantom: {
    name: 'Fantasma',
    text: 'El ataque desde el camuflaje hace x5',
    implants: ['camo', 'tendons'],
    modifiers: [{ stat: 'ambush', op: 'add', value: 2 }],
  },
  bloodlust: {
    name: 'Sed de sangre',
    text: 'En Frenesí, cada golpe que recibes estalla',
    implants: ['frenzy', 'plates'],
    modifiers: [{ stat: 'frenzyThorns', op: 'add', value: 1 }],
  },
  dynamo: {
    name: 'Dinamo',
    text: 'Cada dash recarga 1 s de RAM',
    implants: ['emp_pistons', 'battery'],
    modifiers: [{ stat: 'dashRam', op: 'add', value: 1000 }],
  },
  predator: {
    name: 'Depredador',
    text: 'Matar de un solo golpe cura 0,25',
    implants: ['marker', 'transfuser'],
    modifiers: [{ stat: 'oneShotHeal', op: 'add', value: 0.25 }],
  },
  high_voltage: {
    name: 'Alta tensión',
    text: 'El latigazo aturde 0,8 s',
    implants: ['wire', 'black_deck'],
    modifiers: [{ stat: 'wireStun', op: 'add', value: 800 }],
  },
  time_out: {
    name: 'Tiempo muerto',
    text: 'Cada hackeo frena el tiempo 1 s',
    implants: ['overflow', 'synaptic'],
    modifiers: [{ stat: 'hackSlow', op: 'add', value: 1000 }],
  },
  second_skin: {
    name: 'Segunda piel',
    text: 'Anular un golpe te da la cadencia de la adrenalina',
    implants: ['dermis', 'adrenal'],
    modifiers: [{ stat: 'shieldBoost', op: 'add', value: 1 }],
  },
  wrecker: {
    name: 'Bola de demolición',
    text: 'La onda del dash aturde 0,9 s',
    implants: ['hydraulic', 'stomp'],
    modifiers: [{ stat: 'blastStun', op: 'add', value: 900 }],
  },
  hypodermic: {
    name: 'Hipodérmica',
    text: 'Las balas envenenan mucho más',
    implants: [],
    relics: ['venom', 'needle'],
    modifiers: [{ stat: 'poison', op: 'add', value: 4 }],
  },
  pocket_storm: {
    name: 'Tormenta de bolsillo',
    text: 'Aturdes más y el arco salta con más fuerza',
    implants: [],
    relics: ['taser', 'arc'],
    modifiers: [
      { stat: 'stunChance', op: 'add', value: 0.1 },
      { stat: 'chain', op: 'add', value: 0.3 },
    ],
  },
  pursuit: {
    name: 'Persecución',
    text: 'Un rebote más y las balas giran más',
    implants: [],
    relics: ['rubber', 'compass'],
    modifiers: [
      { stat: 'bounces', op: 'add', value: 1 },
      { stat: 'homing', op: 'add', value: 1.5 },
    ],
  },
  yoyo: {
    name: 'Yoyó',
    text: 'Las balas de retorno atraviesan dos enemigos más',
    implants: [],
    relics: ['boomerang', 'needle'],
    modifiers: [{ stat: 'pierce', op: 'add', value: 2 }],
  },
  toxic_cloud: {
    name: 'Nube tóxica',
    text: 'Los enemigos estallan el doble de veces',
    implants: [],
    relics: ['venom', 'powder'],
    modifiers: [{ stat: 'blastChance', op: 'add', value: 0.25 }],
  },
  iron_ring: {
    name: 'Anillo de hierro',
    text: 'Las mascotas pegan más y más a menudo',
    implants: [],
    pets: ['guard', 'saw'],
    modifiers: [
      { stat: 'petDamage', op: 'mul', value: 1.3 },
      { stat: 'petRate', op: 'mul', value: 1.3 },
    ],
  },
  pack: {
    name: 'Jauría',
    text: 'El perro y el escarabajo van juntos: +50 % de daño de mascotas',
    implants: [],
    pets: ['hound', 'beetle'],
    modifiers: [{ stat: 'petDamage', op: 'mul', value: 1.5 }],
  },
  squadron: {
    name: 'Escuadrón',
    text: 'Los drones disparan un 40 % más a menudo',
    implants: [],
    pets: ['gunner', 'rear'],
    modifiers: [{ stat: 'petRate', op: 'mul', value: 1.4 }],
  },
  infirmary: {
    name: 'Enfermería',
    text: 'Cada sala despejada repara 0,25 más',
    implants: [],
    relics: ['first_aid'],
    pets: ['moth'],
    modifiers: [{ stat: 'clearHeal', op: 'add', value: 0.25 }],
  },
  cold_box: {
    name: 'Nevera portátil',
    text: 'Cada baja quita mucho más calor',
    implants: ['heatsink'],
    relics: ['coolant'],
    modifiers: [{ stat: 'killCool', op: 'add', value: 5 }],
  },
  confetti: {
    name: 'Confeti',
    text: 'Las balas y sus esquirlas rebotan',
    implants: [],
    relics: ['shard', 'rubber'],
    modifiers: [{ stat: 'bounces', op: 'add', value: 1 }],
  },
  closed_loop: {
    name: 'Bucle cerrado',
    text: 'Las bajas recargan la RAM mucho antes',
    implants: ['battery'],
    relics: ['siphon'],
    modifiers: [{ stat: 'killRam', op: 'add', value: 500 }],
  },
  lead_rain: {
    name: 'Lluvia de plomo',
    text: 'Una bala más por disparo',
    implants: [],
    relics: ['double_tap', 'mirror'],
    modifiers: [{ stat: 'extraPellets', op: 'add', value: 1 }],
  },
  artillery: {
    name: 'Artillería',
    text: 'Tus mascotas pegan un 60 % más',
    implants: [],
    relics: ['long_barrel'],
    pets: ['gunner'],
    modifiers: [{ stat: 'petDamage', op: 'mul', value: 1.6 }],
  },
  live_wire: {
    name: 'Cable pelado',
    text: 'La medusa y el táser se cargan el uno al otro',
    implants: [],
    relics: ['taser'],
    pets: ['jelly'],
    modifiers: [
      { stat: 'petRate', op: 'mul', value: 1.5 },
      { stat: 'stunChance', op: 'add', value: 0.08 },
    ],
  },
};

export const SYNERGY_IDS = Object.keys(SYNERGIES) as SynergyId[];

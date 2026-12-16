// La Costurera: la mercader que atiende todas las tiendas de la partida.

/** Lo que dice cuando te acercas al mostrador; cada vez que vuelves, la siguiente. */
export const SEAMSTRESS_LINES: readonly string[] = [
  'Pasa, pasa. Todo de segunda mano, todo cosido por mí.',
  'Si no aguanta un mes, te lo descoso gratis.',
  'Créditos primero. Las agujas no se mueven solas.',
  'Siéntate quieto, que esto solo pica un poco.',
  'Ese brazo lo cosí yo. Al que lo llevaba antes no le hacía falta.',
  'No preguntes de dónde sale. Pregunta cuánto aguanta.',
];

/** Distancias en píxeles: habla al acercarte y calla al alejarte un poco más (sin parpadeo). */
export const SEAMSTRESS_TALK = { near: 84, far: 112 } as const;

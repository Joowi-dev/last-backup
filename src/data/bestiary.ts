// Fichas del bestiario: lo que se cuenta de cada enemigo al derrotarlo por primera vez.
import { ENEMIES, type EnemyKind } from './balance';
import { SECTORS } from './sectors';

export interface BestiaryEntry {
  kind: EnemyKind;
  /** Nivel en el que aparece (posición en SECTORS). */
  sector: number;
  text: string;
}

const TEXTS: Record<EnemyKind, string> = {
  thug: 'Estibador del puerto con una barra de hierro. Se acerca y la levanta antes de golpear en arco: apártate cuando la veas arriba.',
  smuggler:
    'Recortada casera: cuatro perdigones en abanico. A media distancia hace daño; de lejos apenas te alcanza.',
  firebug:
    'Lanza cócteles incendiarios donde estás. El fuego se queda ardiendo unos segundos: no te quedes dentro.',
  harpoon:
    'Arpón de barco montado en un trípode. Si te alcanza te arrastra hacia él; un dash te suelta.',
  brute:
    'El único implante de su cuadrilla es un brazo hidráulico. Golpea el suelo a su alrededor tras un aviso largo.',
  fisher:
    'Pescador con un arpón por brazo. Te arrastra con el arpón, lanza redes que frenan y barre con el ancla si te acercas. A media vida llama a su tripulación.',
  officer:
    'Seguridad privada con subfusil: ráfagas de cuatro balas y buena puntería. Se cubre después de cada ráfaga.',
  riot: 'Su escudo para las balas que le llegan de frente y gira despacio: rodéalo, o atúrdelo para bajarle la guardia. Embiste con el escudo.',
  marksman:
    'Rifle de precisión: un láser marca la línea de tiro durante un segundo. Si te acercas, retrocede.',
  grenadier: 'Lanza dos granadas a la vez. La marca del suelo avisa de dónde caerán.',
  sentry: 'Torreta de seguridad de tres cañones que dispara en abanico.',
  gull: 'Gaviota hecha de chatarra y un motor de juguete. Revolotea cerca y picotea con perdigones; cae de un par de balas.',
  scrapper:
    'Desguazador con una sierra de disco a la espalda. Te apunta con el hombro y embiste a lo bruto; si fallas el dash, duele.',
  copter:
    'Dron antidisturbios con tres bocas de fuego. Se queda lejos y suelta una ráfaga en abanico tras un pitido.',
  courier:
    'Repartidor con patines eléctricos y prisa. Gira rápido antes de lanzarse contra ti: esquívalo de lado.',
  blade:
    'Ejecutor de Halcyon con una hoja térmica. Se acerca deprisa y corta en arco ancho; hackeado, corta a los suyos.',
  demolisher:
    'Dinamitero de mantenimiento. Lanza tres cargas en abanico que estallan donde marcan.',
  exo: 'Exoesqueleto y ametralladora rotativa: ráfagas largas y abiertas. Lento y muy resistente.',
  colossus:
    'Guardia gigante casi todo de metal que defiende la entrada de la torre. Embiste en línea recta y, si se estampa, queda expuesto y recibe más daño. Golpea el suelo si estás cerca y barre con su cañón. A media vida caen cascotes de la fachada.',
  guard:
    'Guardia de la torre con fusil: ráfagas de tres balas. Avanza, apunta, dispara y busca cobertura.',
  drone: 'Orbita a tu alrededor y dispara de uno en uno.',
  hound: 'Cuadrúpedo mecánico. Se agazapa, marca una línea en el suelo y embiste.',
  turret: 'Fija: gira hacia ti y dispara ráfagas en línea.',
  heavy: 'Exoesqueleto con escopeta de siete perdigones. Lento, pero de cerca es letal.',
  boss: 'Mech de tres cabezas que custodia el hangar. Barre en arco y lanza misiles; a media vida invoca drones.',
};

/** En el orden de la partida: muelle, calle y edificio, con el jefe al final de cada uno. */
export const BESTIARY: readonly BestiaryEntry[] = SECTORS.flatMap((sector, i) =>
  [...sector.pool, sector.boss].map((kind) => ({ kind, sector: i, text: TEXTS[kind] })),
);

/** Qué pasa al hackearlo. */
export function hackText(kind: EnemyKind): string {
  const def = ENEMIES[kind];
  if (def.boss === true) return 'No se puede hackear';
  switch (def.hack) {
    case 'explode':
      return 'Hackeo: explota';
    case 'ally':
      return 'Hackeo: se pasa a tu bando';
    case 'stun':
      return 'Hackeo: queda aturdido';
    case null:
      return 'Hackeo: solo con el Virus de psicosis';
  }
}

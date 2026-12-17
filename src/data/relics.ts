// Objetos acumulables: no ocupan ranura y se pueden llevar todos a la vez, a diferencia de los
// implantes. No están en el GDD: nombres y números son provisionales.
import type { HeroId } from './heroes';
import type { ImplantId, Modifier } from './implants';

export type RelicTag = 'caliber' | 'chem' | 'wire' | 'junk' | 'blood' | 'motion';
/** `pack` no sale de objetos: la activan tres mascotas. */
export type TransformId = RelicTag | 'pack';

export interface RelicDef {
  name: string;
  text: string;
  /** Familia: reunir tres de la misma activa una transformación. */
  tag?: RelicTag;
  modifiers: readonly Modifier[];
  /** Integridad máxima que suma (o resta) al cogerlo. */
  maxIntegrity?: number;
  /** Integridad máxima que devuelve cada contrato de integridad, firmado antes o después. */
  contractRefund?: number;
  /** Solo le sale a este personaje (premio de sus misiones). */
  hero?: HeroId;
  /** Solo sale si se lleva este implante, porque mejora su habilidad. */
  needs?: ImplantId;
}

const add = (stat: Modifier['stat'], value: number): Modifier => ({ stat, op: 'add', value });
const mul = (stat: Modifier['stat'], value: number): Modifier => ({ stat, op: 'mul', value });
const def = (
  name: string,
  text: string,
  modifiers: readonly Modifier[],
  tag?: RelicTag,
  maxIntegrity?: number,
  needs?: ImplantId,
): RelicDef => ({ name, text, modifiers, tag, maxIntegrity, needs });

export const RELICS = {
  big_slug: def(
    'Posta gorda',
    'Balas enormes y +15 % de daño, con algo menos de cadencia',
    [mul('bulletSize', 2), mul('bulletDamage', 1.15), mul('fireRate', 0.92)],
    'caliber',
  ),
  needle: def(
    'Punta de aguja',
    'Las balas atraviesan a un enemigo más',
    [add('pierce', 1)],
    'caliber',
  ),
  rubber: def('Punta de goma', 'Las balas rebotan una vez más', [add('bounces', 1)], 'caliber'),
  long_barrel: def(
    'Cañón largo',
    '+35 % de alcance y balas un 15 % más rápidas',
    [mul('range', 1.35), mul('bulletSpeed', 1.15)],
    'caliber',
  ),
  double_tap: def(
    'Percutor doble',
    'Una bala más por disparo, con un 30 % menos de daño cada una',
    [add('extraPellets', 1), mul('bulletDamage', 0.7)],
    'caliber',
  ),
  venom: def('Cartucho tóxico', 'Los impactos envenenan 2 s', [add('poison', 3)], 'chem'),
  overdose: def(
    'Estimulante caducado',
    '+35 % de daño a cambio de 1 de integridad máxima',
    [mul('bulletDamage', 1.35)],
    'chem',
    -1,
  ),
  first_aid: def('Botiquín de calle', '+1 de integridad máxima, ya reparada', [], 'chem', 1),
  field_kit: def(
    'Parche nanotérmico',
    'Despejar una sala repara 0,25',
    [add('clearHeal', 0.25)],
    'chem',
  ),
  powder: def(
    'Pólvora inestable',
    'Uno de cada cuatro enemigos estalla al morir',
    [add('blastChance', 0.25), add('killBlast', 5)],
    'chem',
  ),
  taser: def(
    'Táser de bolsillo',
    '12 % de aturdir con cada impacto',
    [add('stunChance', 0.12)],
    'wire',
  ),
  arc: def(
    'Condensador de arco',
    'El impacto salta a otro enemigo cercano con la mitad del daño',
    [add('chain', 0.5)],
    'wire',
  ),
  siphon: def(
    'Sifón de RAM',
    'Cada baja adelanta la recarga de RAM',
    [add('killRam', 500)],
    'wire',
  ),
  coolant: def('Refrigerante robado', 'Cada baja quita 4 de calor', [add('killCool', 4)], 'wire'),
  compass: def(
    'Aguja imantada',
    'Las balas se curvan hacia los enemigos',
    [add('homing', 2.2)],
    'wire',
  ),
  piggy: def(
    'Hucha blindada',
    '+6 créditos al despejar cada sala',
    [add('clearCredits', 6)],
    'junk',
  ),
  cheap_chip: def('Chip de descuentos', 'Todo cuesta un 15 % menos', [mul('price', 0.85)], 'junk'),
  ammo_box: def(
    'Saco de casquillos',
    'Los enemigos sueltan munición el doble',
    [mul('ammoDrop', 2)],
    'junk',
  ),
  magnet_coil: def('Bobina imantada', 'Recoges desde mucho más lejos', [mul('magnet', 2)], 'junk'),
  clover: def(
    'Amuleto de chatarra',
    'Más suerte: más objetos tras las salas, curas y munición',
    [add('luck', 1), add('critChance', 0.03)],
    'junk',
  ),
  boomerang: def('Cable de retorno', 'Las balas atraviesan a la ida y vuelven; +10 % de daño', [
    add('boomerang', 1),
    mul('bulletDamage', 1.1),
  ]),
  accelerator: def('Acelerador de partículas', 'Las balas ganan daño mientras vuelan', [
    add('growth', 1.2),
  ]),
  mirror: def('Retrovisor armado', 'Cada disparo suelta otra bala hacia atrás', [
    add('backShot', 1),
  ]),
  shard: def('Bala fragmentaria', 'Al impactar salen dos esquirlas', [add('splitShot', 1)]),
  backup_cell: def('Célula de respaldo', 'Una vez por partida, revives con 2 de integridad', [
    add('revive', 1),
  ]),
  mirror_plate: def(
    'Placa espejo',
    'Al recibir un golpe estalla una descarga',
    [add('thorns', 6)],
    'blood',
  ),
  grudge: def(
    'Chip iracundo',
    '+8 % de daño por cada punto de integridad que falte',
    [add('fury', 0.08)],
    'blood',
  ),
  patience: def('Mira paciente', '+50 % de daño a enemigos intactos', [add('firstStrike', 0.5)]),
  runner: def(
    'Zapatillas trucadas',
    '+20 % de daño en movimiento',
    [add('moveDamage', 0.2)],
    'motion',
  ),
  skates: def('Rodamientos', '+12 % de velocidad', [mul('moveSpeed', 1.12)], 'motion'),
  spring: def(
    'Muelle de repuesto',
    'El dash recarga un 25 % antes',
    [mul('dashRecharge', 0.75)],
    'motion',
  ),
  trigger: def('Gatillo engrasado', '+12 % de cadencia', [mul('fireRate', 1.12)]),
  paste: def('Pasta térmica', 'Disipas el calor un 25 % más rápido', [
    mul('dissipationMultiplier', 1.25),
  ]),
  dice: def('Dado trucado', '+8 % de crítico', [add('critChance', 0.08)]),
  loan_shark: def(
    'Libreta del prestamista',
    '+40 % de créditos, -1 de integridad máxima',
    [mul('creditBonus', 1.4)],
    undefined,
    -1,
  ),
  leech: def(
    'Sanguijuela de acero',
    'Cada 12 bajas recuperas 1 de integridad',
    [add('leechKills', 12)],
    'blood',
  ),
  fang: def(
    'Colmillo de cobro',
    'Remata a los enemigos con menos del 15 % de vida',
    [add('execute', 0.15)],
    'blood',
  ),
  rage: def(
    'Inyector de rabia',
    'Tras una baja disparas un 35 % más rápido',
    [add('killBoost', 0.35)],
    'blood',
  ),
  hot_blood: def(
    'Sangre hirviendo',
    'Cuanto más calor, más daño (hasta +35 %)',
    [add('heatDamage', 0.35)],
    'blood',
  ),
  thruster: def('Propulsor de repuesto', 'Un dash más', [add('dashCharges', 1)], 'motion'),
  blade_heel: def('Espuela afilada', 'El dash acaba con un tajo', [add('dashSlash', 6)], 'motion'),
  shock_boots: def('Botas sísmicas', 'El dash acaba con una onda', [add('dashBlast', 4)], 'motion'),
  mine_bag: def('Mochila de minas', 'Cada dash deja una mina', [add('dashMine', 8)], 'motion'),
  afterburner: def('Postquemador', 'Cada dash recarga RAM', [add('dashRam', 600)], 'motion'),
  bombshell: def(
    'Carga hueca',
    '12 % de que un impacto estalle',
    [add('explodeShot', 0.12)],
    'caliber',
  ),
  seeker: def(
    'Bala sabueso',
    'Un rebote más, y sale hacia un enemigo',
    [add('bounces', 1), add('bounceSeek', 1)],
    'caliber',
  ),
  momentum: def('Núcleo elástico', 'Un rebote más, y cada rebote suma daño', [
    add('bounces', 1),
    add('bounceDamage', 0.25),
  ]),
  frost: def('Gel criogénico', '25 % de frenar al que impactes', [add('slowShot', 0.25)], 'chem'),
  snake: def('Giroscopio roto', 'Las balas serpentean; +15 % de daño', [
    add('wavy', 1),
    mul('bulletDamage', 1.15),
  ]),
  hammer: def('Percutor de obra', 'Empujas muchísimo y +10 % de daño', [
    mul('knockback', 3),
    mul('bulletDamage', 1.1),
  ]),
  phase_round: def('Munición de fase', 'Las balas atraviesan las paredes', [add('wallPierce', 1)]),
  pulse_core: def(
    'Núcleo de pulso',
    'Cada 4 s estalla un pulso a tu alrededor',
    [add('nova', 4)],
    'wire',
  ),
  cold_blood: def(
    'Disipador de intrusión',
    'Hackear enfría en vez de calentar',
    [add('hackCool', 10)],
    'wire',
  ),
  static_coat: def(
    'Abrigo estático',
    'Cada hackeo descarga a tu alrededor',
    [add('hackShock', 5)],
    'wire',
  ),
  psycho: def(
    'Virus de pánico',
    'Puedes enloquecer a guardias y sabuesos',
    [add('psychosis', 1)],
    'wire',
  ),
  welcome: def(
    'Alfombra de bienvenida',
    'Los enemigos aparecen ya heridos',
    [add('welcome', 3)],
    'junk',
  ),
  door_shield: def(
    'Puerta de coche',
    'Un escudo al entrar en cada sala',
    [add('roomShield', 1)],
    'junk',
  ),
  hot_plate: def(
    'Plancha de blindaje',
    'En overclock recibes mucho menos daño',
    [mul('hotArmor', 0.5)],
    'junk',
  ),
  phantom_ammo: def(
    'Munición fantasma',
    'Las balas cruzan paredes y atraviesan a uno más',
    [add('wallPierce', 1), add('pierce', 1)],
    'wire',
  ),
  shock_rounds: def(
    'Balas de choque',
    'Descargas automáticas y a veces aturdes',
    [add('arcPulse', 3), add('stunChance', 0.05)],
    'wire',
  ),
  blast_rounds: def(
    'Balas de mecha',
    'Uno de cada cinco impactos estalla',
    [add('explodeShot', 0.2)],
    'caliber',
  ),
  first_round: def(
    'Primera de la recámara',
    '+50 % de daño a enemigos intactos',
    [add('firstStrike', 0.5)],
    'caliber',
  ),
  crooked_sight: def(
    'Visor bizco',
    'Una bala más, pero más abiertas y un 20 % más flojas',
    [add('extraPellets', 1), mul('bulletDamage', 0.8), mul('spreadMultiplier', 1.6)],
    'chem',
  ),
  wasp_jar: def(
    'Tarro de avispas',
    'Tus disparos envenenan y los muertos sueltan aguijones',
    [add('spines', 3), add('poison', 1)],
    'chem',
  ),
  lead_tonic: def(
    'Tónico de plomo',
    'Devuelves daño al recibirlo y aguantas en overclock',
    [add('thorns', 6), mul('hotArmor', 0.8)],
    'junk',
  ),
  knife_wheel: def(
    'Rueda de cuchillas',
    'Acumulas chatarra afilada que te protege',
    [add('scrapShield', 3)],
    'junk',
  ),
  flash_can: def(
    'Lata cegadora',
    'Tus impactos aturden a menudo',
    [add('stunChance', 0.14)],
    'junk',
  ),
  pocket_mine: def('Mina de bolsillo', 'El dash deja una mina', [add('dashMine', 6)], 'motion'),
  demo_pack: def(
    'Mochila de demolición',
    'Algunos enemigos revientan al morir',
    [add('blastChance', 0.2), add('killBlast', 8)],
    'blood',
  ),
  fire_bottle: def(
    'Botella incendiaria',
    'Dejas un rastro tóxico y tus explosivos abarcan más',
    [add('toxicTrail', 1), mul('blastRadius', 1.15)],
    'chem',
  ),
  grapple_reel: def('Carrete de gancho', 'Un dash más', [add('dashCharges', 1)], 'motion'),
  old_bell: def(
    'Campana vieja',
    'Esquivar por poco detiene el tiempo',
    [add('reflex', 1)],
    'motion',
  ),
  gun_oil: def('Aceite de armero', 'Más cadencia, daño y velocidad de bala', [
    mul('fireRate', 1.1),
    mul('bulletDamage', 1.1),
    mul('bulletSpeed', 1.1),
  ]),
  ammo_press: def('Prensa de munición', 'Los enemigos sueltan el doble de munición', [
    mul('ammoDrop', 2),
  ]),
  rocket_tips: def(
    'Puntas cohete',
    'Balas un 50 % más rápidas y un 15 % más fuertes',
    [mul('bulletSpeed', 1.5), mul('bulletDamage', 1.15)],
    'caliber',
  ),
  black_hole: def('Canica singular', 'Un pulso periódico a tu alrededor', [add('nova', 8)], 'wire'),
  field_ration: def(
    'Ración de campaña',
    '+2 de integridad y repara un poco cada sala',
    [add('clearHeal', 0.2)],
    undefined,
    2,
  ),
  black_round: def(
    'Bala negra',
    'Remata a los enemigos casi muertos',
    [add('execute', 0.15)],
    'blood',
  ),
  // Solo salen tras cumplir las misiones de su hogar (data/quests.ts).
  old_tsuba: def('Guarda del maestro', '+40 % a enemigos intactos y +6 % de crítico', [
    add('firstStrike', 0.4),
    add('critChance', 0.06),
  ]),
  road_flask: def('Cantimplora de ruta', 'Cada sala repara 0,25 y corres un 8 % más', [
    add('clearHeal', 0.25),
    mul('moveSpeed', 1.08),
  ]),
  dead_node: def('Nodo mudo', 'Cada hackeo descarga a tu alrededor y las bajas dan RAM', [
    add('hackShock', 3),
    add('killRam', 500),
  ]),
  heart_fan: def('Ventilador de Cromo', 'Disipas un 30 % más y cada baja enfría', [
    mul('dissipationMultiplier', 1.3),
    add('killCool', 3),
  ]),
  amp: def('Amplificador de Marlowe', 'Aturdes a veces y las explosiones son mayores', [
    add('stunChance', 0.1),
    mul('blastRadius', 1.25),
  ]),
  death_mask: def('Máscara Oni', 'Más daño herido y algunos enemigos estallan', [
    add('fury', 0.1),
    add('blastChance', 0.15),
    add('killBlast', 6),
  ]),
  masterless: def('Filo sin dueño', 'Un dash más y pegas más a enemigos intactos', [
    add('dashCharges', 1),
    add('firstStrike', 0.3),
  ]),
  sidecar: def('Sidecar trucado', 'Corres más, pegas más en movimiento y tienes otro dash', [
    mul('moveSpeed', 1.15),
    add('moveDamage', 0.25),
    add('dashCharges', 1),
  ]),
  ghost_protocol: def(
    'Protocolo fantasma',
    '+1 de RAM, el hackeo salta a otro y las balas cruzan paredes',
    [add('hackChain', 1), add('ram', 1), add('wallPierce', 1)],
  ),
  prototype_core: def('Núcleo prototipo', 'El calor da daño y algunos impactos estallan', [
    add('heatDamage', 0.5),
    add('explodeShot', 0.15),
  ]),
  feedback: def('Acople', 'Un pulso periódico a tu alrededor y aturdes a veces', [
    add('nova', 6),
    add('stunChance', 0.1),
  ]),
  second_face: def('Segunda cara', 'Revives una vez y pegas más cuanto más herido', [
    add('revive', 1),
    add('fury', 0.1),
  ]),
  collar: def('Collar de adiestrador', 'Las mascotas pegan un 50 % más', [mul('petDamage', 1.5)]),
  // Calor, RAM y hackeo.
  thermocouple: def(
    'Termopar trucado',
    'El overclock empieza 20 puntos de calor antes',
    [add('overclockShift', 20)],
    'chem',
  ),
  exhaust: def(
    'Tobera de purga',
    'La Válvula de purga pega un 60 % más',
    [mul('ventPower', 1.6)],
    'junk',
    undefined,
    'purge_valve',
  ),
  ice_core: def(
    'Núcleo frío',
    '+35 % de daño con menos de 30 de calor',
    [add('coldDamage', 0.35)],
    'chem',
  ),
  turbine: def(
    'Turbina térmica',
    'Cuanto más calor, más corres (hasta +30 %)',
    [add('heatSpeed', 0.3)],
    'motion',
  ),
  data_boiler: def(
    'Caldera de datos',
    'Sobrecalentarte te llena la RAM',
    [add('overheatRam', 99)],
    'wire',
  ),
  ram_stick: def('Módulo de RAM pirata', '+1 de RAM', [add('ram', 1)], 'wire'),
  overvolt: def(
    'Reloj sobrevolteado',
    'La RAM recarga un 30 % antes, pero disipas algo peor',
    [mul('ramRecharge', 0.7), mul('dissipationMultiplier', 0.85)],
    'wire',
  ),
  emp_coil: def(
    'Bobina PEM',
    'El Descargador de RAM además hace daño',
    [add('dischargeDamage', 8)],
    'wire',
    undefined,
    'ram_burst',
  ),
  cryo_dump: def(
    'Volcado criogénico',
    'El Descargador de RAM quita 40 de calor',
    [add('dischargeCool', 40)],
    'chem',
    undefined,
    'ram_burst',
  ),
  antenna: def(
    'Antena larga',
    'Hackeas desde más lejos y más rápido',
    [mul('hackRange', 1.4), mul('hackTime', 0.7)],
    'junk',
  ),
  zero_day: def(
    'Exploit de día cero',
    'Quien hackees recibe mucho más daño',
    [add('exploit', 0.6)],
    'wire',
  ),
  worm_rounds: def(
    'Balas gusano',
    '7 % de hackear gratis con cada impacto',
    [add('hackShot', 0.07)],
    'caliber',
  ),
  heat_ammo: def(
    'Munición térmica',
    'Las armas calientan un 40 % menos y el calor da daño',
    [mul('weaponHeat', 0.6), add('heatDamage', 0.2)],
    'caliber',
  ),
  redline: def(
    'Línea roja',
    'En overclock pegas y disparas todavía más',
    [add('overclockBonus', 0.2)],
    'blood',
  ),
  // Compensan la integridad máxima que quitan los contratos. Valores [PROV].
  armor_plate: def('Placa de blindaje', '+1 de integridad máxima, ya reparada', [], 'junk', 1),
  spare_heart: def(
    'Corazón de repuesto',
    '+2 de integridad máxima, ya reparada, pero te mueves un 8 % más despacio',
    [mul('moveSpeed', 0.92)],
    'blood',
    2,
  ),
  halcyon_policy: {
    ...def(
      'Póliza de Halcyon',
      '+1 de integridad máxima, y cada contrato de integridad (también los ya firmados) cuesta 1 menos',
      [],
      undefined,
      1,
    ),
    contractRefund: 1,
  },
} satisfies Record<string, RelicDef>;

/** Cada premio de misión es de su personaje. */
const EXCLUSIVE: Partial<Record<keyof typeof RELICS, HeroId>> = {
  old_tsuba: 'ronin',
  masterless: 'ronin',
  road_flask: 'nomad',
  sidecar: 'nomad',
  dead_node: 'specter',
  ghost_protocol: 'specter',
  heart_fan: 'chrome',
  prototype_core: 'chrome',
  amp: 'punk',
  feedback: 'punk',
  death_mask: 'oni',
  second_face: 'oni',
};

export type RelicId = keyof typeof RELICS;
export const RELIC_IDS = Object.keys(RELICS) as RelicId[];
export const relic = (id: RelicId): RelicDef => ({ ...RELICS[id], hero: EXCLUSIVE[id] });

export interface Transformation {
  name: string;
  text: string;
  color: number;
  modifiers: readonly Modifier[];
}

/** Piezas de una misma familia (o mascotas) que hacen falta para transformarse. */
export const TRANSFORM_AT = 3;

export const TRANSFORMATIONS: Record<TransformId, Transformation> = {
  caliber: {
    name: 'Arsenal andante',
    text: 'Cada cuarto disparo es un obús que estalla',
    color: 0xffa24d,
    modifiers: [add('shellEvery', 4)],
  },
  chem: {
    name: 'Laboratorio ambulante',
    text: 'Dejas charcos tóxicos al andar',
    color: 0x8ef05a,
    modifiers: [add('toxicTrail', 1), add('poison', 2)],
  },
  wire: {
    name: 'Cuerpo eléctrico',
    text: 'Descargas solas a los enemigos cercanos',
    color: 0x3df4ff,
    modifiers: [add('arcPulse', 3)],
  },
  junk: {
    name: 'Rey de la chatarra',
    text: 'Cada baja te da chatarra que gira y para balas',
    color: 0xc8c4d8,
    modifiers: [add('scrapShield', 4), mul('price', 0.8)],
  },
  blood: {
    name: 'Carnicería',
    text: 'Los que matas estallan en púas',
    color: 0xff3b5c,
    modifiers: [add('spines', 4)],
  },
  motion: {
    name: 'Fantasma de carretera',
    text: 'Cada dash suelta una corona de balas',
    color: 0xc05cff,
    modifiers: [add('dashRing', 4), mul('moveSpeed', 1.1)],
  },
  pack: {
    name: 'Jefe de la manada',
    text: 'Tus mascotas crecen, actúan el doble y además disparan',
    color: 0xffe14d,
    modifiers: [add('petFrenzy', 1), mul('petRate', 2), mul('petDamage', 1.5)],
  },
};

export const TAG_IDS = (Object.keys(TRANSFORMATIONS) as TransformId[]).filter(
  (id): id is RelicTag => id !== 'pack',
);

export const tagCount = (relics: readonly RelicId[], tag: RelicTag): number =>
  relics.filter((id) => relic(id).tag === tag).length;

/** Cómo va una transformación: las piezas que se llevan de su familia y si ya está activa. */
export interface TransformProgress {
  id: TransformId;
  have: number;
  active: boolean;
  /** Objetos de la familia que se llevan (vacío en la manada, que cuenta mascotas). */
  relics: RelicId[];
}

/** Todas las transformaciones: primero las activas, luego las empezadas (las más avanzadas antes). */
export function transformProgress(relics: readonly RelicId[], pets = 0): TransformProgress[] {
  const list: TransformProgress[] = [
    ...TAG_IDS.map((id) => {
      const owned = relics.filter((relicId) => relic(relicId).tag === id);
      return { id, have: owned.length, active: owned.length >= TRANSFORM_AT, relics: owned };
    }),
    { id: 'pack', have: pets, active: pets >= TRANSFORM_AT, relics: [] },
  ];
  const rank = (p: TransformProgress): number => (p.active ? 0 : p.have > 0 ? 1 : 2);
  return list.sort((a, b) => rank(a) - rank(b) || b.have - a.have);
}

/** Transformaciones completas con lo que se lleva. */
export const activeTransformations = (relics: readonly RelicId[], pets = 0): TransformId[] => [
  ...TAG_IDS.filter((tag) => tagCount(relics, tag) >= TRANSFORM_AT),
  ...(pets >= TRANSFORM_AT ? (['pack'] as const) : []),
];

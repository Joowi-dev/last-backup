// Los hogares de los seis protagonistas, para el modo «Hogares»: un sitio por personaje donde pasear sin
// combate, hablar con él y mirar sus cosas. Todo el texto es historia propia de la alpha y no está en el GDD.
// Los dibujos salen de tools/sprites/homes.mjs, que lee de aquí las posiciones.
import type { HeroId } from './heroes';

/** Lado de una casilla, en píxeles. */
export const HOME_TILE = 16;
export const HOME_COLS = 36;
export const HOME_ROWS = 17;
/** Filas de arriba que son pared o cielo: no se anda por ellas. */
export const HOME_WALL_ROWS = 3;

/** Medidas en casillas: es la huella en el suelo. Sin `text`, el objeto es solo decorado. */
export interface HomeProp {
  id: string;
  name: string;
  text?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Color del cuadro de diálogo. */
  accent: number;
  /** Si no estorba al andar: carteles en la pared y cosas pintadas en el suelo. */
  flat?: boolean;
}

export interface HomeNpc {
  x: number;
  y: number;
  /** Lo que dice, una frase cada vez que le hablan; después vuelve a empezar. */
  lines: readonly string[];
}

export interface Home {
  hero: HeroId;
  title: string;
  place: string;
  /** Una frase para la tarjeta de elegir. */
  blurb: string;
  spawn: { x: number; y: number };
  npc: HomeNpc;
  props: readonly HomeProp[];
  /** Vida de fondo: humo, neones que fallan y brillos que laten, sobre objetos por su id. */
  ambient?: HomeAmbient;
}

export interface HomeAmbient {
  smoke?: readonly string[];
  flicker?: readonly string[];
  glow?: readonly { prop: string; color: number }[];
}

/** Patrón fijo del fallo de un neón: casi siempre encendido, con caídas cortas. */
export const FLICKER = [
  1, 1, 1, 1, 1, 1, 0.7, 1, 0.78, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.85, 1, 1, 1, 1,
] as const;
export const FLICKER_MS = 110;

type Area = readonly [number, number, number, number];

const prop = (
  id: string,
  name: string,
  text: string | undefined,
  [x, y, w, h]: Area,
  accent = 0x8f95c4,
  flat = false,
): HomeProp => ({
  id,
  name,
  ...(text === undefined ? {} : { text }),
  x,
  y,
  w,
  h,
  accent,
  ...(flat ? { flat } : {}),
});

const SPAWN = { x: 18, y: 15 } as const;

export const HOMES = [
  {
    hero: 'ronin',
    ambient: { smoke: ['pot'], glow: [{ prop: 'altar', color: 0xffb35a }] },
    title: 'El dojo del Distrito Viejo',
    place: 'Distrito Viejo · dojo cerrado sobre un bar de fideos',
    blurb: 'Un dojo sin alumnos, un altar encendido y una lista que no olvida.',
    spawn: SPAWN,
    npc: {
      x: 22,
      y: 10,
      lines: [
        'No hace falta que hables bajo. Hace mucho que aquí no hay nadie a quien despertar.',
        'Servir era lo único que sabía hacer bien. Ahora sirvo a un muerto, y es más fácil: no cambia de opinión.',
        'La dueña del bar no pregunta. Deja el cuenco en la puerta y se va. Es la única gente buena que conozco.',
        'Halcyon no me persigue. Me ignora, que es peor. Solo se preocupa uno de lo que teme.',
        'Cuando suba a la torre no será por venganza. Será porque alguien tiene que decir su nombre allí dentro.',
      ],
    },
    props: [
      prop(
        'window',
        'Ventana',
        'Desde aquí se ve la torre de Halcyon, siempre encendida. Duerme de espaldas a ella y aun así sabe qué luces hay.',
        [3, 0, 4, 3],
        0xff2bd6,
        true,
      ),
      prop(
        'list',
        'La lista',
        'Una hoja con nombres que Halcyon mandó borrar. El suyo es el penúltimo, subrayado en rojo. Nadie ha venido todavía a tachárselo.',
        [23, 0, 4, 3],
        0xa82c44,
        true,
      ),
      prop(
        'scroll',
        'Pergamino',
        'Un solo ideograma: «quedarse». Lo pintó el hijo de su jefe el último verano, torcido y con demasiada tinta. No ha dejado que nadie lo enderece.',
        [11, 0, 2, 3],
        0xd8c8a0,
        true,
      ),
      prop(
        'altar',
        'Altar',
        'Una foto de su jefe, un cuenco de ceniza y tres varillas de incienso. Enciende una cada noche. Es el único sitio donde dice su nombre en voz alta.',
        [16, 3, 4, 2],
        0xffb14d,
      ),
      prop(
        'rack',
        'Soporte de sables',
        'Los sables de práctica de un dojo sin alumnos y, arriba, el de verdad. Los otros dos huecos eran del directivo y de su hija. Nadie los recogió.',
        [29, 3, 5, 2],
        0x6a7298,
      ),
      prop(
        'armor',
        'Armadura',
        'La armadura de escolta de Halcyon, sin el logotipo: lo arrancó con los dedos. Le sigue quedando bien, y eso es lo que más le molesta.',
        [20, 3, 2, 3],
        0xa82c44,
      ),
      prop(
        'hats',
        'Sombreros de paja',
        'Cinco sombreros iguales, apilados. Cada vez que uno se le rompe, compra otro idéntico. Dice que así nadie nota cuándo cambió.',
        [13, 3, 3, 2],
        0xe0ac70,
      ),
      prop('bonsai', 'Bonsái', undefined, [34, 13, 1, 2]),
      prop('screen', 'Biombo', undefined, [8, 3, 1, 4]),
      prop(
        'futon',
        'Futón',
        'Hecho a las seis, aunque casi nunca duerme. Debajo hay una bolsa con lo mínimo para irse de aquí en menos de un minuto.',
        [2, 4, 5, 4],
        0x7c1c3a,
      ),
      prop('pillarA', 'Pilar', undefined, [9, 7, 1, 2]),
      prop('pillarB', 'Pilar', undefined, [26, 7, 1, 2]),
      prop('pillarC', 'Pilar', undefined, [9, 13, 1, 2]),
      prop('pillarD', 'Pilar', undefined, [26, 13, 1, 2]),
      prop(
        'table',
        'Mesa baja',
        'Dos tazas de té. Una siempre llena, enfriándose. No se la bebe: es para quien debería sentarse enfrente.',
        [16, 9, 4, 2],
        0xe8dcb0,
      ),
      prop(
        'makiwara',
        'Poste de golpeo',
        'Un poste envuelto en cuerda, gastado a la altura del cuello. Cien cortes cada mañana. No cuenta los que da de más cuando ha soñado.',
        [30, 7, 1, 3],
        0xbd8550,
      ),
      prop(
        'dummy',
        'Muñeco de paja',
        'Lleva puesta una corbata de Halcyon. Dice que es para practicar la distancia. No la ha cortado ni una sola vez.',
        [32, 11, 2, 2],
        0xffe14d,
      ),
      prop(
        'chest',
        'Cómoda',
        'En un cajón, una lata con ceniza. Halcyon borró el contrato; él quemó la copia en papel para que ardiera algo.',
        [2, 13, 3, 2],
        0x86563c,
      ),
      prop(
        'pot',
        'Olla de fideos',
        'El caldo que le gustaba a su jefe. Lo prepara cada tarde, sin pensar, y después se lo come él solo.',
        [2, 10, 2, 2],
        0xffe14d,
      ),
      prop(
        'garden',
        'Jardín de piedras',
        'Rastrilla la arena cada tarde. Siete piedras: seis para los que trabajaban con él aquella noche y una, apartada, para sí mismo.',
        [28, 13, 6, 3],
        0x8f95c4,
        true,
      ),
    ],
  },
  {
    hero: 'nomad',
    ambient: { smoke: ['fire'], flicker: ['billboard'], glow: [{ prop: 'fire', color: 0xff8a2a }] },
    title: 'La Carretera 9',
    place: 'Desierto de chatarra · autopista rota a las afueras',
    blurb: 'Una moto, una camioneta y un campamento en el arcén de una autopista muerta.',
    spawn: SPAWN,
    npc: {
      x: 22,
      y: 9,
      lines: [
        'Siéntate, hay sopa. Si preguntas quién la hizo, te mentiré: hago comida para dos por costumbre.',
        'Todo lo que vendo ya fue de alguien. Aprendes a no mirar las cosas dos veces antes de soltarlas.',
        'Halcyon se llevó los camiones pero no el polvo. Con el polvo y un mapa se puede volver a empezar.',
        'La deuda es de mi hermano. Murió firmando por todos. Yo solo heredé los intereses.',
        'Por la noche dejo la linterna encendida. Por si vuelve la caravana. Por si alguien me busca.',
      ],
    },
    props: [
      prop(
        'billboard',
        'Valla de Halcyon',
        '«Tu deuda, nuestro compromiso». Alguien le ha pintado colmillos a la sonrisa. No fue él, pero vuelve a repasarlos cuando la lluvia los borra.',
        [22, 0, 7, 3],
        0x3df4ff,
        true,
      ),
      prop(
        'sign',
        'Señal de kilómetro',
        'Km 212. Aquí se paró la caravana la última noche. Ha rayado una muesca por cada vez que ha vuelto: ya no queda sitio en el poste.',
        [2, 3, 2, 3],
        0x34c48c,
      ),
      prop(
        'bedroll',
        'Tienda de lona',
        'Una tienda hecha con lonas de los camiones. La linterna siempre encendida en la entrada, por si vuelve la caravana.',
        [5, 3, 5, 3],
        0xf0ac3c,
      ),
      prop(
        'bench',
        'Banco de piezas',
        'Piezas ordenadas por tamaño y por quién fue su dueño. Dice que la que vende nunca la mira dos veces. Esa regla se la salta con una sola pieza.',
        [12, 4, 5, 2],
        0xcdd4ea,
      ),
      prop(
        'goggles',
        'Gafas viejas',
        'Docenas de gafas colgadas de una cuerda. Cada par vino de un trato. Se queda con una de cada y no usa ninguna: las suyas llevan años rotas y no las cambia.',
        [18, 3, 2, 3],
        0x38a6a0,
      ),
      prop(
        'map',
        'Mesa del mapa',
        'Un mapa del desierto con las rutas de la caravana. Los puestos de Halcyon, en rojo. Una ruta en su letra termina en la torre.',
        [31, 4, 4, 2],
        0xe8dcb0,
      ),
      prop(
        'fire',
        'Fogata',
        'Un círculo de piedras y un puchero con algo que huele a especias. Siempre hay dos cuencos preparados.',
        [10, 4, 2, 2],
        0xff7a2a,
      ),
      prop(
        'bike',
        'La moto',
        'Armada con piezas de once motos distintas. El depósito era de la de su hermano: la única pieza que mira dos veces y la única que nunca venderá.',
        [16, 9, 4, 2],
        0xff7a2a,
      ),
      prop(
        'truck',
        'La camioneta',
        'Lo que queda de la caravana: una camioneta cargada de piezas. El motor arranca uno de cada tres días. Los otros dos, habla con él.',
        [25, 10, 7, 3],
        0x38a6a0,
      ),
      prop(
        'debt',
        'Caja de la deuda',
        'Un contrato firmado por su hermano mayor. Halcyon cobra los intereses al Nómada: el hermano ya no está para pagarlos.',
        [3, 13, 3, 2],
        0xffe14d,
      ),
      prop(
        'photo',
        'Foto clavada',
        'Una foto clavada en un poste: catorce camiones en fila y gente saludando. Hoy solo quedan tres caras que reconoce.',
        [11, 13, 1, 2],
        0xe8dcb0,
      ),
      prop(
        'barrels',
        'Barriles de agua',
        'Pintados con los nombres de los otros conductores. Los rellena cada semana, aunque ya nadie venga a bebérselos.',
        [32, 13, 3, 2],
        0xcdd4ea,
      ),
      prop('wreck', 'Coche quemado', undefined, [2, 8, 5, 3]),
      prop('cactusA', 'Cactus', undefined, [29, 4, 1, 2]),
      prop('cactusB', 'Cactus', undefined, [23, 4, 1, 2]),
      prop('cactusC', 'Cactus', undefined, [14, 14, 1, 2]),
    ],
  },
  {
    hero: 'specter',
    ambient: { flicker: ['rack', 'rackC'], glow: [{ prop: 'plant', color: 0x7ae83a }] },
    title: 'Apartamento 11-B',
    place: 'Bloque barato · planta 31 · un solo ventanal',
    blurb: 'Un salón hundido, una cama en la alcoba y cables que no piensa recoger.',
    spawn: SPAWN,
    npc: {
      x: 23,
      y: 11,
      lines: [
        'Tranquilo, no te voy a conectar a nada. Es lo primero que se aprende al salir.',
        'Once años como procesador. No recuerdo qué calculaba, solo la sensación de ser útil. Es lo peor.',
        'Oigo la red de la torre incluso aquí. Un zumbido de fondo, como una nevera. A veces me llama por mi número.',
        'Sé el nombre de los otros trescientos. Los repito de noche para no perderlos.',
        'No odio la torre. Odio que me eche de menos.',
      ],
    },
    props: [
      prop(
        'calendar',
        'Calendario',
        'Once años tachados con rotulador negro. Un solo día marcado en verde: el día en que se arrancó los cables.',
        [1, 0, 3, 3],
        0x34c48c,
        true,
      ),
      prop(
        'notes',
        'Notas',
        'Cientos de papeles pegados con números y nombres. Todo lo que recuerda sin servidor: tuvo que aprender otra vez a recordar.',
        [5, 0, 4, 3],
        0x34c48c,
        true,
      ),
      prop(
        'window',
        'Ventanal',
        'Toda la ciudad, encendida, y la torre en medio. Tiene las persianas a media altura: lo justo para saber si es de noche sin que la torre lo vea entero.',
        [12, 0, 12, 3],
        0xff2bd6,
        true,
      ),
      prop(
        'cot',
        'Cama',
        'Hecha con precisión militar. No duerme más de tres horas seguidas: despertarse y no estar conectado le sigue asustando.',
        [1, 4, 6, 4],
        0x3a6a54,
      ),
      prop(
        'radio',
        'Radio antigua',
        'Sintonizada a ninguna emisora. Entre la estática oye voces con número en lugar de nombre. Sube el volumen cuando quiere dejar de pensar.',
        [1, 8, 2, 2],
        0xffd84a,
      ),
      prop('wallA', 'Tabique', undefined, [9, 3, 1, 5]),
      prop(
        'sofa',
        'Sillón',
        'Hundido por un solo lado. Aquí ve pasar las noches sin encender nada. El otro lado lo guarda para una visita que todavía no sabe a quién pedir.',
        [14, 5, 8, 3],
        0x58ff8a,
      ),
      prop('sofaB', 'Sillón', undefined, [12, 8, 2, 4]),
      prop(
        'table',
        'Mesa de centro',
        'Un cuenco, una cuchara. Come con los ojos cerrados, contando cada bocado. Es la única cosa en el día que decide él.',
        [16, 9, 4, 2],
        0xe8dcb0,
      ),
      prop(
        'plant',
        'Planta',
        'La primera cosa viva que eligió él. La riega más de lo que debe. Todavía no entiende por qué ella sí crece sin que nadie la conecte.',
        [22, 5, 1, 2],
        0x92f048,
      ),
      prop('bathWall', 'Mampara', undefined, [0, 10, 6, 1]),
      prop('bathSide', 'Tabique', undefined, [9, 11, 1, 6]),
      prop(
        'shower',
        'Ducha',
        'El agua caliente dura cuatro minutos. Los usa enteros, sentado en el suelo. Es el único ruido que tapa del todo el zumbido de la torre.',
        [0, 12, 3, 4],
        0x3df4ff,
      ),
      prop(
        'sink',
        'Lavabo',
        'Se lava las manos hasta que le duelen. En el desagüe hay pelos pegados a trozos de cable: aún le salen de la nuca de vez en cuando.',
        [4, 11, 3, 2],
        0xcdd4ea,
      ),
      prop(
        'mirror',
        'Espejo',
        'Medio tapado con un trapo. Lo destapa por la mañana para comprobar que los puertos de la cabeza siguen siendo solo cicatrices.',
        [7, 14, 1, 2],
        0xcdd4ea,
      ),
      prop('toilet', 'Inodoro', undefined, [4, 15, 2, 2]),
      prop(
        'bag',
        'Mochila',
        'Preparada junto a la puerta: un cortacables, agua y una lista de trescientos nombres. Por si algún día se atreve a volver a por ellos.',
        [27, 3, 1, 1],
        0x58ff8a,
      ),
      prop('rackC', 'Servidor', undefined, [29, 3, 3, 3]),
      prop(
        'rack',
        'Rack de servidor',
        'Un servidor viejo, recuperado, que zumba. Lo deja encendido para poder dormirse: ese ruido le recuerda a casa, y odia que sea así.',
        [32, 3, 3, 3],
        0x58ff8a,
      ),
      prop(
        'chair',
        'Silla con correas',
        'Una silla de conexión con correas y cables cortados a ras. La tiene de cara a la pared. No la tira: quiere poder mirarla de espaldas.',
        [30, 8, 3, 3],
        0x34c48c,
      ),
      prop('kitchen', 'Cocina', undefined, [27, 14, 7, 2]),
      prop('fridge', 'Nevera', undefined, [34, 12, 2, 3]),
    ],
  },
  {
    hero: 'chrome',
    ambient: { flicker: ['terminal'], glow: [{ prop: 'podB', color: 0x3df4ff }] },
    title: 'Mantenimiento B-4',
    place: 'Sótano de la torre de Halcyon · almacén de androides',
    blurb: 'Cabinas de carga, una cinta de piezas y un mostrador que ya nadie visita.',
    spawn: SPAWN,
    npc: {
      x: 10,
      y: 9,
      lines: [
        'Bienvenido. Su nombre, por favor. Perdón. Es costumbre: lo tenía preguntado antes de verte.',
        'Mis recuerdos tienen buena letra. No es la mía. Me gusta, pero no sé de quién es.',
        'Hay una cocina que veo cada noche. Una taza azul y alguien tarareando. No sé quién.',
        'Me dijeron que es un fallo de restauración. Me parece una forma muy fría de llamar a una persona.',
        'Voy a subir y preguntar. Si me dicen que no hay nadie, será la primera respuesta que no me crea.',
      ],
    },
    props: [
      prop(
        'photos',
        'Fotos de desconocidos',
        'Polaroids de una familia que no conoce, pegadas con celo. Reconoce a todos y no puede nombrar a ninguno.',
        [9, 0, 4, 3],
        0x3df4ff,
        true,
      ),
      prop(
        'drawing',
        'Dibujo a lápiz',
        'Una casa con la puerta azul, dibujada con cera. La dibuja cada noche, sin haberla visto nunca. Cada vez añade un detalle.',
        [14, 0, 3, 3],
        0x3df4ff,
        true,
      ),
      prop(
        'lift',
        'Ascensor',
        'Sube hasta la planta 90. Su tarjeta llega a la 3. Ha probado a pulsar la 90 cuatrocientas doce veces: una de ellas, la luz parpadeó.',
        [20, 0, 4, 3],
        0xffe14d,
        true,
      ),
      prop(
        'dock',
        'Cargador',
        'Una cabina vertical para cargarse de pie. Sale al cien por cien cada mañana. Sueña con la cocina de otra persona.',
        [1, 3, 3, 4],
        0x3df4ff,
      ),
      prop('podB', 'Cabina', undefined, [4, 3, 3, 4]),
      prop('podC', 'Cabina', undefined, [24, 3, 3, 4]),
      prop(
        'cubes',
        'Cubos de memoria',
        'Copias de seguridad mezcladas, con etiquetas a mano. Ninguna con su letra. La última dice «núm. 4471, origen sin registro».',
        [27, 3, 4, 2],
        0x3df4ff,
      ),
      prop(
        'lockers',
        'Taquillas',
        'Una por recepcionista, todas de la serie 4. La suya tiene una pegatina de un gato. No recuerda haberla puesto. Las demás están vacías.',
        [32, 3, 3, 3],
        0xcdd4ea,
      ),
      prop(
        'desk',
        'Mostrador portátil',
        'Su puesto de trabajo, plegado en un rincón. Un libro de visitas con todos los nombres. Se los sabe de memoria, y también el de quien no firma.',
        [15, 8, 6, 3],
        0xcdd4ea,
      ),
      prop(
        'cup',
        'Taza de café',
        'Se la prepara cada mañana: con azúcar, sin leche. No bebe café. Le sabe tan bien el recuerdo que no puede tirarla.',
        [22, 9, 1, 1],
        0x8a5a30,
      ),
      prop(
        'terminal',
        'Terminal de mantenimiento',
        'El registro de su última restauración: «backup 4471, origen: sin registro; discrepancias: 100 %». Alguien lo marcó como «no revisar».',
        [31, 9, 3, 2],
        0x3df4ff,
      ),
      prop(
        'music',
        'Caja de música',
        'Toca una melodía que se sabe entera. Nadie se la enseñó. Cuando suena, cualquier tarea que hacía se queda parada.',
        [23, 13, 2, 2],
        0xffe14d,
      ),
      prop(
        'parts',
        'Repuestos',
        'Brazos, caras y torsos de su mismo modelo, en estantes con número. Procura no mirar las caras. Alguna la mira a ella.',
        [27, 12, 6, 3],
        0x3df4ff,
      ),
      prop('belt', 'Cinta de piezas', undefined, [2, 12, 9, 2]),
    ],
  },
  {
    hero: 'punk',
    ambient: { smoke: ['barrel'], flicker: ['neon'], glow: [{ prop: 'barrel', color: 0xff7a2a }] },
    title: 'La chatarrería de Marlowe',
    place: 'Solar de desguace · bajo la grúa del puerto',
    blurb: 'Torres de chatarra, un autobús para dormir y la grúa de la que salió su brazo.',
    spawn: SPAWN,
    npc: {
      x: 12,
      y: 11,
      lines: [
        'Ya ves, vivo en la azotea. Se supone que es más barato. Era más barato antes de la multa.',
        'Tocábamos aquí. Vino medio barrio. Un vecino llamó a Halcyon, y Halcyon apareció con un abogado.',
        'Me quitaron el brazo por ruido, pero no pagué la multa. Hay quien dice que eso es un robo. Pues sí.',
        'El brazo viene de una grúa de puerto. Me dejaron elegir y escogí la más fea. Se nota que es mía.',
        'No me pidas que baje el volumen. No hay volumen que bajar: tengo los amplis desenchufados.',
      ],
    },
    props: [
      prop('wallA', 'Muro de chatarra', undefined, [0, 3, 9, 1]),
      prop('wallB', 'Muro de chatarra', undefined, [9, 3, 8, 1]),
      prop('wallC', 'Muro de chatarra', undefined, [17, 3, 8, 1]),
      prop('ampsB', 'Altavoces', undefined, [20, 4, 5, 3]),
      prop('sofa', 'Sofá de desguace', undefined, [4, 10, 4, 2]),
      prop(
        'poster',
        'Cartel',
        'El cartel de su grupo, «Cuerda Rota»: el último concierto, en esta azotea, con 200 personas encima. Cuatro fotos sacadas por la policía.',
        [3, 4, 3, 3],
        0xfff070,
      ),
      prop(
        'neon',
        'Neón',
        'Un letrero rosa que dice RUIDO. Se enciende con una palanca que no toca desde la multa. A veces se levanta de noche solo para mirarlo apagado.',
        [15, 4, 5, 3],
        0xff2bd6,
      ),
      prop(
        'amps',
        'Torre de amplis',
        'Cinco amplificadores apilados y sin enchufar, con una carta de embargo pegada: «ruidos reiterados, tres conciertos». La carta lleva meses ahí.',
        [9, 4, 5, 3],
        0xff2bd6,
      ),
      prop(
        'fridge',
        'Nevera',
        'Bebidas energéticas y una carpeta con las multas pendientes, por orden de cuantía. Se las sabe de memoria; las de las bebidas, no.',
        [1, 8, 2, 3],
        0x7ae83a,
      ),
      prop(
        'bench',
        'Banco con piezas de grúa',
        'Hidráulicos, tornillos del tamaño de un puño y un manual de grúa subrayado. El brazo conserva el número de serie de una grúa de puerto.',
        [27, 8, 6, 3],
        0xf8584c,
      ),
      prop(
        'bed',
        'El autobús',
        'Un autobús escolar sin ruedas con un colchón dentro. Duerme con el brazo apoyado en la ventanilla para que no se le quede dormido.',
        [1, 13, 7, 3],
        0x7a1626,
      ),
      prop(
        'crane',
        'La grúa',
        'La grúa de puerto de la que salió su brazo. Le falta justo esa pieza. Cuando sopla viento, el resto se mueve y chirría como si lo pidiera.',
        [30, 3, 5, 4],
        0xffe14d,
      ),
      prop(
        'tank',
        'Depósito de agua',
        'Un bidón enorme que calienta al sol. Es la única ducha de la chatarrería. Tiene una pegatina medio arrancada: «propiedad de Halcyon Utilities».',
        [23, 13, 3, 3],
        0x38a6a0,
      ),
      prop(
        'guitar',
        'Guitarra',
        'Con cuerdas de cable de acero, porque las normales se le rompían con el brazo. Solo la toca los domingos y con el amplificador desenchufado.',
        [3, 9, 1, 2],
        0xffe14d,
      ),
      prop(
        'barrel',
        'Bidón con fuego',
        'Aquí se junta el grupo cuando vuelve alguno. Tocan sin amplis, muy bajito. Es la primera vez en su vida que escucha las letras.',
        [8, 9, 2, 2],
        0xff7a2a,
      ),
      prop(
        'cars',
        'Coches aplastados',
        'Tres coches apilados. El de arriba era la furgoneta de gira. La guarda entera, con las pegatinas, debajo de un kilo de óxido.',
        [25, 3, 5, 3],
        0xf8584c,
      ),
      prop('pileC', 'Chatarra', undefined, [29, 14, 6, 3]),
      prop(
        'mailbox',
        'Buzón',
        'Cuarenta y una multas, todas abiertas. Las guarda por si algún día hace falta enseñarlas a alguien.',
        [9, 14, 1, 2],
        0xffe14d,
      ),
    ],
  },
  {
    hero: 'oni',
    ambient: { flicker: ['tv'], glow: [{ prop: 'candle', color: 0xffc46a }] },
    title: 'La morgue de la clínica',
    place: 'Clínica clausurada · sótano · sin dirección',
    blurb: 'Cámaras frigoríficas, una mesa de autopsias y, al otro lado de la cortina, un sillón.',
    spawn: SPAWN,
    npc: {
      x: 29,
      y: 13,
      lines: [
        'Aquí abajo hace frío siempre. Se acostumbra uno. A mí me consuela.',
        'Cuarenta y siete veces fallecido. A estas alturas ya no sé qué fecha poner en mi lápida.',
        'Cada restauración me quita un poco de miedo. Y me deja la rabia donde estaba. Algún día solo quedará rabia.',
        'La máscara no me la quito. No porque me dé vergüenza lo de debajo: es que ya no sé si hay algo.',
        'Si me preguntas cómo me llamo, te contestaré con el nombre de cualquiera de los cuarenta y siete que no fueron.',
      ],
    },
    props: [
      prop(
        'drawers',
        'Cámaras frigoríficas',
        'Doce puertas. En once no hay nadie. En la número siete hay una etiqueta con su foto en blanco. Nunca la ha abierto. Duerme lejos de ella.',
        [7, 0, 12, 5],
        0x3df4ff,
      ),
      prop(
        'mirror',
        'Espejo tapado',
        'Cubierto con una sábana. No sabe si no lo destapa por miedo a verse o por miedo a no ver nada.',
        [2, 0, 3, 3],
        0xa2a8c6,
        true,
      ),
      prop(
        'masks',
        'Máscaras',
        'Una fila de máscaras blancas, todas en blanco. Falta una, la roja. Es la que lleva puesta, y la única que se pintó con su propia mano.',
        [24, 0, 5, 3],
        0xff4a50,
        true,
      ),
      prop(
        'certs',
        'Certificados de defunción',
        'Cuarenta y siete papeles. Todos con la misma foto: una cara en blanco. Nombre, fecha, causa… cada uno distinto. No leyó ninguno entero.',
        [31, 0, 5, 3],
        0xb0182c,
        true,
      ),
      prop(
        'sink',
        'Pila de lavado',
        'Acero, un grifo de manguera y una báscula para órganos. Se lava aquí las manos al volver, aunque vengan limpias. La aguja de la báscula nunca marca del todo cero.',
        [20, 3, 5, 2],
        0x8ae0ff,
      ),
      prop(
        'file',
        'Archivador',
        'Su ficha: «FALLECIDO ×47. Sin nombre, sin fecha de nacimiento, sin familiares». Alguien subrayó «sin familiares» con tres líneas.',
        [30, 3, 2, 3],
        0xff4a50,
      ),
      prop(
        'pod',
        'Cápsula de restauración',
        'La cápsula donde le devolvieron a la vida. Entró cuarenta y siete veces. En el cristal, la marca de una mano que se apoya desde dentro.',
        [2, 6, 4, 4],
        0xff4a50,
      ),
      prop('curtainA', 'Cortina', undefined, [22, 6, 1, 5], 0x8f95c4),
      prop(
        'autopsy',
        'Mesa de autopsias',
        'Con reborde, desagüe y una lámpara encima. La primera vez despertó aquí, con el foco en la cara. Ahora la limpia cada noche y no ha vuelto a tumbarse.',
        [10, 8, 8, 3],
        0xdfefff,
      ),
      prop(
        'trolley',
        'Carrito',
        'Instrumental alineado por tamaños, como lo dejó el último forense. Lo único que ha cambiado de sitio son las tijeras: con ellas se corta el pelo cuando crece.',
        [18, 9, 2, 2],
        0xa2a8c6,
      ),
      prop(
        'tally',
        'Marcas en la pared',
        'Cuarenta y siete rayas. Cada vez que le dan por muerto, hace una. La última tiene un círculo alrededor. No sabe por qué lo hizo.',
        [0, 9, 1, 4],
        0xe22c38,
        true,
      ),
      prop('gurneyB', 'Camilla vacía', undefined, [2, 13, 5, 2], 0x7a77b0),
      prop(
        'armchair',
        'Sillón',
        'El único mueble que subió él desde la calle. Duerme aquí sentado, con la tele puesta. Dice que en una camilla se descansa demasiado parecido a la otra cosa.',
        [24, 9, 3, 3],
        0xff7a2a,
      ),
      prop(
        'tv',
        'Televisor',
        'Una tele de tubo sobre dos cajas de suero. Solo coge un canal de madrugada: cocina, pesca y anuncios de Halcyon. Le quita el sonido a los anuncios.',
        [32, 9, 3, 3],
        0x3df4ff,
      ),
      prop(
        'radio',
        'Radio',
        'Sintonizada en una emisora de boleros que nadie sabe de dónde emite. La deja baja toda la noche para que el sótano no suene a sótano.',
        [33, 13, 2, 1],
        0xffe14d,
      ),
      prop(
        'table',
        'Mesa baja',
        'Una bandeja con una comida fría y dos tazas. Una sin usar. La mantiene puesta por si alguna vez se atreve a ofrecerle algo a alguien.',
        [29, 9, 2, 2],
        0xffe14d,
      ),
      prop(
        'candle',
        'Vela',
        'Una vela, siempre la misma. La enciende por los cuarenta y siete que no fueron él, y por el que sigue sin llegar.',
        [24, 13, 1, 1],
        0xff7a2a,
      ),
      prop(
        'hoodie',
        'Percha',
        'Tres sudaderas grises idénticas colgadas de un clavo. Le gusta que huelan a lejía. Es lo único que se parece a una rutina.',
        [35, 5, 1, 3],
        0xff4a50,
      ),
    ],
  },
] as const satisfies readonly Home[];

export const homeOf = (hero: HeroId): Home => HOMES.find((home) => home.hero === hero) ?? HOMES[0];

/** Objetos con historia: los que se pueden examinar. */
export const inspectable = (home: Home): HomeProp[] =>
  home.props.filter((p) => p.text !== undefined);

// Misiones de los hogares: cadenas de tres por personaje. Se aceptan hablando con el dueño, avanzan
// solo jugando con él y sus premios son suyos. No están en el GDD: textos y números provisionales.
import type { HeroId } from './heroes';
import type { PetId } from './pets';
import type { RelicId } from './relics';

/** Lo que cuenta de cada partida para avanzar una misión. */
export type QuestStat = 'kills' | 'hacks' | 'credits' | 'overheats' | 'bosses' | 'damageTaken';

export interface QuestDef {
  title: string;
  stat: QuestStat;
  goal: number;
  /** Lo que dice el dueño al encargarlo, mientras avanza y al cumplirlo. */
  ask: string;
  wait: string;
  done: string;
  /** Un objeto exclusivo del personaje, o una mascota con la que empieza siempre. */
  reward: { relic?: RelicId; pet?: PetId; fragments: number };
}

export const QUESTS: Record<HeroId, readonly QuestDef[]> = {
  ronin: [
    {
      title: 'Dos cabezas',
      stat: 'bosses',
      goal: 2,
      ask: 'Un sable sin prueba se oxida. Derriba a dos de los grandes y te daré la guarda de mi maestro.',
      wait: 'Todavía no han caído. No corras: mide.',
      done: 'Los dos. La guarda es tuya; él habría dicho que tardaste.',
      reward: { relic: 'old_tsuba', fragments: 4 },
    },
    {
      title: 'La lista',
      stat: 'kills',
      goal: 150,
      ask: 'Hay nombres que tachar. Que caigan 150 de sus hombres y mi escudo irá contigo.',
      wait: 'La lista sigue larga.',
      done: 'Tachados. Llévate el escudo: el maestro lo llamaba paciencia.',
      reward: { pet: 'guard', fragments: 5 },
    },
    {
      title: 'Sin señor',
      stat: 'bosses',
      goal: 5,
      ask: 'Cinco grandes. Después de eso no le deberás el sable a nadie.',
      wait: 'Aún hay quien te cree con dueño.',
      done: 'Ya no sirves a nadie. Este filo es solo tuyo.',
      reward: { relic: 'masterless', fragments: 7 },
    },
  ],
  nomad: [
    {
      title: 'Para la deuda',
      stat: 'credits',
      goal: 120,
      ask: 'Halcyon no perdona y el motor tampoco. Junta 120 créditos por ahí y te paso mi cantimplora.',
      wait: 'Aún no llega. Recoge hasta las monedas del suelo.',
      done: 'Suficiente para otro mes. Toma la cantimplora, es de las buenas.',
      reward: { relic: 'road_flask', fragments: 4 },
    },
    {
      title: 'Piezas sueltas',
      stat: 'kills',
      goal: 150,
      ask: 'El escarabajo necesita repuestos. Tumba a 150 y te lo arreglo.',
      wait: 'Con eso no monto ni una pata.',
      done: 'Como nuevo. Recoge por ti, que se agacha mejor.',
      reward: { pet: 'beetle', fragments: 5 },
    },
    {
      title: 'Carretera y manta',
      stat: 'credits',
      goal: 300,
      ask: '300 créditos y salimos de la deuda del motor. Entonces te monto el sidecar.',
      wait: 'El depósito sigue en reserva.',
      done: 'Listo. Súbete: ahora corres como yo.',
      reward: { relic: 'sidecar', fragments: 7 },
    },
  ],
  specter: [
    {
      title: 'Trescientos nombres',
      stat: 'hacks',
      goal: 25,
      ask: 'Cada cosa que hackeas suelta registros. Con 25 puedo encontrar a los que dejé atrás.',
      wait: 'Faltan registros. Sigue entrando en sus sistemas.',
      done: 'He encontrado a algunos. Llévate este nodo: ya no llama a nadie.',
      reward: { relic: 'dead_node', fragments: 4 },
    },
    {
      title: 'Los guardianes',
      stat: 'bosses',
      goal: 3,
      ask: 'Los archivos gordos los guardan tres grandes. Cuando caigan, despierto a mi medusa.',
      wait: 'Siguen guardando la puerta.',
      done: 'Despierta. Ella aturde; tú lees.',
      reward: { pet: 'jelly', fragments: 5 },
    },
    {
      title: 'El último nombre',
      stat: 'hacks',
      goal: 60,
      ask: '60 registros más. Falta uno, y creo que es el mío.',
      wait: 'Todavía no aparece.',
      done: 'Era el mío. Toma el protocolo: yo ya sé quién soy.',
      reward: { relic: 'ghost_protocol', fragments: 7 },
    },
  ],
  chrome: [
    {
      title: 'Prueba de temperatura',
      stat: 'overheats',
      goal: 6,
      ask: 'Necesito datos de fallo térmico. Sobrecaliéntate seis veces y sobrevive para contarlo.',
      wait: 'Muestra insuficiente. Sigue forzando el cuerpo.',
      done: 'Datos completos. Te instalo mi ventilador de repuesto.',
      reward: { relic: 'heart_fan', fragments: 4 },
    },
    {
      title: 'Ensayo de campo',
      stat: 'kills',
      goal: 150,
      ask: 'El dron necesita calibrar el tiro: 150 blancos reales.',
      wait: 'Calibración incompleta.',
      done: 'Calibrado. Dispara solo; no le des conversación.',
      reward: { pet: 'gunner', fragments: 5 },
    },
    {
      title: 'Versión final',
      stat: 'bosses',
      goal: 4,
      ask: 'Cuatro jefes con el prototipo encendido y lo doy por bueno.',
      wait: 'Aún es un prototipo.',
      done: 'Versión final. Es inestable a propósito.',
      reward: { relic: 'prototype_core', fragments: 7 },
    },
  ],
  punk: [
    {
      title: 'Ruido de verdad',
      stat: 'kills',
      goal: 120,
      ask: 'Quiero que se oiga hasta en la planta 90. Tumba a 120 de los suyos y el amplificador es tuyo.',
      wait: 'Eso no es ruido, es un susurro. Más.',
      done: '¡Así sí! Enchúfatelo donde quieras.',
      reward: { relic: 'amp', fragments: 4 },
    },
    {
      title: 'La colecta',
      stat: 'credits',
      goal: 150,
      ask: 'El local no se paga solo. Trae 150 créditos y suelto a la cucaracha.',
      wait: 'Con eso no pagamos ni los cables.',
      done: 'Alquiler pagado. La cucaracha te sigue; no la pises.',
      reward: { pet: 'roach', fragments: 5 },
    },
    {
      title: 'Último bolo',
      stat: 'kills',
      goal: 350,
      ask: '350. Un concierto que Halcyon no olvide.',
      wait: 'La sala está medio vacía todavía.',
      done: 'Reventaste la sala. Quédate el acople.',
      reward: { relic: 'feedback', fragments: 7 },
    },
  ],
  oni: [
    {
      title: 'Lo que duele',
      stat: 'damageTaken',
      goal: 18,
      ask: 'La máscara solo acepta a quien ha sangrado. Pierde 18 de integridad sin rendirte y vuelve.',
      wait: 'Aún no te conoce. Sigue en pie mientras te pegan.',
      done: 'Ya te reconoce. Póntela cuando no te quede otra cosa.',
      reward: { relic: 'death_mask', fragments: 4 },
    },
    {
      title: 'El perro de abajo',
      stat: 'bosses',
      goal: 3,
      ask: 'Tres grandes. Hay un perro aquí abajo que solo sigue a quien los trae.',
      wait: 'Todavía no te huele.',
      done: 'Te sigue. No le pongas nombre.',
      reward: { pet: 'hound', fragments: 5 },
    },
    {
      title: 'Cuarenta y ocho',
      stat: 'kills',
      goal: 300,
      ask: '300 bajas. Entonces sabrás qué hay debajo de la máscara.',
      wait: 'Aún no quieres saberlo.',
      done: 'Había otra cara. Es tuya.',
      reward: { relic: 'second_face', fragments: 7 },
    },
  ],
};

export const QUEST_HEROES = Object.keys(QUESTS) as HeroId[];

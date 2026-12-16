// Música del juego. Origen y licencias, en docs/CREDITS.md.
// Los volúmenes igualan las pistas entre sí y las dejan por debajo de los efectos.

export interface Track {
  file: string;
  gain: number;
  /** Duración exacta del bucle, en segundos. */
  loopS: number;
}

export const TRACKS = {
  title: { file: 'cyber_runner.ogg', gain: 0.32, loopS: 98 },
  // Las dos versiones del mismo tema: 128 y 192 pulsos a 100 por minuto, así que nunca se desfasan.
  calm: { file: 'electric_city_calm.mp3', gain: 0.9, loopS: 76.8 },
  combat: { file: 'electric_city_combat.mp3', gain: 0.3, loopS: 115.2 },
  boss: { file: 'boss_fight_2.ogg', gain: 0.24, loopS: 1152 / 13 },
} as const satisfies Record<string, Track>;

export type TrackId = keyof typeof TRACKS;

/** Pistas que suenan a la vez y en fase: se oye una y se pasa a otra sin cortar el tema. */
export const SONGS: readonly (readonly TrackId[])[] = [['title'], ['calm', 'combat'], ['boss']];

export const MUSIC = {
  /** Entrada de una pista y salida de la anterior. */
  fadeInS: 0.5,
  fadeOutS: 1.6,
  /** Volumen con la partida en pausa. */
  pausedVolume: 0.35,
  /** Espera antes de volver a intentar un tema que no se ha podido descargar. */
  retryMs: 5000,
  /** Silencio que el MP3 añade al principio: 1105 muestras a 44,1 kHz. */
  mp3LeadS: 1105 / 44100,
} as const;

export const songOf = (id: TrackId): readonly TrackId[] =>
  SONGS.find((song) => song.includes(id)) ?? [id];

/** Pista de una sala: la del jefe mientras viva, la de combate mientras queden enemigos o la tranquila. */
export function roomTrack(kind: string, cleared: boolean): TrackId {
  if (cleared) return 'calm';
  return kind === 'boss' ? 'boss' : 'combat';
}

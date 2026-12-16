// Parámetros de depuración de la URL: ?debug=1, ?seed=ABC123, ?room=combat_01.
// Lógica pura: recibe el query string y devuelve los valores validados, sin tocar window ni Phaser.

import { normalizeSeed } from './rng';

export interface DebugParams {
  /** Muestra la información de depuración (semilla, sala, FPS). */
  debug: boolean;
  /** Semilla fija de la partida, ya normalizada; `null` si no se ha indicado. */
  seed: string | null;
  /** Sala a cargar directamente, saltando el título; `null` si no se ha indicado. */
  room: string | null;
  /** Avisos sobre parámetros ignorados por tener un formato no válido. */
  warnings: string[];
}

/** Identificador de sala: el nombre del archivo .tmj sin extensión. */
export const ROOM_PATTERN = /^[A-Za-z0-9_-]{1,48}$/;

const TRUE_VALUES = new Set(['', '1', 'true', 'on', 'yes']);
const FALSE_VALUES = new Set(['0', 'false', 'off', 'no']);

export function parseDebugParams(search: string): DebugParams {
  const query = new URLSearchParams(search);
  const warnings: string[] = [];

  let debug = false;
  const rawDebug = query.get('debug');
  if (rawDebug !== null) {
    const value = rawDebug.trim().toLowerCase();
    if (TRUE_VALUES.has(value)) debug = true;
    else if (!FALSE_VALUES.has(value)) warnings.push(`debug="${rawDebug}" no es válido; se ignora`);
  }

  let seed: string | null = null;
  const rawSeed = query.get('seed');
  if (rawSeed !== null) {
    seed = normalizeSeed(rawSeed);
    if (seed === null) {
      warnings.push(
        `seed="${rawSeed}" no es válida (A-Z, 0-9, _ o -, hasta 32); se usa una aleatoria`,
      );
    }
  }

  let room: string | null = null;
  const rawRoom = query.get('room');
  if (rawRoom !== null) {
    const value = rawRoom.trim();
    if (ROOM_PATTERN.test(value)) room = value;
    else warnings.push(`room="${rawRoom}" no es válida (A-Z, 0-9, _ o -, hasta 48); se ignora`);
  }

  return { debug, seed, room, warnings };
}

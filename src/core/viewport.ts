import { GAME_HEIGHT, GAME_WIDTH } from './constants';

/** Escala de la interfaz: la mayor con la que caben 640x360. */
export function uiZoom(width: number, height: number): number {
  return Math.min(width / GAME_WIDTH, height / GAME_HEIGHT);
}

/** Escala de la sala: la menor con la que el mundo cubre toda la pantalla, sin bandas. */
export function worldZoom(
  width: number,
  height: number,
  worldWidth: number,
  worldHeight: number,
): number {
  return Math.max(width / worldWidth, height / worldHeight);
}

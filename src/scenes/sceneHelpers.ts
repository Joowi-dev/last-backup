import type Phaser from 'phaser';
import { RegistryKey } from '../core/constants';
import { parseDebugParams, type DebugParams } from '../core/debugParams';

/** Parámetros de depuración guardados por Boot; sin Boot, los valores por defecto. */
export function readDebugParams(scene: Phaser.Scene): DebugParams {
  const params = scene.registry.get(RegistryKey.DebugParams) as DebugParams | undefined;
  return params ?? parseDebugParams('');
}

/**
 * Marca en el canvas la escena principal activa y la información de partida que exponen los tests e2e.
 * Lo que no se indica se borra, para que no queden valores de una escena anterior.
 */
export function markActiveScene(
  scene: Phaser.Scene,
  info: { seed?: string; debug?: boolean } = {},
): void {
  const { dataset } = scene.game.canvas;
  dataset.scene = scene.scene.key;
  if (info.seed === undefined) delete dataset.seed;
  else dataset.seed = info.seed;
  if (info.debug) dataset.debug = 'true';
  else delete dataset.debug;
  delete dataset.result;
  dataset.ready = 'true';
}

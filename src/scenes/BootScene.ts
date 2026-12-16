import Phaser from 'phaser';
import { RegistryKey, SceneKey } from '../core/constants';
import { parseDebugParams } from '../core/debugParams';

/** Primera escena: lee los parámetros de la URL, los guarda en el registry y pasa a Preload. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  create(): void {
    const params = parseDebugParams(window.location.search);
    for (const warning of params.warnings) console.warn(`[params] ${warning}`);
    this.registry.set(RegistryKey.DebugParams, params);
    this.scene.start(SceneKey.Preload);
  }
}

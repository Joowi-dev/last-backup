import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, Palette, SceneKey } from '../core/constants';
import { generateSeed } from '../core/rng';
import { createTextures, loadSprites } from '../systems/fx/textures';
import { readDebugParams } from './sceneHelpers';
import { fitMenu } from '../ui/viewport';
import { FONT_FAMILY, FONT_FILE } from '../ui/widgets';
import type { RunSceneData } from './RunScene';

const BAR_WIDTH = 240;
const BAR_HEIGHT = 6;

/** Carga los assets del juego con una barra de progreso. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Preload);
  }

  preload(): void {
    // Rutas de assets relativas a la base del build ('/' en local, subcarpeta en GitHub Pages).
    // Carga siempre con rutas sin barra inicial: 'assets/…', nunca '/assets/…'.
    this.load.setBaseURL(import.meta.env.BASE_URL);

    loadSprites(this);
    this.load.font(FONT_FAMILY, FONT_FILE, 'truetype');
    fitMenu(this);

    const x = (GAME_WIDTH - BAR_WIDTH) / 2;
    const y = GAME_HEIGHT / 2;
    const frame = this.add.graphics();
    frame.lineStyle(1, Palette.cyan, 1);
    frame.strokeRect(x - 2, y - 2, BAR_WIDTH + 4, BAR_HEIGHT + 4);
    const bar = this.add.graphics();

    // Los listeners del Loader de la escena se limpian al cerrarla.
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress: number) => {
      bar.clear();
      bar.fillStyle(Palette.magenta, 1);
      bar.fillRect(x, y, BAR_WIDTH * progress, BAR_HEIGHT);
    });
  }

  create(): void {
    createTextures(this);
    const params = readDebugParams(this);
    if (params.room !== null) {
      // ?room= salta el título y entra directamente en esa sala.
      const data: RunSceneData = { seed: params.seed ?? generateSeed(), room: params.room };
      this.scene.start(SceneKey.Run, data);
    } else {
      this.scene.start(SceneKey.Title);
    }
  }
}

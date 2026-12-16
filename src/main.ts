import Phaser from 'phaser';
import { Palette } from './core/constants';
import { BootScene } from './scenes/BootScene';
import { BestiaryScene } from './scenes/BestiaryScene';
import { GameOverScene } from './scenes/GameOverScene';
import { HomeScene } from './scenes/HomeScene';
import { HomesScene } from './scenes/HomesScene';
import { HubScene } from './scenes/HubScene';
import { HudScene } from './scenes/HudScene';
import { PreloadScene } from './scenes/PreloadScene';
import { RunScene } from './scenes/RunScene';
import { SelectScene } from './scenes/SelectScene';
import { TitleScene } from './scenes/TitleScene';
import { followWindow, windowSize } from './ui/viewport';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: Palette.background,
  // Píxeles marcados pero sin deformarse aunque la escala no sea un número entero.
  smoothPixelArt: true,
  // Assets relativos a la base del build ('/' en local, '/last-backup/' en GitHub Pages).
  loader: { baseURL: import.meta.env.BASE_URL },
  scale: { ...windowSize(), mode: Phaser.Scale.NONE, fullscreenTarget: 'game' },
  // El orden importa: las escenas posteriores se pintan encima (el HUD, la última).
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    HubScene,
    BestiaryScene,
    HomesScene,
    HomeScene,
    SelectScene,
    RunScene,
    HudScene,
    GameOverScene,
  ],
});
followWindow(game);

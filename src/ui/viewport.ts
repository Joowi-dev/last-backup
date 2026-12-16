import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../core/constants';
import { uiZoom } from '../core/viewport';

/** Tamaño del lienzo: toda la ventana, en píxeles físicos para que se vea nítido. */
export function windowSize(): { width: number; height: number; zoom: number } {
  const ratio = window.devicePixelRatio || 1;
  return {
    width: Math.max(1, Math.round(window.innerWidth * ratio)),
    height: Math.max(1, Math.round(window.innerHeight * ratio)),
    zoom: 1 / ratio,
  };
}

/** Mantiene el lienzo del tamaño de la ventana. */
export function followWindow(game: Phaser.Game): void {
  window.addEventListener('resize', () => {
    const { width, height, zoom } = windowSize();
    // En este orden: con zoom 1, `resize` no toca el tamaño en pantalla y es `setZoom` quien lo fija.
    game.scale.resize(width, height);
    game.scale.setZoom(zoom);
  });
}

/** Llama a `layout` ahora y cada vez que cambie la ventana, hasta que se cierre la escena. */
export function onViewport(scene: Phaser.Scene, layout: () => void): void {
  layout();
  scene.scale.on(Phaser.Scale.Events.RESIZE, layout);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, layout);
  });
}

/** Ajusta la nitidez de los textos de la escena a la escala a la que se ven. */
export function sharpenTexts(scene: Phaser.Scene, zoom: number): void {
  for (const child of scene.children.list) {
    if (child instanceof Phaser.GameObjects.Text) child.setResolution(zoom);
  }
}

/** Escenas de menú: se diseñan sobre 640x360 y se centran a la mayor escala que quepa. */
export function fitMenu(scene: Phaser.Scene): void {
  onViewport(scene, () => {
    const zoom = uiZoom(scene.scale.width, scene.scale.height);
    scene.cameras.main.setZoom(zoom).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    sharpenTexts(scene, zoom);
  });
}

/** Tecla P: pantalla completa del navegador. */
export function bindFullscreen(scene: Phaser.Scene): void {
  scene.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'P', (event: KeyboardEvent) => {
    if (!event.repeat && scene.scale.fullscreen.available) scene.scale.toggleFullscreen();
  });
}

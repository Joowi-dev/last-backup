import Phaser from 'phaser';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { label } from './widgets';

export const soundState = (): string =>
  `M sonido: ${sfx.muted ? 'no' : 'sí'}   ·   N música: ${music.muted ? 'no' : 'sí'}`;

/** Teclas M (todo el sonido) y N (solo la música). El teclado de la escena las suelta al cerrarla. */
export function bindSoundKeys(scene: Phaser.Scene, onChange?: () => void): void {
  const on = (key: string, action: () => void): void => {
    scene.input.keyboard?.on(
      Phaser.Input.Keyboard.Events.KEY_DOWN + key,
      (event: KeyboardEvent) => {
        if (event.repeat) return;
        action();
        onChange?.();
      },
    );
  };
  on('M', () => {
    sfx.muted = !sfx.muted;
    music.refreshVolume();
  });
  on('N', () => music.toggle());
}

/** Línea al pie de un menú con las teclas de sonido y si están puestas. */
export function soundFooter(scene: Phaser.Scene, x: number, y: number, before = ''): void {
  const text = label(scene, x, y, before + soundState(), {
    align: 'center',
    size: 9,
    color: '#8f95c4',
  });
  bindSoundKeys(scene, () => text.setText(before + soundState()));
}

// Oscuridad de la interferencia «Apagón»: todo negro menos un círculo alrededor del jugador.
import type Phaser from 'phaser';
import { BLACKOUT_RADIUS } from '../../data/interferences';
import { Tex } from './textures';

const SIZE = 512;
/** La imagen cubre la sala entera esté donde esté el jugador. */
const SCALE = 4;

export class Blackout {
  private readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, depth: number) {
    if (!scene.textures.exists(Tex.blackout)) {
      const canvas = scene.textures.createCanvas(Tex.blackout, SIZE, SIZE);
      if (canvas !== null) {
        const g = canvas.getContext();
        const radius = BLACKOUT_RADIUS / SCALE;
        const hole = g.createRadialGradient(
          SIZE / 2,
          SIZE / 2,
          radius * 0.5,
          SIZE / 2,
          SIZE / 2,
          radius,
        );
        hole.addColorStop(0, 'rgba(3,2,13,0)');
        hole.addColorStop(1, 'rgba(3,2,13,0.96)');
        g.fillStyle = hole;
        g.fillRect(0, 0, SIZE, SIZE);
        canvas.refresh();
      }
    }
    this.image = scene.add.image(0, 0, Tex.blackout).setScale(SCALE).setDepth(depth).setAlpha(0);
  }

  /** Se enciende y se apaga con suavidad. */
  update(x: number, y: number, on: boolean, delta: number): void {
    const { image } = this;
    image.setPosition(x, y);
    image.setAlpha(image.alpha + ((on ? 1 : 0) - image.alpha) * Math.min(1, delta / 180));
  }
}

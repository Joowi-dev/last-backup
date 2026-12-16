import Phaser from 'phaser';
import type { TransformId } from '../../data/relics';
import {
  ACTORS,
  FORM_DIRECTIONS,
  FORM_PARTS,
  HEAD_DROP,
  HEAD_PARTS,
  type FormPart,
} from '../../data/sprites';
import { Tex } from './textures';

/** Las piezas de cada transformación; la manada son dos (orejas y cola). */
const partsOf = (id: TransformId): FormPart[] => (id === 'pack' ? ['pack', 'packTail'] : [id]);

interface Layer {
  image: Phaser.GameObjects.Image;
  first: number;
  drop: number;
  front: boolean;
}

/** Todo lo que las transformaciones le ponen encima al protagonista, a la vez. */
export class FormLayers {
  private layers: Layer[] = [];
  private shown = '';

  constructor(private readonly scene: Phaser.Scene) {}

  set(forms: readonly TransformId[], hero: keyof typeof HEAD_DROP): void {
    const key = `${hero}:${forms.join()}`;
    if (key === this.shown) return;
    this.shown = key;
    this.destroy();
    const { groundY, height } = ACTORS.player;
    this.layers = forms.flatMap(partsOf).flatMap((part) =>
      [false, true].map((front) => ({
        image: this.scene.add.image(0, 0, Tex.forms, 0).setOrigin(0.5, groundY / height),
        first: (FORM_PARTS.indexOf(part) * 2 + (front ? 1 : 0)) * FORM_DIRECTIONS,
        drop: HEAD_PARTS.includes(part) ? HEAD_DROP[hero] : 0,
        front,
      })),
    );
  }

  place(x: number, y: number, direction: number, depth: number, scale = 1): void {
    this.layers.forEach(({ image, first, drop, front }, i) => {
      image
        .setFrame(first + direction)
        .setPosition(x, y + drop * scale)
        .setScale(scale)
        // El arma va a ±0,0004 del cuerpo: las piezas quedan entre los dos.
        .setDepth(depth + (front ? 1 : -1) * (0.0001 + i * 0.000005));
    });
  }

  each(apply: (image: Phaser.GameObjects.Image) => void): void {
    for (const { image } of this.layers) apply(image);
  }

  destroy(): void {
    this.each((image) => image.destroy());
    this.layers = [];
  }
}

// Lista de opciones del título: se recorre con flechas o ratón y se entra con Enter o clic.
import type Phaser from 'phaser';
import { label } from './widgets';

export interface MenuItem {
  text: string;
  action: () => void;
}

const ROW = 25;
const WIDTH = 170;
const HEIGHT = 21;

export class MenuList {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly texts: Phaser.GameObjects.Text[];
  private index = 0;
  /** Posición de la marca, que se desliza hasta la opción elegida. */
  private mark = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    private readonly items: readonly MenuItem[],
    private readonly row = ROW,
  ) {
    this.graphics = scene.add.graphics().setDepth(20);
    this.texts = items.map(({ text }, i) =>
      label(scene, x + 12, y + i * row + 3, text, { size: 12 })
        .setDepth(21)
        .setLetterSpacing(2),
    );
  }

  setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
    for (const text of this.texts) text.setVisible(visible);
  }

  draw(delta: number): void {
    this.mark += (this.index - this.mark) * Math.min(1, delta / 45);
    const top = this.y + this.mark * this.row;
    const g = this.graphics.clear();
    g.fillStyle(0xff2bd6).beginPath();
    g.moveTo(this.x, top)
      .lineTo(this.x + WIDTH, top)
      .lineTo(this.x + WIDTH - 9, top + HEIGHT);
    g.lineTo(this.x, top + HEIGHT)
      .closePath()
      .fillPath();
    this.texts.forEach((text, i) => {
      const chosen = i === this.index;
      const color = chosen ? '#0a0620' : '#e8fbff';
      if (text.style.color === color) return;
      text.setStroke(chosen ? '#ff2bd6' : '#07061a', chosen ? 0 : 2).setColor(color);
    });
  }

  /** Sube o baja por la lista, dando la vuelta en los extremos. */
  move(step: number): void {
    this.index = (this.index + step + this.items.length) % this.items.length;
  }

  activate(): void {
    this.items[this.index]?.action();
  }

  /** Opción bajo el ratón: la señala. Devuelve si hay alguna. */
  point(x: number, y: number): boolean {
    const i = Math.floor((y - this.y) / this.row);
    if (x < this.x || x > this.x + WIDTH || i < 0 || i >= this.items.length) return false;
    this.index = i;
    return true;
  }
}

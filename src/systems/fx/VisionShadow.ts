// Oscurece lo que el jugador no puede ver. Se pinta en un lienzo del tamaño de la sala: todo oscuro
// menos el contorno al que llegan los rayos y las paredes contra las que chocan.
import type Phaser from 'phaser';
import { CELL, type Grid, type Point } from '../rooms/Grid';
import { litCells, visibleRays } from '../rooms/visibility';
import { Tex } from './textures';

const COLOR = 'rgb(3, 2, 13)';
/** Los muebles sobresalen por arriba de su celda. */
const PROP_RISE = 14;

export class VisionShadow {
  private readonly image: Phaser.GameObjects.Image;
  private canvas: Phaser.Textures.CanvasTexture | null = null;
  private drawn = '';

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
  ) {
    this.image = scene.add.image(0, 0, Tex.glow).setOrigin(0).setDepth(depth).setVisible(false);
  }

  /** `room` identifica la sala y sus puertas secretas: si no cambia nada, no se vuelve a pintar. */
  update(grid: Grid, from: Point, isWall: (cx: number, cy: number) => boolean, room: string): void {
    const key = `${room}/${Math.round(from.x)},${Math.round(from.y)}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const canvas = this.fit(grid);
    if (canvas === null) return;
    const context = canvas.getContext();
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, grid.width, grid.height);
    context.fillStyle = COLOR;
    context.fillRect(0, 0, grid.width, grid.height);
    context.globalCompositeOperation = 'destination-out';
    const rays = visibleRays(grid, from);
    context.beginPath();
    for (const { angle, distance } of rays) {
      context.lineTo(from.x + Math.cos(angle) * distance, from.y + Math.sin(angle) * distance);
    }
    context.closePath();
    context.fill();
    for (const index of litCells(grid, rays)) {
      const cx = index % grid.cols;
      const cy = Math.floor(index / grid.cols);
      const rise = isWall(cx, cy) ? 0 : PROP_RISE;
      context.fillRect(cx * CELL, cy * CELL - rise, CELL, CELL + rise);
    }
    canvas.refresh();
  }

  setAlpha(alpha: number): void {
    this.image.setAlpha(alpha);
  }

  private fit(grid: Grid): Phaser.Textures.CanvasTexture | null {
    const { textures } = this.scene;
    if (this.canvas?.width === grid.width && this.canvas.height === grid.height) return this.canvas;
    if (textures.exists(Tex.shadow)) textures.remove(Tex.shadow);
    this.canvas = textures.createCanvas(Tex.shadow, grid.width, grid.height);
    if (this.canvas !== null) this.image.setTexture(Tex.shadow).setVisible(true);
    return this.canvas;
  }
}

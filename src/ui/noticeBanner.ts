// Fondo de los avisos grandes (transformaciones, sinergias, objetos…): una franja oscura de lado a
// lado con un panel inclinado y líneas de velocidad, en la línea de la presentación del jefe.
import Phaser from 'phaser';

const PAD_Y = 7;
const SLANT = 14;
const LINES = 8;
/** Lo que tarda la franja en abrirse. */
const OPEN_MS = 160;

export class NoticeBanner {
  private readonly g: Phaser.GameObjects.Graphics;
  private ms = 0;
  private color = 0x00e5ff;
  private readonly bounds = new Phaser.Geom.Rectangle();

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** Un aviso nuevo: vuelve a abrir la franja con su color. */
  start(color: number): void {
    this.ms = 0;
    this.color = color;
  }

  /** `text` es el aviso ya colocado; `alpha`, su opacidad (se apaga con él). */
  draw(delta: number, text: Phaser.GameObjects.Text, alpha: number, width: number): void {
    const g = this.g.clear();
    if (!text.visible || alpha <= 0 || text.text === '') return;
    this.ms += delta;
    const open = Math.min(1, this.ms / OPEN_MS);
    const bounds = text.getBounds(this.bounds);
    const mid = bounds.centerY;
    const half = ((bounds.height + PAD_Y * 2) / 2) * open;
    const top = mid - half;
    const bottom = mid + half;
    // Franja oscura de lado a lado, con filos del color del aviso.
    g.fillStyle(0x07061a, 0.82 * alpha).fillRect(0, top, width, bottom - top);
    g.fillStyle(this.color, alpha)
      .fillRect(0, top, width, 1)
      .fillRect(0, bottom - 1, width, 1);
    // Panel inclinado detrás del texto.
    const left = bounds.x - 18;
    const right = bounds.right + 18;
    g.fillStyle(this.color, 0.22 * alpha);
    g.fillTriangle(left + SLANT, top, right + SLANT, top, right, bottom);
    g.fillTriangle(left + SLANT, top, right, bottom, left, bottom);
    g.fillStyle(this.color, 0.9 * alpha);
    g.fillTriangle(left + SLANT, top, left + SLANT + 4, top, left + 4, bottom);
    g.fillTriangle(left + SLANT, top, left + 4, bottom, left, bottom);
    // Líneas de velocidad que cruzan la franja hacia la izquierda.
    g.fillStyle(0xffffff, 0.25 * alpha);
    const span = bottom - top - 4;
    for (let i = 0; i < LINES && span > 0; i++) {
      const y = top + 2 + ((i * 7) % span);
      const length = 18 + ((i * 23) % 40);
      const speed = 0.25 + ((i * 3) % 5) / 10;
      const x = width - ((this.ms * speed + i * 83) % (width + length));
      if (x + length < left || x > right) g.fillRect(x, y, length, 1);
    }
  }
}

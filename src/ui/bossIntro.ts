// Presentación del jefe: franjas de cine, panel inclinado con la ilustración y el nombre.
import Phaser from 'phaser';
import { ENEMIES } from '../data/balance';
import { BOSS_ART, BOSS_ART_HEIGHT, type BossArtKind } from '../data/sprites';
import { bossIntroFrame } from '../systems/fx/bossIntro';
import { Tex } from '../systems/fx/textures';
import { label } from './widgets';

const BAND = 46;
const LINES = 14;
/** Cuánto sobresale la ilustración del panel, en píxeles de interfaz. */
const ART_OVERSCAN = 0;

/** Cuadrilátero relleno, en dos triángulos (en el orden de las agujas del reloj). */
function quad(
  g: Phaser.GameObjects.Graphics,
  ...p: [number, number, number, number, number, number, number, number]
): void {
  g.fillTriangle(p[0], p[1], p[2], p[3], p[4], p[5]);
  g.fillTriangle(p[0], p[1], p[4], p[5], p[6], p[7]);
}

export class BossIntro {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly art: Phaser.GameObjects.Image;
  private readonly name: Phaser.GameObjects.Text;
  private readonly epithet: Phaser.GameObjects.Text;
  private readonly flash: Phaser.GameObjects.Graphics;
  private kind: BossArtKind | null = null;
  private ms = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
    this.art = scene.add
      .image(0, 0, Tex.bossArt, 0)
      .setOrigin(0.5, 1)
      .setDepth(depth + 0.1);
    this.name = label(scene, 0, 0, '', { size: 30, color: '#ffffff' })
      .setOrigin(0, 1)
      .setStroke('#07061a', 5)
      .setDepth(depth + 0.2);
    this.epithet = label(scene, 0, 0, '', { size: 11 })
      .setOrigin(0, 0)
      .setDepth(depth + 0.2);
    this.flash = scene.add.graphics().setDepth(depth + 0.3);
    this.hide();
  }

  get active(): boolean {
    return this.kind !== null;
  }

  start(kind: BossArtKind): void {
    this.kind = kind;
    this.ms = 0;
    const { frame, epithet, color } = BOSS_ART[kind];
    this.art.setFrame(frame);
    this.name.setText(ENEMIES[kind].name);
    this.epithet.setText(epithet.toUpperCase()).setColor(`#${color.toString(16).padStart(6, '0')}`);
  }

  /** Avanza y dibuja; `w` y `h` son el tamaño de la interfaz. */
  update(delta: number, w: number, h: number): void {
    const kind = this.kind;
    if (kind === null) return;
    this.ms += delta;
    const f = bossIntroFrame(this.ms);
    if (f.done) {
      this.kind = null;
      this.hide();
      return;
    }
    const { color } = BOSS_ART[kind];
    const leave = f.out * w;
    const g = this.g.clear();
    // Fondo oscurecido y franjas de cine.
    g.fillStyle(0x07061a, 0.72 * f.bands * (1 - f.out)).fillRect(0, 0, w, h);
    const band = BAND * f.bands * (1 - f.out);
    g.fillStyle(0x000000, 1)
      .fillRect(0, 0, w, band)
      .fillRect(0, h - band, w, band);
    // Panel inclinado del color del jefe, que entra por la derecha.
    const panelX = w * 0.42 + (1 - f.art) * w * 0.7 + leave;
    const top = BAND;
    const bottom = h - BAND;
    const slant = 60;
    g.fillStyle(color, 1);
    quad(g, panelX + slant, top, w + 40, top, w + 40, bottom, panelX, bottom);
    g.fillStyle(0x07061a, 0.35);
    quad(
      g,
      panelX + slant + 14,
      top,
      panelX + slant + 26,
      top,
      panelX + 26,
      bottom,
      panelX + 14,
      bottom,
    );
    // Líneas de velocidad: cruzan el panel hacia la izquierda.
    g.fillStyle(0xffffff, 0.35);
    for (let i = 0; i < LINES; i++) {
      const y = top + 8 + ((i * 37) % (bottom - top - 16));
      const length = 30 + ((i * 53) % 70);
      const speed = 0.5 + ((i * 29) % 10) / 10;
      const x = w - ((this.ms * speed + i * 97) % (w * 0.7));
      if (x > panelX + 10) g.fillRect(x + leave, y, length, 1);
    }
    // Ilustración: entra con el panel y respira un poco.
    const bob = Math.sin(this.ms / 260) * 1.5;
    // La ilustración llena la mitad derecha, de arriba abajo.
    const scale = (bottom - top + ART_OVERSCAN) / BOSS_ART_HEIGHT;
    this.art
      .setVisible(true)
      .setScale(scale)
      .setPosition(
        Math.round(w * 0.76 + (1 - f.art) * w * 0.7 + leave),
        Math.round(bottom + ART_OVERSCAN / 2 + bob),
      );
    // Nombre: entra desde la izquierda, grande, y se asienta.
    const nameX = 24 + (f.name - 1) * w * 0.5 - leave;
    const nameY = h / 2 + 4;
    this.name
      .setVisible(f.name > 0)
      .setPosition(Math.round(nameX), nameY)
      .setScale(1 + (1 - Math.min(1, f.name)) * 0.6);
    this.epithet.setVisible(f.name > 0.6).setPosition(Math.round(nameX + 3), nameY + 4);
    g.fillStyle(color, 1).fillRect(nameX, nameY + 20, 150 * Math.min(1, f.name), 2);
    this.flash
      .clear()
      .fillStyle(0xffffff, 0.45 * f.flash)
      .fillRect(0, 0, w, h);
  }

  private hide(): void {
    this.g.clear();
    this.flash.clear();
    this.art.setVisible(false);
    this.name.setVisible(false);
    this.epithet.setVisible(false);
  }
}

// Panel de opciones, igual en el título y en la pausa. La escena le pasa las teclas y los clics.
import type Phaser from 'phaser';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { MAX_VOLUME, options, setOption } from '../systems/save/options';
import { label, paint } from './widgets';

const WIDTH = 340;
const ROW = 34;
const PINK = 0xff2bd6;

interface Row {
  name: string;
  /** Nivel de 0 a 1 si es un volumen; si no, solo el texto. */
  level?: () => number;
  value: () => string;
  change: (step: -1 | 1) => void;
}

const step = (key: 'sound' | 'music', by: number): void => {
  setOption(key, Math.min(MAX_VOLUME, Math.max(0, options[key] + by)));
};

export class OptionsPanel {
  visible = false;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly texts: { name: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text }[];
  private readonly rows: Row[];
  private index = 0;
  private x = 0;
  private y = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.rows = [
      {
        name: 'Efectos de sonido',
        level: () => (sfx.muted ? 0 : options.sound / MAX_VOLUME),
        value: () => (sfx.muted ? 'no' : `${options.sound * 10} %`),
        change: (by) => {
          if (sfx.muted) sfx.muted = false;
          else step('sound', by);
          music.refreshVolume();
          sfx.play('pickup');
        },
      },
      {
        name: 'Música',
        level: () => (music.muted ? 0 : options.music / MAX_VOLUME),
        value: () => (music.muted ? 'no' : `${options.music * 10} %`),
        change: (by) => {
          if (music.muted) music.toggle();
          else step('music', by);
          music.refreshVolume();
        },
      },
      {
        name: 'Sacudidas y destellos',
        value: () => (options.effects ? 'sí' : 'no'),
        change: () => setOption('effects', !options.effects),
      },
      {
        name: 'Pantalla completa',
        value: () => (scene.scale.isFullscreen ? 'sí' : 'no'),
        change: () => {
          if (scene.scale.fullscreen.available) scene.scale.toggleFullscreen();
        },
      },
    ];
    this.graphics = scene.add.graphics().setDepth(depth);
    const text = (size: number, align: 'left' | 'center' = 'left'): Phaser.GameObjects.Text =>
      label(scene, 0, 0, '', { size, align }).setDepth(depth + 0.1);
    this.title = text(16, 'center').setText('OPCIONES').setColor('#ff2bd6');
    this.texts = this.rows.map(() => ({ name: text(11), value: text(11, 'center') }));
    this.setVisible(false);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.graphics.setVisible(visible);
    for (const object of [this.title, ...this.texts.flatMap((t) => [t.name, t.value])]) {
      object.setVisible(visible);
    }
  }

  /** Coloca el panel centrado en un punto y lo pinta. */
  draw(centerX: number, centerY: number): void {
    if (!this.visible) return;
    const g = this.graphics.clear();
    const height = this.rows.length * ROW;
    this.x = centerX - WIDTH / 2;
    this.y = centerY - height / 2;
    this.title.setPosition(centerX, this.y - 34);
    this.rows.forEach((row, i) => {
      const texts = this.texts[i];
      if (texts === undefined) return;
      const top = this.y + i * ROW;
      const chosen = i === this.index;
      g.fillStyle(chosen ? 0x2a1046 : 0x121030, 0.95).fillRect(this.x, top, WIDTH, ROW - 6);
      if (chosen) g.fillStyle(PINK).fillRect(this.x, top, 3, ROW - 6);
      const level = row.level?.();
      const left = this.x + 176;
      if (level !== undefined) {
        for (let n = 0; n < MAX_VOLUME; n++) {
          g.fillStyle(n < level * MAX_VOLUME ? 0x28f0ff : 0x3a3768);
          g.fillRect(left + n * 8, top + 10, 6, 8);
        }
      }
      g.fillStyle(chosen ? 0xffffff : 0x6d68c8);
      g.fillTriangle(left - 8, top + 10, left - 8, top + 18, left - 14, top + 14);
      const right = this.x + WIDTH - 12;
      g.fillTriangle(right, top + 10, right, top + 18, right + 6, top + 14);
      texts.name.setPosition(this.x + 14, top + 7).setText(row.name);
      paint(texts.name, chosen ? '#ffffff' : '#c9d4ff');
      const middle = level === undefined ? (left + right) / 2 : right - 26;
      texts.value.setPosition(middle, top + 7).setText(row.value());
    });
  }

  /** Mantener pulsada una flecha sube o baja el volumen; Enter solo cuenta una vez. */
  key(code: string, repeat: boolean): void {
    const count = this.rows.length;
    if (code === 'ArrowUp' || code === 'KeyW') this.index = (this.index + count - 1) % count;
    else if (code === 'ArrowDown' || code === 'KeyS') this.index = (this.index + 1) % count;
    // Un interruptor no alterna sin parar al mantener la tecla.
    else if (repeat && this.rows[this.index]?.level === undefined) return;
    else if (code === 'ArrowLeft' || code === 'KeyA') this.rows[this.index]?.change(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') this.rows[this.index]?.change(1);
    else if (!repeat && ['Enter', 'NumpadEnter', 'Space'].includes(code)) {
      this.rows[this.index]?.change(1);
    }
  }

  /** Señala la fila bajo el ratón y, con un clic, la cambia. Devuelve si el clic era suyo. */
  pointer(x: number, y: number, click: boolean): boolean {
    const i = Math.floor((y - this.y) / ROW);
    if (x < this.x || x > this.x + WIDTH || i < 0 || i >= this.rows.length) return false;
    this.index = i;
    if (click) this.rows[i]?.change(x < this.x + 176 ? -1 : 1);
    return true;
  }
}

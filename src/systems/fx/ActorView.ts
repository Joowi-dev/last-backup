import Phaser from 'phaser';
import { ACTORS, GUN_FRAMES, ICON_RES, directionRow } from '../../data/sprites';
import type { ActorKind, ActorSheet, GunName } from '../../data/sprites';
import { FormLayers } from './forms';
import { Tex } from './textures';

const IDLE_FRAME_MS = 420;
const SPIN_FRAME_MS = 45;
const FALL_FRAME_MS = 75;
/** Cuánto dura la reacción a un golpe: primero echado atrás del todo, luego recuperándose. */
const FLINCH_MS = 180;
const FLINCH_PEAK_MS = 80;
/** Píxeles que retrocede, en el momento del golpe, quien no tiene fotogramas para encajarlo. */
const FLINCH_PUSH = 2.5;
/** Tiempo que se ve la descarga del golpe cuerpo a cuerpo. */
const STRIKE_SHOW_MS = 200;
/** Por debajo de esta velocidad (px/s) se considera quieto. */
const MOVING = 12;
const CORPSE_DEPTH = 5;

/** Figura animada de un personaje: cuerpo, sombra y arma. No decide nada: solo pinta. */
export class ActorView {
  readonly canFall: boolean;
  private readonly sheet: ActorSheet;
  private readonly body: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly gun: Phaser.GameObjects.Image | null;
  private readonly forms: FormLayers;
  private row = 0;
  private walked = 0;
  private clock = 0;
  private fallMs = 0;
  private speed = 0;
  private placed = false;
  private flinchMs = 0;
  /** Aviso del golpe en curso (0 a 1), o null si no está cogiendo impulso. */
  private windup: number | null = null;
  /** Tiempo que le queda mostrando la descarga del golpe. */
  private strikeMs = 0;

  constructor(
    scene: Phaser.Scene,
    readonly kind: ActorKind,
    texture: string,
    private readonly flying = false,
  ) {
    const sheet = ACTORS[kind];
    this.sheet = sheet;
    this.forms = new FormLayers(scene);
    this.canFall = sheet.fall.length > 0;
    this.shadow = scene.add
      .ellipse(0, 0, sheet.shadow * 2, sheet.shadow * 1.1, 0x05040f, 0.5)
      .setDepth(3);
    this.body = scene.add.image(0, 0, texture, 0).setOrigin(0.5, sheet.groundY / sheet.height);
    this.gun =
      sheet.gun === null
        ? null
        : scene.add
            .image(0, 0, Tex.guns, GUN_FRAMES[sheet.gun.name])
            .setOrigin(8 / 32, 0.5)
            .setScale(1.2 / ICON_RES);
  }

  get x(): number {
    return this.body.x;
  }

  get y(): number {
    return this.body.y;
  }

  get alpha(): number {
    return this.body.alpha;
  }

  setGun(name: GunName): void {
    this.gun?.setFrame(GUN_FRAMES[name]);
  }

  /** Accesorios de las transformaciones que lleva encima. */
  setForms(...args: Parameters<FormLayers['set']>): void {
    this.forms.set(...args);
  }

  /** Acaba de recibir un golpe: se echa atrás un instante (si su hoja lo tiene). */
  flinch(): void {
    if (this.flinchMs < FLINCH_MS - FLINCH_PEAK_MS) this.flinchMs = FLINCH_MS;
  }

  /** Progreso del aviso de un golpe (0 a 1) o null; al terminar el aviso descarga el golpe. */
  setWindup(progress: number | null): void {
    if (progress === null && this.windup !== null && this.windup > 0.9)
      this.strikeMs = STRIKE_SHOW_MS;
    this.windup = progress;
  }

  /** Coloca la figura en la posición de la simulación y avanza su animación. */
  sync(x: number, y: number, angle: number, delta: number, special: boolean): void {
    const { sheet } = this;
    const groundY = y + sheet.drop;
    if (delta > 0 && this.placed) {
      const dx = x - this.body.x;
      const dy = groundY - this.body.y;
      const distance = Math.hypot(dx, dy);
      // Suavizado: la simulación avanza a tramos y un frame suelto puede no moverse.
      this.speed += ((distance * 1000) / delta - this.speed) * Math.min(1, delta / 60);
      // Si retrocede mientras apunta, las piernas van al revés.
      const backwards = dx * Math.cos(angle) + dy * Math.sin(angle) < -0.01;
      this.walked += backwards ? -distance : distance;
    }
    this.placed = true;
    this.clock += delta;
    this.flinchMs = Math.max(0, this.flinchMs - delta);
    this.strikeMs = Math.max(0, this.strikeMs - delta);
    this.row = directionRow(angle, sheet.directions);
    this.show(this.column(special));

    const depth = this.flying ? 12 : 8 + groundY / 1000;
    // Sin fotogramas de golpe (drones, perros, torretas…): se encoge y retrocede un instante.
    const squash = sheet.hurt.length === 0 ? this.flinchMs / FLINCH_MS : 0;
    const back = squash * FLINCH_PUSH;
    this.body
      .setPosition(x - Math.cos(angle) * back, groundY - Math.sin(angle) * back * 0.5)
      .setScale(1 + squash * 0.12, 1 - squash * 0.14)
      .setDepth(depth);
    this.shadow.setPosition(x, groundY);
    this.forms.place(x, groundY, this.row, depth);
    if (this.gun !== null && sheet.gun !== null) {
      const { rise, reach } = sheet.gun;
      const up = Math.sin(angle) < -0.35;
      this.gun
        .setPosition(x + Math.cos(angle) * reach, y - rise + Math.sin(angle) * reach * 0.6)
        .setRotation(angle)
        .setFlipY(Math.cos(angle) < 0)
        .setDepth(depth + (up ? -0.0004 : 0.0004));
    }
  }

  private column(special: boolean): number {
    const { sheet } = this;
    if (special && sheet.special !== null) return sheet.special;
    const { hurt, strike } = sheet;
    if (this.flinchMs > 0 && hurt.length > 0) {
      const peak = this.flinchMs > FLINCH_MS - FLINCH_PEAK_MS;
      return (peak ? hurt[hurt.length - 1] : hurt[0]) ?? 0;
    }
    if (strike.length === 4) {
      // Impulso en las dos primeras columnas, descarga en las dos últimas.
      if (this.windup !== null) return (this.windup < 0.5 ? strike[0] : strike[1]) ?? 0;
      if (this.strikeMs > 0)
        return (this.strikeMs > STRIKE_SHOW_MS / 2 ? strike[2] : strike[3]) ?? 0;
    }
    const cycle = (list: readonly number[], at: number): number => {
      const i = Math.floor(at * list.length) % list.length;
      return list[(i + list.length) % list.length] ?? 0;
    };
    if (this.flying) return cycle(sheet.idle, this.clock / (SPIN_FRAME_MS * sheet.idle.length));
    if (this.speed > MOVING) return cycle(sheet.walk, this.walked / sheet.stride);
    return cycle(sheet.idle, this.clock / (IDLE_FRAME_MS * sheet.idle.length));
  }

  private show(column: number): void {
    this.body.setFrame(this.row * this.sheet.columns + column);
  }

  /** Caída al morir; termina tendido en el suelo. */
  fall(delta: number): void {
    const { fall } = this.sheet;
    const last = fall.length - 1;
    if (last < 0) return;
    // Siempre de lado: visto desde arriba, tumbado de frente parecería que sigue en pie.
    if (this.fallMs === 0) this.row = this.row > 2 && this.row < 6 ? 4 : 0;
    this.fallMs += delta;
    const i = Math.min(last, Math.floor(this.fallMs / FALL_FRAME_MS));
    this.show(fall[i] ?? 0);
    this.gun?.setVisible(false);
    this.forms.each((image) => image.setVisible(false));
    if (i === last) this.body.setDepth(CORPSE_DEPTH);
  }

  setAlpha(alpha: number): void {
    this.body.setAlpha(alpha);
    this.gun?.setAlpha(alpha);
    this.forms.each((image) => image.setAlpha(alpha));
    this.shadow.setAlpha(alpha);
  }

  /** `fill` pinta toda la silueta de un color (destellos); si no, solo la tiñe. */
  setTint(color: number, fill: boolean): void {
    const mode = fill ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY;
    this.body.setTint(color).setTintMode(mode);
    this.gun?.setTint(color).setTintMode(mode);
    this.forms.each((image) => image.setTint(color).setTintMode(mode));
  }

  destroy(): void {
    this.body.destroy();
    this.shadow.destroy();
    this.gun?.destroy();
    this.forms.destroy();
  }
}

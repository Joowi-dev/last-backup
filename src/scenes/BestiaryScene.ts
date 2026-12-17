import Phaser from 'phaser';
import { GAME_WIDTH, SceneKey } from '../core/constants';
import { ENEMIES } from '../data/balance';
import { BESTIARY, hackText, type BestiaryEntry } from '../data/bestiary';
import { SECTORS, hpIn } from '../data/sectors';
import { ACTORS, BOSS_ART, BOSS_ART_HEIGHT, isBossArtKind } from '../data/sprites';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { actorTexture, Tex } from '../systems/fx/textures';
import { loadKills, type KillCounts } from '../systems/save/bestiary';
import { bindSoundKeys } from '../ui/soundKeys';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { alphaBounds, fitModel, unionBounds, type ModelPlacement, type Rect } from '../ui/modelFit';
import { label } from '../ui/widgets';
import { markActiveScene } from './sceneHelpers';

const LIST = { x: 24, y: 50, width: 176, row: 12, header: 15, height: 276 } as const;
const PANEL = { x: 212, y: 50, width: 404, height: 270 } as const;
/** Caja del modelo dentro del panel. */
const MODEL = { x: PANEL.x + 10, y: PANEL.y + 10, width: 172, height: 196 } as const;
const TEXT_X = MODEL.x + MODEL.width + 14;
const TEXT_WIDTH = PANEL.x + PANEL.width - TEXT_X - 10;
const FRAME_MS = 130;
const PINK = 0xff2bd6;

/** Bestiario: ficha y modelo de cada enemigo, que se desbloquea al derrotarlo. */
export class BestiaryScene extends Phaser.Scene {
  private index = 0;
  private leaving = false;
  private kills: KillCounts = {};
  private g!: Phaser.GameObjects.Graphics;
  private names: Phaser.GameObjects.Text[] = [];
  private model!: Phaser.GameObjects.Image;
  private title!: Phaser.GameObjects.Text;
  private stats!: Phaser.GameObjects.Text;
  private detail!: Phaser.GameObjects.Text;
  private clock = 0;
  private headers: { text: Phaser.GameObjects.Text; y: number }[] = [];
  /** Desplazamiento de la lista, en píxeles. */
  private scroll = 0;
  /** En los jefes, se enseña la ilustración en vez de la ficha. */
  private art = false;
  private picture!: Phaser.GameObjects.Image;
  private tab!: Phaser.GameObjects.Text;
  /** Parte visible de los fotogramas que anda cada enemigo, calculada una vez. */
  private visible = new Map<BestiaryEntry['kind'], Rect | null>();
  /** Dónde quedó el modelo elegido: la sombra del suelo va bajo sus pies. */
  private placement: ModelPlacement | null = null;

  constructor() {
    super(SceneKey.Bestiary);
  }

  init(): void {
    this.index = 0;
    this.leaving = false;
    this.clock = 0;
    this.scroll = 0;
    this.art = false;
    this.headers = [];
    this.visible.clear();
    this.placement = null;
  }

  create(): void {
    this.kills = loadKills();
    this.g = this.add.graphics();
    const known = BESTIARY.filter(({ kind }) => this.known(kind)).length;
    label(this, LIST.x, 16, 'BESTIARIO', { size: 18, color: '#ff2bd6' }).setLetterSpacing(2);
    label(this, GAME_WIDTH - 24, 22, `${known}/${BESTIARY.length} DERROTADOS`, {
      align: 'right',
      size: 10,
      color: '#28f0ff',
    });
    this.names = BESTIARY.map((entry, i) => {
      const { y } = this.rowAt(i);
      if (i === 0 || BESTIARY[i - 1]?.sector !== entry.sector) {
        const name = SECTORS[entry.sector]?.name ?? '';
        const top = y - LIST.header + 2;
        const style = { size: 8, color: '#8f95c4' };
        this.headers.push({ text: label(this, LIST.x, top, name.toUpperCase(), style), y: top });
      }
      return label(this, LIST.x + 8, y, '', { size: 10 });
    });
    this.model = this.add.image(MODEL.x + MODEL.width / 2, MODEL.y + MODEL.height / 2, '');
    this.title = label(this, TEXT_X, MODEL.y + 2, '', { size: 14, color: '#ffffff' });
    this.stats = label(this, TEXT_X, MODEL.y + 24, '', { size: 9, color: '#28f0ff' });
    this.stats.setLineSpacing(3);
    this.detail = label(this, TEXT_X, MODEL.y + 76, '', { size: 10 })
      .setLineSpacing(3)
      .setWordWrapWidth(TEXT_WIDTH);
    this.picture = this.add
      .image(PANEL.x + PANEL.width / 2, PANEL.y + PANEL.height / 2, Tex.bossArt, 0)
      .setScale((PANEL.height - 4) / BOSS_ART_HEIGHT);
    this.tab = label(this, PANEL.x + PANEL.width - 8, PANEL.y + PANEL.height - 16, '', {
      align: 'right',
      size: 10,
      color: '#ffe14d',
    });
    label(this, GAME_WIDTH / 2, 338, 'Flechas, rueda o ratón: elegir   ·   Esc: volver', {
      align: 'center',
      size: 9,
      color: '#8f95c4',
    });

    this.bindInput();
    bindSoundKeys(this);
    bindFullscreen(this);
    music.play('title');
    music.setPaused(false);
    this.show();
    fitMenu(this);
    markActiveScene(this);
  }

  override update(_time: number, delta: number): void {
    this.clock += delta;
    this.animate();
  }

  private known(kind: BestiaryEntry['kind']): boolean {
    return (this.kills[kind] ?? 0) > 0;
  }

  /** Fila de un enemigo: cada nivel deja hueco para su cabecera. */
  private rowAt(i: number): { x: number; y: number } {
    const sector = BESTIARY[i]?.sector ?? 0;
    return { x: LIST.x, y: LIST.y + i * LIST.row + (sector + 1) * LIST.header - LIST.header };
  }

  /** Mueve la lista lo justo para que la fila elegida (y su cabecera) se vea. */
  private follow(): void {
    const top = this.rowAt(this.index).y - LIST.header;
    const bottom = this.rowAt(this.index).y + LIST.row;
    const end = this.rowAt(BESTIARY.length - 1).y + LIST.row - LIST.y - LIST.height;
    this.scroll = Math.min(this.scroll, top - LIST.y + LIST.header);
    if (BESTIARY[this.index - 1]?.sector !== BESTIARY[this.index]?.sector) {
      this.scroll = Math.min(this.scroll, top - LIST.y);
    }
    this.scroll = Math.max(this.scroll, bottom - LIST.y - LIST.height);
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, end)));
  }

  private inList(y: number): boolean {
    return y >= LIST.y - LIST.header && y + LIST.row <= LIST.y + LIST.height;
  }

  private show(): void {
    this.follow();
    const g = this.g.clear();
    for (const { text, y } of this.headers) {
      text.setY(y - this.scroll).setVisible(this.inList(y - this.scroll));
    }
    BESTIARY.forEach(({ kind }, i) => {
      const y = this.rowAt(i).y - this.scroll;
      const visible = this.inList(y);
      this.names[i]?.setY(y).setVisible(visible);
      if (!visible) return;
      const chosen = i === this.index;
      const seen = this.known(kind);
      if (chosen) g.fillStyle(0x2a1046).fillRect(LIST.x, y - 1, LIST.width, LIST.row);
      if (chosen) g.fillStyle(PINK).fillRect(LIST.x, y - 1, 2, LIST.row);
      const text = this.names[i];
      text?.setText(seen ? ENEMIES[kind].name : '???');
      text?.setColor(chosen ? '#ffffff' : seen ? '#c9d4ff' : '#5a5f8a');
    });
    g.fillStyle(0x0c0a24, 0.92).fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    g.lineStyle(1, 0x3a3768).strokeRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    g.fillStyle(0x07061a).fillRect(MODEL.x, MODEL.y, MODEL.width, MODEL.height);
    g.lineStyle(1, 0x2a2750).strokeRect(MODEL.x, MODEL.y, MODEL.width, MODEL.height);
    // Suelo bajo el modelo, centrado bajo sus pies.
    const kind = BESTIARY[this.index]?.kind;
    this.placement = kind === undefined ? null : this.place(kind);
    if (this.placement) {
      const { floorY, width } = this.placement;
      const shadow = Math.min(MODEL.width - 16, Math.max(48, width + 16));
      g.fillStyle(0x15123a).fillEllipse(MODEL.x + MODEL.width / 2, floorY, shadow, 14);
    }
    // Barra de desplazamiento.
    const total = this.rowAt(BESTIARY.length - 1).y + LIST.row - LIST.y;
    if (total > LIST.height) {
      const x = LIST.x + LIST.width + 3;
      g.fillStyle(0x2a2750).fillRect(x, LIST.y, 3, LIST.height);
      const size = (LIST.height * LIST.height) / total;
      const at = (this.scroll / (total - LIST.height)) * (LIST.height - size);
      g.fillStyle(PINK).fillRect(x, LIST.y + at, 3, size);
    }
    this.describe();
    this.showArt();
  }

  /** La ilustración del jefe elegido, cuando se pide. */
  private showArt(): void {
    const kind = BESTIARY[this.index]?.kind ?? '';
    const boss = isBossArtKind(kind) && this.known(kind as BestiaryEntry['kind']);
    const open = boss && this.art;
    if (boss) this.picture.setFrame(BOSS_ART[kind].frame);
    this.picture.setVisible(open);
    for (const item of [this.model, this.title, this.stats, this.detail]) item.setVisible(!open);
    if (open) {
      this.g
        .fillStyle(0x07061a)
        .fillRect(PANEL.x + 1, PANEL.y + 1, PANEL.width - 2, PANEL.height - 2);
    }
    this.tab.setVisible(boss).setText(open ? 'Espacio: ver la ficha' : 'Espacio: ver su pixel art');
  }

  private toggleArt(): void {
    this.art = !this.art;
    sfx.play('pickup');
    this.show();
    this.game.canvas.dataset.art = String(this.picture.visible);
  }

  private describe(): void {
    const entry = BESTIARY[this.index];
    if (entry === undefined) return;
    const { kind, sector, text } = entry;
    const def = ENEMIES[kind];
    const seen = this.known(kind);
    const placement = this.placement ?? this.place(kind);
    this.model
      .setTexture(actorTexture(kind), 0)
      .setOrigin(0, 0)
      .setPosition(placement.x, placement.y)
      .setScale(placement.scale)
      .setTint(seen ? 0xffffff : 0x000000)
      .setTintMode(seen ? Phaser.TintModes.MULTIPLY : Phaser.TintModes.FILL)
      .setAlpha(seen ? 1 : 0.85);
    this.animate();
    const place = SECTORS[sector]?.name ?? '';
    if (!seen) {
      this.title.setText('???');
      this.stats.setText(place);
      this.detail.setText('Derrótalo para ver su ficha.');
      return;
    }
    const kills = this.kills[kind] ?? 0;
    this.title.setText(def.name);
    this.stats.setText(
      [
        `${place} · Vida ${Math.round(hpIn(kind, sector))}`,
        hackText(kind),
        `Derrotados: ${kills}`,
      ].join('\n'),
    );
    this.detail.setText(text);
  }

  /** Anda sin moverse del sitio, de frente. */
  private animate(): void {
    const entry = BESTIARY[this.index];
    if (entry === undefined) return;
    const frames = this.cycleFrames(entry.kind);
    this.model.setFrame(frames[Math.floor(this.clock / FRAME_MS) % frames.length] ?? 0);
  }

  /** Fotogramas del paso de frente de un enemigo. */
  private cycleFrames(kind: BestiaryEntry['kind']): number[] {
    const sheet = ACTORS[kind];
    const row = Math.round(sheet.directions / 4);
    const cycle = sheet.walk.length > 1 ? sheet.walk : sheet.idle;
    return cycle.map((column) => row * sheet.columns + column);
  }

  /** Escala y posición del modelo para que su parte visible quede centrada en la caja. */
  private place(kind: BestiaryEntry['kind']): ModelPlacement {
    const sheet = ACTORS[kind];
    const whole = { x: 0, y: 0, width: sheet.width, height: sheet.height };
    return fitModel(this.visibleBounds(kind) ?? whole, MODEL);
  }

  private visibleBounds(kind: BestiaryEntry['kind']): Rect | null {
    if (this.visible.has(kind)) return this.visible.get(kind) ?? null;
    const texture = this.textures.get(actorTexture(kind));
    const source = texture.getSourceImage();
    let bounds: Rect | null = null;
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx && !(source instanceof WebGLTexture)) {
      ctx.drawImage(source as CanvasImageSource, 0, 0);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      bounds = unionBounds(
        this.cycleFrames(kind).map((index) => {
          const frame = texture.get(index);
          const area = {
            x: frame.cutX,
            y: frame.cutY,
            width: frame.cutWidth,
            height: frame.cutHeight,
          };
          return alphaBounds(data, canvas.width, area);
        }),
      );
    }
    this.visible.set(kind, bounds);
    return bounds;
  }

  // --- Entrada ---------------------------------------------------------------------------------

  private bindInput(): void {
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      const { code } = event;
      if (code === 'ArrowUp' || code === 'KeyW') this.select(this.index - 1);
      else if (code === 'ArrowDown' || code === 'KeyS') this.select(this.index + 1);
      else if (event.repeat) return;
      else if (code === 'Space') this.toggleArt();
      else if (['Escape', 'Enter', 'NumpadEnter'].includes(code)) this.leave();
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0) return;
      const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      if (this.tab.visible && this.tab.getBounds().contains(x, y)) {
        this.toggleArt();
        return;
      }
      if (x < LIST.x || x > LIST.x + LIST.width) return;
      const hit = BESTIARY.findIndex((_, i) => {
        const top = this.rowAt(i).y - this.scroll;
        return this.inList(top) && y >= top - 1 && y < top - 1 + LIST.row;
      });
      if (hit >= 0) this.select(hit);
    });
    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (_pointer: unknown, _over: unknown, _dx: number, dy: number) => {
        if (dy !== 0) this.select(this.index + Math.sign(dy));
      },
    );
  }

  private select(index: number): void {
    const total = BESTIARY.length;
    unlockAudio();
    sfx.play('pickup');
    this.index = (index + total) % total;
    this.show();
    this.game.canvas.dataset.entry = BESTIARY[this.index]?.kind;
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    delete this.game.canvas.dataset.entry;
    this.scene.start(SceneKey.Title);
  }
}
